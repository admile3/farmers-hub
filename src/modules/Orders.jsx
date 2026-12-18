import { useLocation } from "react-router-dom";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { localDateKey as todayString } from "../lib/routines";
import { compareOrders, dueLabel, matchesQueue } from "../lib/orderQueue";
import { useNewEntry } from "../lib/useNewEntry";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CircleHelp,
  ClipboardList,
  ClockAlert,
  PackageCheck,
  DollarSign,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X
} from "lucide-react";
import { doc, getDoc } from "firebase/firestore";

import { db } from "../firebase";
import { useAuth } from "../AuthContext.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import FormField from "../components/FormField.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import OrdersGuideContent from "../components/OrdersGuideContent.jsx";
import SaveButton from "../components/SaveButton.jsx";
import StatusPill from "../components/StatusPill.jsx";
import Toast from "../components/Toast.jsx";
import WorkspacePanel from "../components/WorkspacePanel.jsx";
import { getCustomers, saveCustomer } from "../services/customerService.js";
import { getProducts } from "../services/productService.js";
import { getSpiceRecipes } from "../services/spiceKitchenService.js";
import { deleteOrder, getOrders, makeOrderId, saveOrder } from "../services/orderService.js";

const ORDER_STATUSES = [
  "Draft",
  "Confirmed",
  "In Production",
  "Ready",
  "Completed",
  "Cancelled"
];

const FULFILLMENT_TYPES = [
  "Market pickup",
  "Farm pickup",
  "Delivery",
  "Shipping",
  "Event pickup",
  "Other"
];

const CUSTOMER_MODES = [
  { value: "saved", label: "Saved" },
  { value: "quickAdd", label: "Save new" },
  { value: "oneTime", label: "One-time" }
];

const CUSTOMER_TYPES = [
  "Retail customer",
  "Market regular",
  "Wholesale buyer",
  "Restaurant / food service",
  "Retail shop",
  "Event client",
  "Subscription customer",
  "Custom order customer",
  "Lead / prospect",
  "Other"
];

function makeId(prefix = "item") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function money(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
}

function normalize(value) {
  return String(value || "").toLowerCase().trim();
}

function orderIsCommitted(order) {
  return ["Confirmed", "In Production", "Ready"].includes(order?.status);
}

function blankCustomerSnapshot() {
  return {
    name: "",
    businessName: "",
    email: "",
    phone: "",
    customerType: "Retail customer",
    preferredContact: "Email",
    notes: ""
  };
}

function blankLineItem() {
  return {
    id: makeId("line"),
    mode: "manual",
    productId: "",
    productName: "",
    sourceLabel: "",
    category: "",
    unitLabel: "each",
    quantity: 1,
    unitPrice: "",
    notes: ""
  };
}

function blankOrder() {
  return {
    id: "",
    orderNumber: "",
    orderDate: todayString(),
    dueDate: "",
    status: "Draft",
    fulfillmentType: "Market pickup",
    pricingMode: "retail",
    customerMode: "saved",
    customerId: "",
    customerSnapshot: blankCustomerSnapshot(),
    lineItems: [blankLineItem()],
    discountAmount: "",
    serviceFee: "",
    taxRate: "",
    depositPaid: "",
    internalNotes: "",
    customerNotes: "",
    calendarSyncEnabled: true,
    calendarEvent: null,
    createdAt: "",
    updatedAt: ""
  };
}

function calculateOrder(order) {
  const subtotal = (order.lineItems || []).reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);

  const discountAmount = Number(order.discountAmount) || 0;
  const serviceFee = Number(order.serviceFee) || 0;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount + serviceFee);
  const taxAmount = taxableSubtotal * ((Number(order.taxRate) || 0) / 100);
  const total = taxableSubtotal + taxAmount;
  const balanceDue = Math.max(0, total - (Number(order.depositPaid) || 0));

  return {
    subtotal,
    discountAmount,
    serviceFee,
    taxableSubtotal,
    taxAmount,
    total,
    balanceDue
  };
}

function isLineItemFilled(item) {
  return Boolean(
    String(item?.productId || "").trim() ||
      String(item?.productName || "").trim() ||
      (item?.unitPrice !== "" && item?.unitPrice != null)
  );
}

function getProductPrice(product, pricingMode, fallback = "") {
  if (!product) return fallback;

  if (pricingMode === "wholesale") {
    return product.wholesalePrice || product.retailPrice || fallback || "";
  }

  return product.retailPrice || product.wholesalePrice || fallback || "";
}

function formatPackageSize(size, unit) {
  const amount = Number(size) || 0;
  if (!amount) return "";
  return `${Number(amount.toFixed(3)).toString()} ${unit || ""}`.trim();
}

function buildSpiceOrderProducts(spiceRecipes = []) {
  const products = [];

  spiceRecipes
    .filter((recipe) => recipe?.listInProductDirectory)
    .forEach((recipe) => {
      const packageRows = Array.isArray(recipe.productPackages)
        ? recipe.productPackages
        : [];
      const costPerOunce = Number(recipe.formulaCostPerOunce) || 0;
      const listSizesAsUniqueProducts = Boolean(recipe.listSizesAsUniqueProducts);

      if (packageRows.length) {
        packageRows.forEach((packageItem, index) => {
          const packageName =
            packageItem.name ||
            formatPackageSize(packageItem.size, packageItem.unit) ||
            `Size ${index + 1}`;

          const ingredientCost =
            Number(packageItem.ingredientCost) ||
            (Number(packageItem.packageOunces) || 0) * costPerOunce;

          products.push({
            id: listSizesAsUniqueProducts
              ? `spice-${recipe.id}-${index}`
              : `spice-${recipe.id}-variant-${index}`,
            name: `${recipe.name} - ${packageName}`,
            parentName: recipe.name || "",
            category: "Spices",
            unitLabel: packageName,
            sourceLabel: "Spice Kitchen",
            retailPrice: "",
            wholesalePrice: "",
            costPerUnit: ingredientCost
          });
        });

        return;
      }

      products.push({
        id: `spice-${recipe.id}`,
        name: recipe.name || "Untitled Spice Blend",
        parentName: recipe.name || "",
        category: "Spices",
        unitLabel: "package",
        sourceLabel: "Spice Kitchen",
        retailPrice: "",
        wholesalePrice: "",
        costPerUnit: costPerOunce
      });
    });

  return products;
}

function buildBakingOrderProducts(bakingRecipes = []) {
  return bakingRecipes
    .filter((recipe) => recipe?.listInProductDirectory)
    .map((recipe) => {
      const directory = recipe.productDirectory || {};

      return {
        id: `baking-${recipe.id}`,
        name: directory.productName || recipe.name || "Untitled Baking Product",
        parentName: recipe.name || "",
        category:
          ["Loaf", "Baguette", "Pan Loaf"].includes(recipe.category)
            ? "Bread"
            : "Baked Goods",
        unitLabel: directory.sellingUnit || recipe.unitsLabel || "unit",
        sourceLabel: "Baking Planner",
        retailPrice: "",
        wholesalePrice: "",
        costPerUnit: recipe.pricingSummary?.costPerUnit || ""
      };
    });
}

function compactLineSummary(lineItems = []) {
  return lineItems
    .filter((item) => String(item?.productName || "").trim())
    .map((item) => {
      const quantity = Number(item.quantity) || 0;
      const unit = String(item.unitLabel || "each").trim();
      const name = String(item.productName || "Item").trim();
      return `${quantity} ${unit} ${name}`.trim();
    })
    .join(", ");
}

function orderCustomerDisplay(order) {
  const customer = order.customerSnapshot || {};
  return (
    customer.businessName ||
    customer.name ||
    (order.customerMode === "oneTime" ? "One-time customer" : "No customer")
  );
}

function buildOrderCalendarEvent(order, savedId = "") {
  const dueDate = String(order?.dueDate || "").trim();
  const status = order?.status || "Draft";
  const customerName = orderCustomerDisplay(order);
  const orderNumber = order?.orderNumber || "Order";
  const totals = order?.totals || calculateOrder(order || blankOrder());
  const lineItems = Array.isArray(order?.lineItems) ? order.lineItems : [];
  const lineSummary = compactLineSummary(lineItems);
  const isCalendarVisible = Boolean(dueDate && status !== "Cancelled");

  return {
    id: `orders-${savedId || order?.id || orderNumber}`,
    sourceId: savedId || order?.id || "",
    sourceModule: "orders",
    moduleKey: "orders",
    moduleLabel: "Orders",
    type: "order",
    title: `${orderNumber} - ${customerName}`,
    date: dueDate,
    startDate: dueDate,
    endDate: dueDate,
    allDay: true,
    visible: isCalendarVisible,
    status,
    statusLabel: status,
    customerName,
    fulfillmentType: order?.fulfillmentType || "",
    orderNumber,
    total: Number(totals.total) || 0,
    balanceDue: Number(totals.balanceDue) || 0,
    itemCount: lineItems.length,
    lineSummary,
    description: [
      `${status} order for ${customerName}`,
      order?.fulfillmentType ? `Fulfillment: ${order.fulfillmentType}` : "",
      lineSummary ? `Items: ${lineSummary}` : "",
      `Total: ${money(totals.total)}`,
      Number(totals.balanceDue) > 0
        ? `Balance due: ${money(totals.balanceDue)}`
        : "Paid in full",
      order?.customerNotes ? `Customer notes: ${order.customerNotes}` : "",
      order?.internalNotes ? `Internal notes: ${order.internalNotes}` : ""
    ]
      .filter(Boolean)
      .join("\n"),
    details: {
      customerName,
      fulfillmentType: order?.fulfillmentType || "",
      pricingMode: order?.pricingMode || "retail",
      orderDate: order?.orderDate || "",
      dueDate,
      total: Number(totals.total) || 0,
      balanceDue: Number(totals.balanceDue) || 0,
      lineItems: lineItems.map((item) => ({
        productName: item.productName || "Item",
        quantity: Number(item.quantity) || 0,
        unitLabel: item.unitLabel || "each",
        unitPrice: Number(item.unitPrice) || 0,
        lineTotal: Number(item.lineTotal) || 0,
        sourceLabel: item.sourceLabel || "Manual"
      }))
    }
  };
}

function notifyCalendarModule(action, order) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent("farmersHubCalendarSync", {
      detail: {
        action,
        sourceModule: "orders",
        order,
        calendarEvent: order?.calendarEvent || null
      }
    })
  );
}

function getNextOrderNumber(orders = []) {
  const maxNumber = orders.reduce((highest, order) => {
    const match = String(order.orderNumber || "").match(/^ORD-(\d+)$/i);
    if (!match) return highest;

    return Math.max(highest, Number(match[1]) || 0);
  }, 0);

  return `ORD-${String(maxNumber + 1).padStart(6, "0")}`;
}

function getOrderStatusVariant(status) {
  switch (status) {
    case "Confirmed":
    case "Ready":
    case "Completed":
      return "success";
    case "In Production":
      return "warning";
    case "Cancelled":
      return "danger";
    case "Draft":
      return "neutral";
    default:
      return "primary";
  }
}

export default function Orders() {
  const { user, loginWithGoogle } = useAuth();

  const [today, setToday] = useState(todayString);
  const [loadFailed, setLoadFailed] = useState(false);
  const [ordersReady, setOrdersReady] = useState(false);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(blankOrder());
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [statusFilter, setStatusFilter] = useState("Open orders");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveDirty, setSaveDirty] = useState(false);
  const [saveSaved, setSaveSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [toast, setToast] = useState(null);
  const [showGuide, setShowGuide] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setToday(todayString()), 60000);
    return () => clearInterval(timer);
  }, []);

  function closeEditor() {
    if (saving || (saveDirty && !window.confirm("Discard unsaved order changes?"))) return;
    setEditorOpen(false);
  }

  useEffect(() => {
    if (!editorOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = event => {
      if (event.key === "Escape") closeEditor();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener("keydown", handleKey);
    };
  }, [editorOpen, saving, saveDirty]);

  useEffect(() => {
    if (user) {
      loadData();
    } else {
      setOrders([]);
      setCustomers([]);
      setProducts([]);
      setForm(blankOrder());
      setSelectedOrderId("");
      setSaveDirty(false);
    }
  }, [user]);


  function showToast(nextToast) {
    setToast(nextToast);

    window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }

  function markDirty() {
    setSaveDirty(true);
    setSaveSaved(false);
    setSaveError(false);
  }

  async function loadData() {
    if (!user) return;

    setLoading(true);

    try {
      const [savedOrders, savedCustomers, manualProducts, spiceRecipes, bakingSnapshot] =
        await Promise.all([
          getOrders(user.uid),
          getCustomers(user.uid),
          getProducts(user.uid),
          getSpiceRecipes(user.uid).catch(() => []),
          getDoc(doc(db, "users", user.uid, "bakingPlanner", "main")).catch(() => null)
        ]);

      const bakingRecipes = bakingSnapshot?.exists?.()
        ? bakingSnapshot.data()?.recipes || []
        : [];

      const normalizedManualProducts = (
        Array.isArray(manualProducts) ? manualProducts : []
      ).map((product) => ({
        id: product.id,
        name: product.name || "Untitled Product",
        parentName: "",
        category: product.category || "Other",
        unitLabel: product.unitLabel || "each",
        sourceLabel: product.sourceLabel || "Products & Pricing",
        retailPrice: product.retailPrice || "",
        wholesalePrice: product.wholesalePrice || "",
        costPerUnit: product.pricingSummary?.costPerUnit || ""
      }));

      setOrders(Array.isArray(savedOrders) ? savedOrders : []);
      setOrdersReady(true);
      setLoadFailed(false);
      setCustomers(Array.isArray(savedCustomers) ? savedCustomers : []);
      setProducts([
        ...normalizedManualProducts,
        ...buildSpiceOrderProducts(spiceRecipes),
        ...buildBakingOrderProducts(bakingRecipes)
      ]);
    } catch (error) {
      setLoadFailed(true);
      console.error("Could not load orders data:", error);
      showToast({
        variant: "error",
        title: "Orders could not load",
        message: "Please refresh and try again."
      });
    } finally {
      setLoading(false);
    }
  }

  function updateOrderField(field, value) {
    markDirty();
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  function updateCustomerSnapshot(field, value) {
    markDirty();
    setForm((current) => ({
      ...current,
      customerSnapshot: {
        ...current.customerSnapshot,
        [field]: value
      }
    }));
  }

  function updateCustomerMode(value) {
    if (value === form.customerMode) return;
    markDirty();
    setForm((current) => ({
      ...current,
      customerMode: value,
      customerId: "",
      customerSnapshot: value === "saved" || current.customerMode === "saved"
        ? blankCustomerSnapshot()
        : current.customerSnapshot
    }));
  }

  function selectSavedCustomer(customerId) {
    markDirty();
    const customer = customers.find((item) => item.id === customerId);

    setForm((current) => ({
      ...current,
      customerId,
      customerSnapshot: customer
        ? {
            name: customer.name || "",
            businessName: customer.businessName || "",
            email: customer.email || "",
            phone: customer.phone || "",
            customerType: customer.customerType || "Retail customer",
            preferredContact: customer.preferredContact || "Email",
            notes: customer.notes || ""
          }
        : blankCustomerSnapshot()
    }));
  }

  function updatePricingMode(value) {
    markDirty();
    setForm((current) => ({
      ...current,
      pricingMode: value,
      lineItems: current.lineItems.map((item) => {
        if (!item.productId) return item;

        const product = products.find((saved) => saved.id === item.productId);
        if (!product) return item;

        return {
          ...item,
          unitPrice: getProductPrice(product, value, item.unitPrice)
        };
      })
    }));
  }

  function updateLineItem(lineId, field, value) {
    markDirty();
    setForm((current) => ({
      ...current,
      lineItems: current.lineItems.map((item) => {
        if (item.id !== lineId) return item;

        if (field === "mode") {
          if (value === "manual") return { ...item, mode: value, productId: "", sourceLabel: "", category: "" };
          return { ...item, mode: value };
        }
        if (field === "productId") {
          const product = products.find((saved) => saved.id === value);

          return {
            ...item,
            mode: value ? "product" : "manual",
            productId: value,
            productName: product?.name || "",
            sourceLabel: product?.sourceLabel || "",
            category: product?.category || "",
            unitLabel: product?.unitLabel || "each",
            unitPrice: getProductPrice(product, current.pricingMode, item.unitPrice),
            notes: item.notes
          };
        }

        return {
          ...item,
          [field]: value
        };
      })
    }));
  }

  function addLineItem() {
    markDirty();
    setForm((current) => ({
      ...current,
      lineItems: [...current.lineItems, blankLineItem()]
    }));
  }

  function removeLineItem(lineId) {
    markDirty();
    setForm((current) => ({
      ...current,
      lineItems:
        current.lineItems.length > 1
          ? current.lineItems.filter((item) => item.id !== lineId)
          : [blankLineItem()]
    }));
  }

  const location = useLocation();
  useNewEntry(() => {
    const customerId = location.state?.customerId;
    if (customerId && !customers.some(customer => customer.id === customerId)) {
      showToast({ variant: "error", title: "Customer unavailable", message: "Choose another saved customer." });
      return;
    }
    startNewOrder();
    if (customerId) {
      selectSavedCustomer(customerId);
      setSaveDirty(false);
    }
  }, ordersReady && !loadFailed);

  function startNewOrder() {
    setSelectedOrderId("");
    setForm({
      ...blankOrder(),
      customerMode: customers.length ? "saved" : "oneTime",
      orderNumber: getNextOrderNumber(orders)
    });
    setSaveDirty(false);
    setSaveSaved(false);
    setSaveError(false);
    setEditorOpen(true);
  }

  function loadOrder(order) {
    setSelectedOrderId(order.id);
    setForm({
      ...blankOrder(),
      ...order,
      customerSnapshot: {
        ...blankCustomerSnapshot(),
        ...(order.customerSnapshot || {})
      },
      lineItems: order.lineItems?.length ? order.lineItems : [blankLineItem()]
    });
    setSaveDirty(false);
    setSaveSaved(false);
    setSaveError(false);
    setEditorOpen(true);
  }

  async function quickAddCustomerIfNeeded(orderToSave) {
    if (orderToSave.customerMode !== "quickAdd") return orderToSave;

    const snapshot = orderToSave.customerSnapshot || {};
    const customerName = String(snapshot.name || snapshot.businessName || "").trim();

    if (!customerName) {
      throw new Error("Customer name is required for Quick Add.");
    }

    const customerToSave = {
      name: snapshot.name || snapshot.businessName || "",
      businessName: snapshot.businessName || "",
      customerType: snapshot.customerType || "Retail customer",
      status: "Active",
      email: snapshot.email || "",
      phone: snapshot.phone || "",
      preferredContact: snapshot.preferredContact || "Email",
      productInterests: "",
      source: "Order quick add",
      lastContactDate: todayString(),
      followUpDate: "",
      notes: snapshot.notes || ""
    };

    const customerId = await saveCustomer(user.uid, customerToSave);

    return {
      ...orderToSave,
      customerMode: "saved",
      customerId,
      customerSnapshot: {
        ...snapshot,
        customerType: customerToSave.customerType,
        preferredContact: customerToSave.preferredContact
      }
    };
  }

  async function handleSaveOrder() {
    if (!user || saving) return;

    const customerName = String(
      form.customerSnapshot?.name || form.customerSnapshot?.businessName || ""
    ).trim();

    if (!customerName) {
      setSaveError(true);
      showToast({
        variant: "warning",
        title: "Customer needed",
        message: "Add a customer name, select a saved customer, or use a one-time customer."
      });
      return;
    }

    if (form.lineItems.some(item => item.mode === "product" && !item.productId)) {
      showToast({ variant: "warning", title: "Choose a product", message: "Select a product or switch to Manual." });
      return;
    }
    const filledLineItems = (form.lineItems || []).filter(isLineItemFilled);

    if (
      !filledLineItems.length ||
      filledLineItems.some(item => !String(item.productName || "").trim() || !(Number(item.quantity) > 0) || Number(item.unitPrice) < 0)
    ) {
      setSaveError(true);
      showToast({
        variant: "warning",
        title: "Line item needed",
        message: "Enter an item name, a positive quantity and a nonnegative price."
      });
      return;
    }

    setSaving(true);
    setSaveError(false);

    try {
      const cleanLineItems = filledLineItems.map((item) => ({
        ...item,
        quantity: Number(item.quantity) || 0,
        unitPrice: Number(item.unitPrice) || 0,
        lineTotal: (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
      }));

      const totals = calculateOrder({
        ...form,
        lineItems: cleanLineItems
      });

      const orderToSave = await quickAddCustomerIfNeeded({
        ...form,
        orderNumber: form.orderNumber || getNextOrderNumber(orders),
        lineItems: cleanLineItems,
        totals
      });

      // Generate the ID before writing so the calendar link and order save together.
      const savedId = orderToSave.id || makeOrderId();
      const finalizedOrder = {
        ...orderToSave,
        id: savedId,
        calendarSyncEnabled: orderToSave.calendarSyncEnabled !== false,
        calendarEvent:
          orderToSave.calendarSyncEnabled === false
            ? null
            : buildOrderCalendarEvent(
                {
                  ...orderToSave,
                  id: savedId
                },
                savedId
              )
      };

      await saveOrder(user.uid, finalizedOrder);
      notifyCalendarModule("saved", finalizedOrder);

      setSelectedOrderId(savedId);
      setForm({
        ...blankOrder(),
        ...finalizedOrder,
        customerSnapshot: {
          ...blankCustomerSnapshot(),
          ...(finalizedOrder.customerSnapshot || {})
        },
        lineItems: finalizedOrder.lineItems?.length
          ? finalizedOrder.lineItems
          : [blankLineItem()]
      });

      setSaveDirty(false);
      setSaveSaved(true);
      setEditorOpen(false);

      showToast({
        variant: "success",
        title: "Order saved",
        message: orderToSave.orderNumber + " · " + orderToSave.status
      });

      window.setTimeout(() => {
        setSaveSaved(false);
      }, 1200);

      await loadData();
    } catch (error) {
      console.error("Could not save order:", error);
      setSaveError(true);
      showToast({
        variant: "error",
        title: "Order could not be saved",
        message: error.message || "Please check the order and try again."
      });
    } finally {
      setSaving(false);
    }
  }

  function requestDeleteOrder(order) {
    if (!order?.id) return;
    setDeleteTarget(order);
  }

  async function confirmDeleteOrder() {
    if (!user || !deleteTarget?.id) return;

    try {
      await deleteOrder(user.uid, deleteTarget.id);
      notifyCalendarModule("deleted", deleteTarget);

      if (selectedOrderId === deleteTarget.id) {
        setSelectedOrderId("");
        setForm(blankOrder());
        setEditorOpen(false);
      }

      showToast({
        variant: "success",
        title: "Order deleted",
        message: `${deleteTarget.orderNumber || "Order"} was removed.`
      });

      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      console.error("Could not delete order:", error);
      showToast({
        variant: "error",
        title: "Order could not be deleted",
        message: "Please try again."
      });
    }
  }

  const filteredOrders = useMemo(() => {
    const search = normalize(queryText);

    return orders.filter((order) => {
      const customer = order.customerSnapshot || {};
      const matchesSearch = search
        ? [
            order.orderNumber,
            customer.name,
            customer.businessName,
            customer.email,
            customer.phone,
            order.status,
            order.dueDate,
            order.fulfillmentType,
            order.internalNotes,
            ...(order.lineItems || []).map((item) => item.productName)
          ]
            .map(normalize)
            .some((value) => value.includes(search))
        : true;

      return matchesSearch && matchesQueue(order, statusFilter, today);
    }).sort(compareOrders);
  }, [orders, queryText, statusFilter, today]);

  const queueIcons = { "Open orders": ClipboardList, Overdue: ClockAlert, "Due today": CalendarDays, Ready: PackageCheck };
  const queues = Object.keys(queueIcons);
  const outstanding = orders.filter(orderIsCommitted).reduce((sum, order) =>
    sum + (Number(order.totals?.balanceDue ?? order.totals?.total) || 0), 0);

  const totals = calculateOrder(form);

  if (!user) {
    return (
      <div className="ordersModule modulePage">
        <ModuleWalkthrough
        result={toast?.title}
          isOpen={showGuide}
          moduleKey="orders"
          title="How to Use Orders"
          onClose={() => setShowGuide(false)}
        >
          <OrdersGuideContent />
        </ModuleWalkthrough>

        <ModuleHero
          eyebrow="Orders"
          accent="orders"
          icon={Package}
          title="Sign in to manage customer orders."
          description="Create orders, connect customers, add products, and track fulfillment from draft through completion."
          className="ordersHero"
          actions={[
            {
              label: "Sign in with Google",
              onClick: loginWithGoogle
            }
          ]}
        />
      </div>
    );
  }

  return (
    <div className="ordersModule modulePage">
      <ModuleWalkthrough
        result={toast?.title}
        isOpen={showGuide}
        moduleKey="orders"
        title="How to Use Orders"
        onClose={() => setShowGuide(false)}
      >
        <OrdersGuideContent />
      </ModuleWalkthrough>

      <ModuleHero
        eyebrow="Fulfillment"
        accent="orders"
        icon={Package}
        title="Orders"
        description={loadFailed ? "Order balances unavailable." : loading ? "Checking orders…" : money(outstanding) + " due on committed orders."}
        actions={[
          { label: "Guide", icon: CircleHelp, variant: "secondary", onClick: () => setShowGuide(true) },
          {
            label: "New Order",
            icon: Plus,
            disabled: !ordersReady || loading || loadFailed,
            onClick: startNewOrder
          }
        ]}
      />

      <ModuleShortcuts
        label="Order views"
        items={queues.map(label => ({
          label,
          icon: queueIcons[label],
          count: loading || loadFailed ? "—" : orders.filter(order => matchesQueue(order, label, today)).length,
          pressed: statusFilter === label,
          onClick: () => { setStatusFilter(label); setQueryText(""); }
        }))}
      />

      <section className="orderDirectory workspacePanel" aria-label="Order directory">
        <div className="orderFilters">
          <input type="search" value={queryText} placeholder="Search customer, item, date or order"
            aria-label="Search orders" onChange={event => setQueryText(event.target.value)} />
          <select aria-label="Filter orders" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            {[...queues, "All orders", ...ORDER_STATUSES.filter(status => status !== "Ready")].map(label =>
              <option key={label}>{label}</option>)}
          </select>
          <button type="button" className="secondaryButton" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} />Refresh
          </button>
        </div>
        {loadFailed ? <p role="alert">Orders couldn’t load. Select Refresh to try again.</p>
          : loading ? <p role="status">Loading orders…</p>
          : !filteredOrders.length ? (
            <div className="orderBlank">
              <h3>{!orders.length ? "Create your first order" : queryText ? "No matches" : "No orders in this view"}</h3>
              {!orders.length ? <p>Choose New order to enter a customer, items and a fulfillment date.</p> :
                <button className="secondaryButton" type="button" onClick={() => { setQueryText(""); setStatusFilter("All orders"); }}>Show all orders</button>}
            </div>
          ) : filteredOrders.map(order => {
            const due = dueLabel(order, today);
            return (
              <article key={order.id} className="orderQueueRow">
                <button className="orderOpen" type="button" onClick={() => loadOrder(order)}>
                  <span><strong>{orderCustomerDisplay(order)}</strong>
                    <small>{order.orderNumber} · {compactLineSummary(order.lineItems || []) || "No items"}</small>
                  </span>
                  <span data-due={due}><strong>{due}</strong>
                    <small>{due === "Overdue" && order.dueDate + " · "}{order.fulfillmentType || "Not set"}</small>
                  </span>
                  <StatusPill label={order.status || "Draft"} variant={getOrderStatusVariant(order.status)} />
                  <span><strong>{money(order.totals?.total)}</strong>
                    <small>{money(order.totals?.balanceDue ?? order.totals?.total)} due</small>
                  </span>
                  <Edit3 size={16} aria-hidden="true" />
                </button>
                <button className="iconButton" type="button" aria-label={`Delete order ${order.orderNumber}`}
                  onClick={() => requestDeleteOrder(order)}><Trash2 size={16} /></button>
              </article>
            );
          })}
      </section>

      {editorOpen ? (
        <div className="ordersEditorOverlay" aria-label={form.id ? "Edit order" : "New order"} role="dialog" aria-modal="true">
          <WorkspacePanel
            eyebrow="Editor"
            title={form.id ? form.orderNumber || "Edit Order" : "New Order"}
            className="ordersEditorPanel ordersEditorModal"
            actions={[
              {
                label: "Close",
                icon: X,
                variant: "secondary",
                onClick: closeEditor,
                disabled: saving
              }
            ]}
          >
            <div className="ordersFloatingSaveBar">
              <div><span>Balance due</span><strong>{money(totals.balanceDue)}</strong></div>
              <SaveButton dirty={saveDirty} saving={saving} saved={saveSaved} error={saveError}
                label="Save order" dirtyLabel="Save order" errorLabel="Retry save" onClick={handleSaveOrder} />
            </div>

            <div className="orderBasics">
              <FormField label="Status">
                <select aria-label="Status"
                  value={form.status}
                  onChange={(event) => updateOrderField("status", event.target.value)}
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Due date">
                <input aria-label="Due date"
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => updateOrderField("dueDate", event.target.value)}
                />
              </FormField>
              <FormField label="Fulfillment">
                <select aria-label="Fulfillment"
                  value={form.fulfillmentType}
                  onChange={(event) =>
                    updateOrderField("fulfillmentType", event.target.value)
                  }
                >
                  {FULFILLMENT_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Pricing">
                <select aria-label="Pricing"
                  value={form.pricingMode}
                  onChange={(event) => updatePricingMode(event.target.value)}
                >
                  <option value="retail">Retail pricing</option>
                  <option value="wholesale">Wholesale pricing</option>
                </select>
              </FormField>
            </div>
            <details className="orderMore">
              <summary>Order number, date &amp; calendar</summary>
              <div className="formGrid compactFormGrid">
              <FormField label="Order Number">
                <input aria-label="Order Number"
                  value={form.orderNumber}
                  onChange={(event) => updateOrderField("orderNumber", event.target.value)}
                  placeholder="ORD-000001"
                />
              </FormField>
              <FormField label="Order Date">
                <input aria-label="Order Date"
                  type="date"
                  value={form.orderDate}
                  onChange={(event) => updateOrderField("orderDate", event.target.value)}
                />
              </FormField>
              <FormField label="Calendar Sync">
                <select aria-label="Calendar Sync"
                  value={form.calendarSyncEnabled === false ? "off" : "on"}
                  onChange={(event) =>
                    updateOrderField("calendarSyncEnabled", event.target.value === "on")
                  }
                >
                  <option value="on">Show due date on Calendar</option>
                  <option value="off">Do not show on Calendar</option>
                </select>
              </FormField>
              </div>
            </details>

            <div className="ordersSubPanel">
              <div className="workspaceHeader compactPanelHeader">
                <div>
                  <h3>Customer</h3>
                </div>
                <Users size={20} />
              </div>

              <div className="ordersCustomerModeGrid">
                {CUSTOMER_MODES.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    className={`ordersChoiceButton ${
                      form.customerMode === mode.value ? "selected" : ""
                    }`}
                    onClick={() => updateCustomerMode(mode.value)}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {form.customerMode === "saved" ? (
                <FormField label="Saved Customer">
                  <select aria-label="Saved Customer"
                    value={form.customerId}
                    onChange={(event) => selectSavedCustomer(event.target.value)}
                  >
                    <option value="">Select saved customer...</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.businessName
                          ? `${customer.businessName} (${customer.name || "contact"})`
                          : customer.name || "Unnamed Customer"}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : null}

              <div className="formGrid compactFormGrid">
                <FormField label="Customer Name" required>
                  <input aria-label="Customer Name"
                    value={form.customerSnapshot.name}
                    disabled={form.customerMode === "saved" && Boolean(form.customerId)}
                    onChange={(event) => updateCustomerSnapshot("name", event.target.value)}
                    placeholder="Customer or contact name"
                  />
                </FormField>

              </div>
              <details className="orderMore" open={form.customerMode === "quickAdd" || Boolean(form.customerSnapshot.businessName)}>
                <summary>Business, contact details &amp; notes</summary>
                <div className="formGrid compactFormGrid">
                <FormField label="Business Name">
                  <input aria-label="Business Name"
                    value={form.customerSnapshot.businessName}
                    disabled={form.customerMode === "saved" && Boolean(form.customerId)}
                    onChange={(event) =>
                      updateCustomerSnapshot("businessName", event.target.value)
                    }
                    placeholder="Optional"
                  />
                </FormField>

                <FormField label="Email">
                  <input aria-label="Email"
                    type="email"
                    value={form.customerSnapshot.email}
                    disabled={form.customerMode === "saved" && Boolean(form.customerId)}
                    onChange={(event) => updateCustomerSnapshot("email", event.target.value)}
                    placeholder="name@example.com"
                  />
                </FormField>

                <FormField label="Phone">
                  <input aria-label="Phone"
                    value={form.customerSnapshot.phone}
                    disabled={form.customerMode === "saved" && Boolean(form.customerId)}
                    onChange={(event) => updateCustomerSnapshot("phone", event.target.value)}
                    placeholder="Optional"
                  />
                </FormField>

                {form.customerMode === "quickAdd" ? (
                  <>
                    <FormField label="Customer Type">
                      <select aria-label="Customer Type"
                        value={form.customerSnapshot.customerType}
                        onChange={(event) =>
                          updateCustomerSnapshot("customerType", event.target.value)
                        }
                      >
                        {CUSTOMER_TYPES.map((type) => (
                          <option key={type}>{type}</option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Preferred Contact">
                      <input aria-label="Preferred Contact"
                        value={form.customerSnapshot.preferredContact}
                        onChange={(event) =>
                          updateCustomerSnapshot("preferredContact", event.target.value)
                        }
                        placeholder="Email, Phone, Text"
                      />
                    </FormField>
                  </>
                ) : null}

                <FormField label="Customer / Order Notes" fullWidth>
                  <input aria-label="Customer / Order Notes"
                    value={form.customerSnapshot.notes || ""}
                    disabled={form.customerMode === "saved" && Boolean(form.customerId)}
                    onChange={(event) => updateCustomerSnapshot("notes", event.target.value)}
                    placeholder="Preferences, allergies, delivery notes, or context"
                  />
                </FormField>
                </div>
              </details>


              {form.customerMode === "quickAdd" ? (
                <p className="ordersHelperText">
                  This customer will be saved to the Customers module when the order is saved.
                </p>
              ) : null}

              {form.customerMode === "oneTime" ? (
                <p className="ordersHelperText">
                  This customer will only be stored on this order and will not be added to Customers.
                </p>
              ) : null}
            </div>

            <div className="ordersSubPanel">
              <div className="workspaceHeader compactPanelHeader">
                <div>
                  <p className="eyebrow">Products</p>
                  <h3>Line Items</h3>
                </div>

                <button className="secondaryButton compactButton" type="button" onClick={addLineItem}>
                  <Plus size={15} />
                  Add Line
                </button>
              </div>

              <div className="ordersLineList">
                {form.lineItems.map((item) => (
                  <div className="ordersLineRow" key={item.id}>
                    <div className="ordersLineProduct">
                      <div className="ordersLineMode">
                        <button
                          type="button"
                          className={item.mode === "product" || item.productId ? "selected" : ""}
                          onClick={() =>
                            updateLineItem(item.id, "mode", "product")
                          }
                          disabled={!products.length}
                        >
                          Product
                        </button>
                        <button
                          type="button"
                          className={item.mode !== "product" && !item.productId ? "selected" : ""}
                          onClick={() => updateLineItem(item.id, "mode", "manual")}
                        >
                          Manual
                        </button>
                      </div>

                      {item.productId || item.mode === "product" ? (
                        <select
                          aria-label="Product" value={item.productId}
                          onChange={(event) =>
                            updateLineItem(item.id, "productId", event.target.value)
                          }
                        >
                          <option value="" disabled>Choose product</option>
                          {item.productId && !products.some(product => product.id === item.productId) &&
                            <option value={item.productId}>{item.productName}</option>}
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name} ({product.sourceLabel})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          aria-label="Manual item name" value={item.productName}
                          onChange={(event) =>
                            updateLineItem(item.id, "productName", event.target.value)
                          }
                          placeholder="Manual item name"
                        />
                      )}
                    </div>

                    <label>Qty
                    <input
                      type="number" inputMode="decimal"
                      step="0.01"
                      value={item.quantity}
                      onChange={(event) =>
                        updateLineItem(item.id, "quantity", event.target.value)
                      }
                    />
                    </label>

                    <label>Unit
                    <input
                      value={item.unitLabel}
                      onChange={(event) =>
                        updateLineItem(item.id, "unitLabel", event.target.value)
                      }
                      placeholder="each"
                    />
                    </label>

                    <label>Price
                    <input
                      type="number" inputMode="decimal"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(event) =>
                        updateLineItem(item.id, "unitPrice", event.target.value)
                      }
                      placeholder="0.00"
                    />
                    </label>

                    <span className="ordersLineTotal">
                      {money((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}
                    </span>

                    <button
                      className="iconButton danger"
                      type="button"
                      onClick={() => removeLineItem(item.id)}
                      aria-label="Remove line item"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="ordersSubPanel">
              <div className="workspaceHeader compactPanelHeader">
                <div>
                  <p className="eyebrow">Totals</p>
                  <h3>Order Summary</h3>
                </div>
                <DollarSign size={20} />
              </div>

              <div className="ordersTotalsGrid">
                <FormField label="Discount $">
                  <input aria-label="Discount $"
                    type="number" inputMode="decimal"
                    step="0.01"
                    value={form.discountAmount}
                    onChange={(event) =>
                      updateOrderField("discountAmount", event.target.value)
                    }
                    placeholder="0.00"
                  />
                </FormField>

                <FormField label="Service / Delivery Fee $">
                  <input aria-label="Service / Delivery Fee $"
                    type="number" inputMode="decimal"
                    step="0.01"
                    value={form.serviceFee}
                    onChange={(event) =>
                      updateOrderField("serviceFee", event.target.value)
                    }
                    placeholder="0.00"
                  />
                </FormField>

                <FormField label="Tax %">
                  <input aria-label="Tax %"
                    type="number" inputMode="decimal"
                    step="0.01"
                    value={form.taxRate}
                    onChange={(event) => updateOrderField("taxRate", event.target.value)}
                    placeholder="0"
                  />
                </FormField>

                <FormField label="Deposit Paid $">
                  <input aria-label="Deposit Paid $"
                    type="number" inputMode="decimal"
                    step="0.01"
                    value={form.depositPaid}
                    onChange={(event) =>
                      updateOrderField("depositPaid", event.target.value)
                    }
                    placeholder="0.00"
                  />
                </FormField>

                <div>
                  <span>Subtotal</span>
                  <strong>{money(totals.subtotal)}</strong>
                </div>

                <div>
                  <span>Service Fee</span>
                  <strong>{money(totals.serviceFee)}</strong>
                </div>

                <div>
                  <span>Tax</span>
                  <strong>{money(totals.taxAmount)}</strong>
                </div>

                <div>
                  <span>Total</span>
                  <strong>{money(totals.total)}</strong>
                </div>

                <div className="ordersBalanceDue">
                  <span>Balance Due</span>
                  <strong>{money(totals.balanceDue)}</strong>
                </div>
              </div>

              <div className="formGrid compactFormGrid">
                <FormField label="Customer Notes" fullWidth>
                  <textarea aria-label="Customer Notes"
                    value={form.customerNotes}
                    onChange={(event) => updateOrderField("customerNotes", event.target.value)}
                    placeholder="Notes visible to the customer, packing slip, or invoice later"
                  />
                </FormField>

                <FormField label="Internal Notes" fullWidth>
                  <textarea aria-label="Internal Notes"
                    value={form.internalNotes}
                    onChange={(event) => updateOrderField("internalNotes", event.target.value)}
                    placeholder="Internal production notes, delivery notes, or reminders"
                  />
                </FormField>
              </div>
            </div>
          </WorkspacePanel>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Order?"
        message={`Are you sure you want to delete "${
          deleteTarget?.orderNumber || "this order"
        }"? This action cannot be undone.`}
        confirmLabel="Delete"
        confirmVariant="danger"
        cancelLabel="Cancel"
        onConfirm={confirmDeleteOrder}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast
        open={Boolean(toast)}
        variant={toast?.variant}
        title={toast?.title}
        message={toast?.message}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
