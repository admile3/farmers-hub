import { useNewEntry } from "../lib/useNewEntry";
import StatCard from "../components/StatCard.jsx";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { daysUntil, bestByLabel } from "../lib/inventory.js";
import { localDateKey } from "../lib/routines.js";
import { useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CircleHelp,
  Calculator,
  Boxes,
  Tag,
  Minus,
  Edit3,
  PackageCheck,
  Plus,
  Save,
  Search,
  Trash2,
  TrendingDown,
  X
} from "lucide-react";

import ActionMenu from "../components/ActionMenu.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FormField from "../components/FormField.jsx";
import InventoryGuideContent from "../components/InventoryGuideContent.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import StatusPill from "../components/StatusPill.jsx";
import Toast from "../components/Toast.jsx";
import WorkspacePanel from "../components/WorkspacePanel.jsx";

import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext.jsx";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import {
  adjustInventoryStock,
  deleteInventoryItem,
  getInventoryItems,
  saveInventoryItem
} from "../services/inventoryService.js";
import { getProducts } from "../services/productService.js";
import { getSpiceRecipes } from "../services/spiceKitchenService.js";

const inventoryCategories = [
  "Microgreens",
  "Spices",
  "Packaging",
  "Seeds",
  "Ingredients",
  "Finished Goods",
  "Market Supplies",
  "Cleaning Supplies",
  "Equipment",
  "Other"
];

const inventoryStatuses = [
  "In Stock",
  "Low Stock",
  "Out of Stock",
  "Use/Sell Soon",
  "Expired",
  "Archived"
];

const sourceModules = [
  "Manual",
  "Products & Pricing",
  "Spice Kitchen",
  "Baking Planner",
  "Market Prep Planner",
  "Planting Scheduler",
  "Orders",
  "Other"
];

const storageLocations = [
  "Grow Room",
  "Refrigerator",
  "Freezer",
  "Dry Storage",
  "Market Bins",
  "Packaging Area",
  "Kitchen",
  "Other"
];

const blankInventoryItem = {
  id: "",
  name: "",
  category: "Finished Goods",
  sourceModule: "Manual",
  productId: "",
  productName: "",
  recipeId: "",
  recipeName: "",
  variantId: "",
  variantName: "",
  quantityOnHand: "",
  unit: "each",
  parLevel: "",
  reorderPoint: "",
  storageLocation: "",
  costPerUnit: "",
  wholesalePrice: "",
  retailPrice: "",
  bestByDate: "",
  status: "In Stock",
  notes: ""
};

function parseLocalDate(dateString) {
  if (!dateString) return null;

  const [year, month, day] = String(dateString).split("-").map(Number);

  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

function formatDate(dateString) {
  const date = parseLocalDate(dateString);
  if (!date) return "";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function parseInventoryNumber(value) {
  if (value === "" || value === null || value === undefined) return 0;

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const directNumber = Number(value);
  if (Number.isFinite(directNumber)) return directNumber;

  const match = String(value).match(/-?\d+(\.\d+)?/);
  if (!match) return 0;

  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value) {
  const number = parseInventoryNumber(value);

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6
  });
}

function formatCurrency(value) {
  const number = parseInventoryNumber(value);

  return number.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function cleanCurrencyInput(value) {
  if (value === "" || value === null || value === undefined) return "";

  const number = parseInventoryNumber(value);
  return Number.isFinite(number) ? number.toFixed(2) : "";
}

function cleanNumber(value) {
  if (value === "" || value === null || value === undefined) return "";
  const number = parseInventoryNumber(value);
  return Number.isFinite(number) ? number : "";
}

function moneyValue(value) {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "";
}

function numberOrFallback(...values) {
  for (const value of values) {
    if (value === "" || value === null || value === undefined) continue;
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }

  return "";
}

function formatPackageSize(size, unit) {
  const amount = Number(size) || 0;
  if (!amount) return "";
  return `${Number(amount.toFixed(3)).toString()} ${unit || ""}`.trim();
}

function buildSpiceDirectoryProducts(spiceRecipes = []) {
  const products = [];

  spiceRecipes
    .filter((recipe) => recipe?.listInProductDirectory)
    .forEach((recipe) => {
      const packageRows = Array.isArray(recipe.productPackages)
        ? recipe.productPackages
        : [];
      const costPerOunce = Number(recipe.formulaCostPerOunce) || 0;
      const listSizesAsUniqueProducts = Boolean(recipe.listSizesAsUniqueProducts);

      if (listSizesAsUniqueProducts) {
        packageRows.forEach((packageItem, index) => {
          const packageName =
            packageItem.name ||
            formatPackageSize(packageItem.size, packageItem.unit) ||
            `Size ${index + 1}`;
          const ingredientCost =
            Number(packageItem.ingredientCost) ||
            (Number(packageItem.packageOunces) || 0) * costPerOunce;

          products.push({
            id: `spice-${recipe.id}-${index}`,
            sourceType: "spice",
            sourceLabel: "Spice Kitchen",
            sourceRecipeId: recipe.id,
            sourceVariantIndex: index,
            isGeneratedProduct: true,
            isVariantProduct: true,
            parentName: recipe.name,
            name: `${recipe.name} - ${packageName}`,
            category: "Spices",
            status: "Active",
            sku: packageItem.sku || "",
            unitLabel: packageName,
            description: recipe.notes || "",
            retailPrice: moneyValue(packageItem.retailPrice),
            wholesalePrice: moneyValue(packageItem.wholesalePrice),
            batchIngredientCost: moneyValue(ingredientCost),
            batchUnits: numberOrFallback(packageItem.batchUnits, 1),
            packagingCostPerUnit: moneyValue(packageItem.packagingCostPerUnit),
            notes: "Generated from Spice Kitchen.",
            generatedVariants: [],
            updatedAt: recipe.updatedAt || recipe.createdAt || ""
          });
        });

        return;
      }

      const variants = packageRows.map((packageItem, index) => {
        const packageName =
          packageItem.name ||
          formatPackageSize(packageItem.size, packageItem.unit) ||
          `Size ${index + 1}`;
        const ingredientCost =
          Number(packageItem.ingredientCost) ||
          (Number(packageItem.packageOunces) || 0) * costPerOunce;

        return {
          id: `spice-${recipe.id}-variant-${index}`,
          packageIndex: index,
          name: packageName,
          size: packageItem.size,
          unit: packageItem.unit,
          packageOunces: packageItem.packageOunces,
          ingredientCost: moneyValue(ingredientCost),
          costPerUnit: moneyValue(ingredientCost),
          sku: packageItem.sku || "",
          retailPrice: moneyValue(packageItem.retailPrice),
          wholesalePrice: moneyValue(packageItem.wholesalePrice),
          packagingCostPerUnit: moneyValue(packageItem.packagingCostPerUnit),
          batchUnits: numberOrFallback(packageItem.batchUnits, 1)
        };
      });

      const firstVariant = variants[0] || null;

      products.push({
        id: `spice-${recipe.id}`,
        sourceType: "spice",
        sourceLabel: "Spice Kitchen",
        sourceRecipeId: recipe.id,
        isGeneratedProduct: true,
        name: recipe.name || "Untitled Spice Blend",
        category: "Spices",
        status: "Active",
        sku: firstVariant?.sku || "",
        unitLabel: firstVariant?.name || "package",
        description: recipe.notes || "",
        retailPrice: firstVariant?.retailPrice || "",
        wholesalePrice: firstVariant?.wholesalePrice || "",
        batchIngredientCost: firstVariant?.ingredientCost || moneyValue(costPerOunce),
        batchUnits: firstVariant?.batchUnits || 1,
        packagingCostPerUnit: firstVariant?.packagingCostPerUnit || "",
        notes: "Generated from Spice Kitchen. Package sizes are shown as variants.",
        formulaCostPerOunce: costPerOunce,
        generatedVariants: variants,
        listSizesAsUniqueProducts,
        selectedVariantId: firstVariant?.id || "",
        selectedVariantName: firstVariant?.name || "",
        updatedAt: recipe.updatedAt || recipe.createdAt || ""
      });
    });

  return products;
}

function buildBakingDirectoryProducts(bakingRecipes = []) {
  return bakingRecipes
    .filter((recipe) => recipe?.listInProductDirectory)
    .map((recipe) => {
      const directory = recipe.productDirectory || {};
      const productName = directory.productName || recipe.name || "Untitled Baking Product";
      const unitsPerBatch = Number(directory.unitsPerBatch) || Number(recipe.ovenCapacityUnits) || 1;
      const batchIngredientCost =
        recipe.pricingSummary?.totalCost ||
        recipe.productDirectory?.batchIngredientCost ||
        "";

      return {
        id: `baking-${recipe.id}`,
        sourceType: "baking",
        sourceLabel: "Baking Planner",
        sourceRecipeId: recipe.id,
        isGeneratedProduct: true,
        name: productName,
        category:
          recipe.category === "Loaf" ||
          recipe.category === "Baguette" ||
          recipe.category === "Pan Loaf"
            ? "Bread"
            : "Baked Goods",
        status: "Active",
        sku: "",
        unitLabel: directory.sellingUnit || recipe.unitsLabel || "unit",
        description: directory.notes || "",
        retailPrice: "",
        wholesalePrice: "",
        batchIngredientCost: moneyValue(batchIngredientCost),
costPerUnit: moneyValue(
  recipe.pricingSummary?.costPerUnit ||
    recipe.productDirectory?.costPerUnit ||
    (Number(batchIngredientCost) && Number(unitsPerBatch)
      ? Number(batchIngredientCost) / Number(unitsPerBatch)
      : "")
),
        batchUnits: unitsPerBatch,
        packagingCostPerUnit: "",
        notes: "Generated from Baking Planner.",
        generatedVariants: [],
        updatedAt: recipe.updatedAt || ""
      };
    });
}

function isArchived(item) {
  return item.status === "Archived";
}

function isOutOfStock(item) {
  return !isArchived(item) && parseInventoryNumber(item.quantityOnHand) <= 0;
}

function isLowStock(item) {
  const quantity = parseInventoryNumber(item.quantityOnHand);
  const reorderPoint = parseInventoryNumber(item.reorderPoint);

  return !isArchived(item) && quantity > 0 && reorderPoint > 0 && quantity <= reorderPoint;
}

function isExpired(item) {
  const quantity = parseInventoryNumber(item.quantityOnHand);
  const bestByDays = daysUntil(item.bestByDate);

  return (
    !isArchived(item) &&
    quantity > 0 &&
    bestByDays !== null &&
    bestByDays < 0
  );
}

function isUseSellSoon(item) {
  const quantity = parseInventoryNumber(item.quantityOnHand);
  const bestByDays = daysUntil(item.bestByDate);

  return (
    !isArchived(item) &&
    quantity > 0 &&
    bestByDays !== null &&
    bestByDays >= 0 &&
    bestByDays <= 14
  );
}

function isInStock(item) {
  return (
    !isArchived(item) &&
    !isOutOfStock(item) &&
    !isLowStock(item) &&
    !isUseSellSoon(item) &&
    !isExpired(item)
  );
}

function getItemComputedStatus(item) {
  if (isArchived(item)) return "Archived";
  if (isExpired(item)) return "Expired";
  if (isOutOfStock(item)) return "Out of Stock";
  if (isLowStock(item)) return "Low Stock";
  if (isUseSellSoon(item)) return "Use/Sell Soon";

  return "In Stock";
}

function getItemStatusList(item) {
  if (isArchived(item)) return ["Archived"];

  const statuses = [];

  if (isExpired(item)) statuses.push("Expired");
  if (isOutOfStock(item)) statuses.push("Out of Stock");
  if (isLowStock(item)) statuses.push("Low Stock");
  if (isUseSellSoon(item)) statuses.push("Use/Sell Soon");

  return statuses.length ? statuses : ["In Stock"];
}

function getStatusClass(status) {
  return String(status || "")
    .toLowerCase()
    .replaceAll("+", "")
    .replaceAll("/", "-")
    .replaceAll(" ", "-");
}

function getStatusLabel(item) {
  return getItemComputedStatus(item);
}

function getInventoryValue(item) {
  return parseInventoryNumber(item.quantityOnHand) * parseInventoryNumber(item.costPerUnit);
}

function getWholesaleValue(item) {
  return parseInventoryNumber(item.quantityOnHand) * parseInventoryNumber(item.wholesalePrice);
}

function getRetailValue(item) {
  return parseInventoryNumber(item.quantityOnHand) * parseInventoryNumber(item.retailPrice);
}

function InventoryDetail({ label, value }) {
  if (value === undefined || value === null || value === "") return null;

  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ItemStatusPills({ item }) {
  return (
    <div className="inventoryStatusPillStack">
      {getItemStatusList(item).map((status) => (
        <span className={`inventoryStatusPill ${getStatusClass(status)}`} key={status}>
          {status}
        </span>
      ))}
    </div>
  );
}

export default function Inventory() {
  const { user, loginWithGoogle } = useAuth();
  const { isDirty: hasUnsavedChanges, markUnsaved, markSaved } = useUnsavedChanges();

  const [inventoryItems, setInventoryItems] = useState([]);
  const [directoryProducts, setDirectoryProducts] = useState([]);
  const [itemForm, setItemForm] = useState(blankInventoryItem);
  const [editingItemId, setEditingItemId] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [addMode, setAddMode] = useState("existing");
  const [existingItemSearch, setExistingItemSearch] = useState("");
  const [selectedExistingItemId, setSelectedExistingItemId] = useState("");
  const [selectedDirectoryVariantId, setSelectedDirectoryVariantId] = useState("");
  const { state } = useLocation();
  const [searchTerm, setSearchTerm] = useState(state?.productSearch || "");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [adjusting, setAdjusting] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [day, setDay] = useState(() => localDateKey());
  useEffect(() => {
    const timer = setInterval(() => setDay(localDateKey()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [locationFilter, setLocationFilter] = useState("All");
  const latestSave = useRef(null);
  useEffect(() => { latestSave.current = saveItem; });
  const [loading, setLoading] = useState(false);
  const [loadingDirectoryProducts, setLoadingDirectoryProducts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  function showStatus(message, type = "info") {
    setToast({
      variant: type === "error" ? "error" : type === "success" ? "success" : "info",
      title: type === "error" ? "Something went wrong" : type === "success" ? "Inventory updated" : "Inventory",
      message
    });
  }

  function markInventoryDirty() {
    markUnsaved({
      source: "Inventory",
      onSave: () => latestSave.current()
    });
  }

  async function loadInventoryItems() {
    if (!user) return;

    setLoading(true);

    try {
      const items = await getInventoryItems(user.uid);
      setInventoryItems(items);
      setLoadFailed(false);
    } catch (error) {
      console.error(error);
      setLoadFailed(true);
      showStatus("Could not load inventory items.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function loadDirectoryProducts() {
    if (!user) return;

    setLoadingDirectoryProducts(true);

    try {
      const [savedProducts, spiceRecipeRows, bakingSnapshot] = await Promise.all([
        getProducts(user.uid),
        getSpiceRecipes(user.uid).catch((error) => {
          console.error(error);
          return [];
        }),
        getDoc(doc(db, "users", user.uid, "bakingPlanner", "main")).catch((error) => {
          console.error(error);
          return null;
        })
      ]);

      const bakingRecipes = bakingSnapshot?.exists?.()
        ? bakingSnapshot.data()?.recipes || []
        : [];

      const manualProducts = Array.isArray(savedProducts)
        ? savedProducts.map((product) => ({
            ...product,
            sourceType: product.sourceType || "manual",
            sourceLabel: product.sourceLabel || "Products & Pricing",
            generatedVariants: product.generatedVariants || []
          }))
        : [];

      const spiceProducts = buildSpiceDirectoryProducts(
        Array.isArray(spiceRecipeRows) ? spiceRecipeRows : []
      );
      const bakingProducts = buildBakingDirectoryProducts(
        Array.isArray(bakingRecipes) ? bakingRecipes : []
      );

      setDirectoryProducts([...manualProducts, ...spiceProducts, ...bakingProducts]);
    } catch (error) {
      console.error(error);
      showStatus("Could not load product directory.", "error");
    } finally {
      setLoadingDirectoryProducts(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadInventoryItems();
      loadDirectoryProducts();
    } else {
      setInventoryItems([]);
      setDirectoryProducts([]);
    }
  }, [user]);

  const inventorySummary = useMemo(() => {
    const activeItems = inventoryItems.filter((item) => !isArchived(item));

    const lowStockItems = activeItems.filter((item) => isLowStock(item));
    const outOfStockItems = activeItems.filter((item) => isOutOfStock(item));
    const useSellSoonItems = activeItems.filter((item) => isUseSellSoon(item));
    const expiredItems = activeItems.filter((item) => isExpired(item));

    const totalValue = activeItems.reduce(
      (sum, item) => sum + getInventoryValue(item),
      0
    );

    const totalWholesaleValue = activeItems.reduce(
      (sum, item) => sum + getWholesaleValue(item),
      0
    );

    const totalRetailValue = activeItems.reduce(
      (sum, item) => sum + getRetailValue(item),
      0
    );

    return {
      activeItems: activeItems.length,
      lowStockItems: lowStockItems.length,
      outOfStockItems: outOfStockItems.length,
      useSellSoonItems: useSellSoonItems.length,
      expiredItems: expiredItems.length,
      totalValue,
      totalWholesaleValue,
      totalRetailValue
    };
  }, [inventoryItems, day]);

  const filteredItems = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return inventoryItems
      .filter((item) => {
        if (categoryFilter !== "All" && item.category !== categoryFilter) return false;

        if (statusFilter !== "All") {
          if (statusFilter === "Low Stock" && !isLowStock(item)) return false;
          if (statusFilter === "Out of Stock" && !isOutOfStock(item)) return false;
          if (statusFilter === "Use/Sell Soon" && !isUseSellSoon(item)) return false;
          if (statusFilter === "Expired" && !isExpired(item)) return false;
          if (statusFilter === "Archived" && !isArchived(item)) return false;
          if (statusFilter === "In Stock" && !isInStock(item)) return false;
        }

        if (locationFilter !== "All" && item.storageLocation !== locationFilter) return false;

        if (!search) return true;

        return (
          item.name?.toLowerCase().includes(search) ||
          item.category?.toLowerCase().includes(search) ||
          item.sourceModule?.toLowerCase().includes(search) ||
          item.storageLocation?.toLowerCase().includes(search) ||
          item.variantName?.toLowerCase().includes(search) ||
          item.productName?.toLowerCase().includes(search) ||
          item.recipeName?.toLowerCase().includes(search) ||
          item.notes?.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => {
        const statusOrder = (item) => {
          if (isExpired(item)) return 0;
          if (isOutOfStock(item)) return 1;
          if (isLowStock(item)) return 2;
          if (isUseSellSoon(item)) return 3;
          if (isArchived(item)) return 5;
          return 4;
        };

        const statusA = statusOrder(a);
        const statusB = statusOrder(b);

        if (statusFilter === "Use/Sell Soon" || statusFilter === "Expired") {
          return a.bestByDate.localeCompare(b.bestByDate) || a.name.localeCompare(b.name);
        }
        if (statusA !== statusB) return statusA - statusB;

        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [inventoryItems, day, searchTerm, categoryFilter, statusFilter, locationFilter]);

  const uniqueLocations = useMemo(() => {
    return Array.from(
      new Set(
        inventoryItems
          .map((item) => item.storageLocation)
          .filter(Boolean)
      )
    ).sort();
  }, [inventoryItems]);

  const allStorageLocationOptions = useMemo(() => {
    return Array.from(new Set([...storageLocations, ...uniqueLocations])).sort((a, b) => {
      const aBaseIndex = storageLocations.indexOf(a);
      const bBaseIndex = storageLocations.indexOf(b);

      if (aBaseIndex !== -1 && bBaseIndex !== -1) return aBaseIndex - bBaseIndex;
      if (aBaseIndex !== -1) return -1;
      if (bBaseIndex !== -1) return 1;

      return a.localeCompare(b);
    });
  }, [uniqueLocations]);

  const directoryProductOptions = useMemo(() => {
    const search = existingItemSearch.trim().toLowerCase();

    return directoryProducts
      .filter((product) => {
        if (!product?.id) return false;
        if (!search) return true;

        const variantNames = Array.isArray(product.generatedVariants)
          ? product.generatedVariants.map((variant) => variant.name).join(" ")
          : "";

        return (
          product.name?.toLowerCase().includes(search) ||
          product.category?.toLowerCase().includes(search) ||
          product.sourceLabel?.toLowerCase().includes(search) ||
          product.sku?.toLowerCase().includes(search) ||
          product.unitLabel?.toLowerCase().includes(search) ||
          variantNames.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [directoryProducts, existingItemSearch]);

  const selectedDirectoryProduct = useMemo(() => {
    return directoryProducts.find((product) => product.id === selectedExistingItemId) || null;
  }, [directoryProducts, selectedExistingItemId]);

  const selectedDirectoryVariants = useMemo(() => {
    return Array.isArray(selectedDirectoryProduct?.generatedVariants)
      ? selectedDirectoryProduct.generatedVariants
      : [];
  }, [selectedDirectoryProduct]);

  function resetModalState() {
    setItemForm(blankInventoryItem);
    setEditingItemId(null);
    setSelectedItem(null);
    setIsFormOpen(false);
    setAddMode(directoryProducts.length ? "existing" : "new");
    setExistingItemSearch("");
    setSelectedExistingItemId("");
    setSelectedDirectoryVariantId("");
  }

  function closeEditor() {
    if (saving || (hasUnsavedChanges && !window.confirm("Discard unsaved inventory changes?"))) return;
    resetModalState();
    markSaved();
  }

  useNewEntry(openNewItem, Boolean(user));
  function openNewItem() {
    setToast(null);
    setItemForm(blankInventoryItem);
    setEditingItemId(null);
    setSelectedItem(null);
    setAddMode(directoryProducts.length ? "existing" : "new");
    setExistingItemSearch("");
    setSelectedExistingItemId("");
    setSelectedDirectoryVariantId("");
    setIsFormOpen(true);

    if (user) {
      loadDirectoryProducts();
    }
  }

  function openEditItem(item) {
    setToast(null);
    setItemForm({
      id: item.id || "",
      name: item.name || "",
      category: item.category || "Finished Goods",
      sourceModule: item.sourceModule || "Manual",
      productId: item.productId || "",
      productName: item.productName || "",
      recipeId: item.recipeId || "",
      recipeName: item.recipeName || "",
      variantId: item.variantId || "",
      variantName: item.variantName || "",
      quantityOnHand: item.quantityOnHand ?? "",
      unit: item.unit || "each",
      parLevel: item.parLevel ?? "",
      reorderPoint: item.reorderPoint ?? "",
      storageLocation: item.storageLocation || "",
      costPerUnit: cleanCurrencyInput(item.costPerUnit),
      wholesalePrice: cleanCurrencyInput(item.wholesalePrice),
      retailPrice: cleanCurrencyInput(item.retailPrice),
      bestByDate: item.bestByDate || "",
      status: item.status || "In Stock",
      notes: item.notes || ""
    });

    setEditingItemId(item.id || null);
    setSelectedItem(item);
    setSelectedExistingItemId(item.productId || item.id || "");
    setSelectedDirectoryVariantId(item.variantId || "");
    setAddMode("existing");
    setIsFormOpen(true);
  }

  function getDirectoryVariant(product, variantId = "") {
    const variants = Array.isArray(product?.generatedVariants)
      ? product.generatedVariants
      : [];

    if (!variants.length) return null;

    return (
      variants.find((variant) => variant.id === variantId) ||
      variants.find((variant) => variant.id === product?.selectedVariantId) ||
      variants[0]
    );
  }

  function getExistingInventoryForDirectoryProduct(product, variant) {
    if (!product?.id) return null;

    return (
      inventoryItems.find((item) => {
        const productMatches = String(item.productId || "") === String(product.id || "");
        const variantMatches = variant?.id
          ? String(item.variantId || "") === String(variant.id || "")
          : true;

        return productMatches && variantMatches;
      }) || null
    );
  }

  function buildInventoryFormFromDirectoryProduct(product, variant = null) {
    const variantName = variant?.name || product.selectedVariantName || "";
    const displayName = variantName && product.generatedVariants?.length
      ? `${product.name} - ${variantName}`
      : product.name || "";

    return {
      ...blankInventoryItem,
      name: displayName,
      category: product.category || "Finished Goods",
      sourceModule: product.sourceLabel || "Products & Pricing",
      productId: product.id || "",
      productName: product.name || "",
      recipeId: product.sourceRecipeId || "",
      recipeName: product.parentName || product.name || "",
      variantId: variant?.id || product.selectedVariantId || "",
      variantName,
      quantityOnHand: "",
      unit: variantName || product.unitLabel || "each",
      costPerUnit:
  cleanCurrencyInput(
    variant?.costPerUnit ||
      product.costPerUnit ||
      variant?.ingredientCost ||
      product.batchIngredientCost ||
      ""
  ),
      wholesalePrice: cleanCurrencyInput(variant?.wholesalePrice || product.wholesalePrice || ""),
      retailPrice: cleanCurrencyInput(variant?.retailPrice || product.retailPrice || ""),
      notes: product.notes || product.description || ""
    };
  }

  function chooseDirectoryProduct(productId) {
    const product = directoryProducts.find((directoryProduct) => directoryProduct.id === productId);

    setSelectedExistingItemId(productId);

    if (!product) {
      setSelectedDirectoryVariantId("");
      setItemForm(blankInventoryItem);
      return;
    }

    const variant = getDirectoryVariant(product);
    const existingInventoryItem = getExistingInventoryForDirectoryProduct(product, variant);

    setSelectedDirectoryVariantId(variant?.id || "");

    if (existingInventoryItem) {
      openEditItem(existingInventoryItem);
      showStatus("Existing inventory record loaded.", "success");
      return;
    }

    setEditingItemId(null);
    setSelectedItem(null);
    setItemForm(buildInventoryFormFromDirectoryProduct(product, variant));
    markInventoryDirty();
  }

  function chooseDirectoryVariant(variantId) {
    if (!selectedDirectoryProduct) return;

    const variant = getDirectoryVariant(selectedDirectoryProduct, variantId);
    const existingInventoryItem = getExistingInventoryForDirectoryProduct(
      selectedDirectoryProduct,
      variant
    );

    setSelectedDirectoryVariantId(variant?.id || "");

    if (existingInventoryItem) {
      openEditItem(existingInventoryItem);
      showStatus("Existing inventory record loaded.", "success");
      return;
    }

    setEditingItemId(null);
    setSelectedItem(null);
    setItemForm(buildInventoryFormFromDirectoryProduct(selectedDirectoryProduct, variant));
    markInventoryDirty();
  }

  function updateItemField(field, value) {
    markInventoryDirty();
    setItemForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function saveItem(event) {
    event?.preventDefault?.();

    if (!user) {
      showStatus("Sign in to save inventory items.", "error");
      return;
    }

    const quantityOnHand = cleanNumber(itemForm.quantityOnHand);
    if ([quantityOnHand, itemForm.parLevel, itemForm.reorderPoint].some(value => Number(value) < 0)) {
      showStatus("Stock levels cannot be negative.", "error");
      return;
    }
    const isZeroQuantity = parseInventoryNumber(quantityOnHand) <= 0;

    const cleanItem = {
      id: itemForm.id || editingItemId || "",
      name: itemForm.name.trim(),
      category: itemForm.category,
      sourceModule: itemForm.sourceModule,
      productId: itemForm.productId || "",
      productName: itemForm.productName || "",
      recipeId: itemForm.recipeId || "",
      recipeName: itemForm.recipeName || "",
      variantId: itemForm.variantId || "",
      variantName: itemForm.variantName || "",
      quantityOnHand: parseInventoryNumber(quantityOnHand),
      unit: itemForm.unit.trim() || "each",
      parLevel:
        itemForm.parLevel === "" || itemForm.parLevel === null || itemForm.parLevel === undefined
          ? ""
          : parseInventoryNumber(itemForm.parLevel),
      reorderPoint:
        itemForm.reorderPoint === "" ||
        itemForm.reorderPoint === null ||
        itemForm.reorderPoint === undefined
          ? ""
          : parseInventoryNumber(itemForm.reorderPoint),
      storageLocation: itemForm.storageLocation.trim(),
      costPerUnit: cleanNumber(itemForm.costPerUnit),
      wholesalePrice: cleanNumber(itemForm.wholesalePrice),
      retailPrice: cleanNumber(itemForm.retailPrice),
      bestByDate: isZeroQuantity ? "" : itemForm.bestByDate,
      status: getItemComputedStatus({ ...itemForm, quantityOnHand }),
      notes: itemForm.notes.trim()
    };

    if (!cleanItem.name) {
      showStatus("Inventory item name is required.", "error");
      return;
    }

    setSaving(true);

    try {
      const savedId = await saveInventoryItem(user.uid, cleanItem);

      setItemForm(blankInventoryItem);
      setEditingItemId(null);
      setSelectedItem(null);
      setSelectedExistingItemId("");
      setSelectedDirectoryVariantId("");
      setExistingItemSearch("");
      setAddMode(directoryProducts.length ? "existing" : "new");
      setIsFormOpen(false);
      markSaved();
      showStatus(editingItemId ? "Inventory item updated." : "Inventory item saved.", "success");

      await loadInventoryItems();

      if (savedId) {
        setSelectedItem(null);
      }
    } catch (error) {
      console.error(error);
      showStatus("Could not save inventory item.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function quickSaveQuantityChange(item, change) {
    if (!user || !item?.id || adjusting || loading || loadFailed) return;
    setAdjusting(item.id);
    try {
      const patch = await adjustInventoryStock(user.uid, item.id, change);
      setInventoryItems(items => items.map(row => row.id === item.id ? { ...row, ...patch } : row));
      showStatus(`${item.name} · ${formatNumber(patch.quantityOnHand)} ${item.unit || "each"} on hand`, "success");
    } catch (error) {
      console.error(error);
      await loadInventoryItems();
      showStatus("Could not adjust stock. Check the current quantity and try again.", "error");
    } finally {
      setAdjusting("");
    }
  }

  async function removeItem(itemId) {
    if (!user || !itemId) return;

    try {
      await deleteInventoryItem(user.uid, itemId);

      if (editingItemId === itemId) {
        resetModalState();
      }

      if (selectedItem?.id === itemId) {
        setSelectedItem(null);
      }

      markSaved();
      showStatus("Inventory item deleted.", "success");
      await loadInventoryItems();
    } catch (error) {
      console.error(error);
      showStatus("Could not delete inventory item.", "error");
    }
  }


  function getStatusVariant(status) {
    const value = String(status || "").toLowerCase();

    if (value.includes("expired") || value.includes("out of stock")) return "danger";
    if (value.includes("low") || value.includes("soon")) return "warning";
    if (value.includes("archived")) return "neutral";
    return "success";
  }

  function requestDeleteItem(item) {
    if (!item?.id) return;

    setDeleteTarget({
      item,
      message: `Delete ${item.name || "this inventory item"}? This cannot be undone.`
    });
  }

  async function confirmDeleteItem() {
    if (!deleteTarget?.item?.id) return;

    await removeItem(deleteTarget.item.id);
    setDeleteTarget(null);
  }

  function getInventoryActions(item) {
    return [
      {
        label: "Edit",
        icon: Edit3,
        onClick: () => openEditItem(item)
      },
      {
        divider: true
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onClick: () => requestDeleteItem(item)
      }
    ];
  }

  function renderInventoryStatus(item) {
    return (
      <div className="inventorySharedStatusStack">
        {getItemStatusList(item).map((status) => (
          <StatusPill
            key={status}
            label={status}
            variant={getStatusVariant(status)}
          />
        ))}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="modulePage inventoryModule">
        <ModuleHero
          eyebrow="Inventory"
          accent="inventory"
          icon={PackageCheck}
          title="Sign in to manage inventory."
          description="Track product quantities, packaging, ingredients, storage locations, reorder points, and expiring inventory from one shared module."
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
    <div className="modulePage inventoryModule">
      <ModuleHero
        eyebrow="Stock control"
        accent="inventory"
        icon={PackageCheck}
        title="Inventory"
        description="Check stock levels, reorder points and best-by dates across storage locations."
        actions={[
          {
            label: "Guide",
            icon: CircleHelp,
            variant: "secondary",
            onClick: () => setShowGuide(true)
          },
          {
            label: "Add Item",
            icon: Plus,
            onClick: openNewItem
          }
        ]}
      />

      {loadFailed && <div role="alert">Inventory may be out of date. <button className="secondaryButton" onClick={loadInventoryItems}>Retry</button></div>}
      <ModuleShortcuts
        label="Inventory alerts"
        items={[
          ["Low Stock", inventorySummary.lowStockItems, TrendingDown],
          ["Out of Stock", inventorySummary.outOfStockItems, PackageCheck],
          ["Use/Sell Soon", inventorySummary.useSellSoonItems, CalendarClock],
          ["Expired", inventorySummary.expiredItems, AlertCircle]
        ].map(([label, count, icon]) => ({
          label,
          icon,
          count: loading || loadFailed ? "—" : count,
          pressed: statusFilter === label,
          onClick: () => setStatusFilter(statusFilter === label ? "All" : label)
        }))}
      />
      <section className="hubStatGrid catalogStats" aria-label="Inventory totals">
        <StatCard icon={PackageCheck} label="Active items" value={loading || loadFailed ? "—" : inventorySummary.activeItems} accent="inventory" />
        <StatCard icon={Calculator} label="Total cost" value={loading || loadFailed ? "—" : formatCurrency(inventorySummary.totalValue)} accent="pricing" />
        <StatCard icon={Boxes} label="Wholesale" value={loading || loadFailed ? "—" : formatCurrency(inventorySummary.totalWholesaleValue)} accent="orders" />
        <StatCard icon={Tag} label="Retail" value={loading || loadFailed ? "—" : formatCurrency(inventorySummary.totalRetailValue)} accent="market" />
      </section>
      <WorkspacePanel
        eyebrow="Directory"
        title="Inventory Items"
        className="stockDirectory"
        description={`${filteredItems.length} of ${inventoryItems.length} shown · Alerts cover all stock. Use/Sell Soon covers 14 days.`}
        actions={searchTerm || categoryFilter !== "All" || statusFilter !== "All" || locationFilter !== "All" ? [{
          label: "Clear filters",
          variant: "secondary",
          onClick: () => {
            setSearchTerm("");
            setStatusFilter("All");
            setLocationFilter("All");
            setCategoryFilter("All");
          }
        }] : []}
        toolbar={
          <FilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search inventory..."
            filters={[
              {
                label: "Category",
                value: categoryFilter,
                onChange: setCategoryFilter,
                options: ["All", ...inventoryCategories]
              },
              {
                label: "Status",
                value: statusFilter,
                onChange: setStatusFilter,
                options: ["All", ...inventoryStatuses]
              },
              {
                label: "Location",
                value: locationFilter,
                onChange: setLocationFilter,
                options: ["All", ...uniqueLocations]
              }
            ]}
          />
        }
      >
        {filteredItems.length ? (
          <div className="inventoryDirectoryTableShell">
            <div className="inventoryDirectoryTableHeader" aria-hidden="true">
              <span>Item</span>
              <span>On hand</span>
              <span>Reorder / Par</span>
              <span>Location</span>
              <span>Status</span>
              <span>Best By</span>
              <span>Unit Cost</span>
              <span>More</span>
            </div>

            <div className="inventoryDirectoryTableRows">
              {filteredItems.map((item) => (
                <div
                  className={`inventoryDirectoryTableRow ${selectedItem?.id === item.id ? "isSelected" : ""}`}
                  key={item.id}
                  onClick={() => { if (!adjusting) openEditItem(item); }}
                >
                  <div className="inventoryDirectoryItemCell" data-label="Item">
                    <button type="button" className="stockName" disabled={Boolean(adjusting)}>{item.name || "Unnamed Item"}</button>
                    <span>{item.category || "Other"} · {item.sourceModule || "Manual"}</span>
                  </div>
                  <div data-label="On hand">
                    <div className="stockCount" onClick={event => event.stopPropagation()}>
                      {!isArchived(item) && <button type="button" aria-label={`Subtract 1 from ${item.name}`}
                        disabled={Boolean(adjusting) || loading || loadFailed || parseInventoryNumber(item.quantityOnHand) < 1}
                        onClick={() => quickSaveQuantityChange(item, -1)}><Minus size={16} /></button>}
                      <strong>{formatNumber(item.quantityOnHand)} {item.unit || "each"}</strong>
                      {!isArchived(item) && <button type="button" aria-label={`Add 1 to ${item.name}`}
                        disabled={Boolean(adjusting) || loading || loadFailed}
                        onClick={() => quickSaveQuantityChange(item, 1)}><Plus size={16} /></button>}
                    </div>
                  </div>
                  <div data-label="Reorder / Par">
                    {cleanNumber(item.reorderPoint) === "" ? "—" : formatNumber(item.reorderPoint)} / {cleanNumber(item.parLevel) === "" ? "—" : formatNumber(item.parLevel)}
                  </div>
                  <div data-label="Location">{item.storageLocation || "Not listed"}</div>

                  <div data-label="Status">
                    {renderInventoryStatus(item)}
                  </div>

                  <div className="inventoryDirectoryBestByCell" data-label="Best By">
                    <strong>{item.bestByDate ? formatDate(item.bestByDate) : "Not listed"}</strong>
                    <span>{bestByLabel(daysUntil(item.bestByDate))}</span>
                  </div>

                  <div data-label="Unit Cost">{formatCurrency(item.costPerUnit)}</div>

                  <div className="inventoryDirectoryActionsCell" data-label="Actions" onClick={(event) => event.stopPropagation()}>
                    {adjusting !== item.id && <ActionMenu items={getInventoryActions(item)} />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <EmptyState icon={Search} title={loading ? "Loading inventory…" : loadFailed ? "Inventory unavailable" : "No inventory found"} message={loading || loadFailed ? "" : inventoryItems.length ? "No inventory items match the current filters." : "Choose Add Item to record your starting quantity and storage location."} />
        )}
      </WorkspacePanel>

      {isFormOpen ? (
        <div className="inventoryModalOverlay" role="dialog" aria-modal="true">
          <div className="inventoryModal inventorySharedModal">
            <div className="inventoryModalHeader">
              <div>
                <p className="eyebrow">{editingItemId ? "Inventory" : "Add Inventory"}</p>
                <h3>{editingItemId ? "Edit inventory item" : "Add Inventory Item"}</h3>
              </div>
              <button type="button" onClick={closeEditor} aria-label="Close inventory form">
                <X size={20} />
              </button>
            </div>

            {!editingItemId ? (
              <div className="inventoryAddModePanel">
                <div className="inventoryAddModeTabs">
                  <button
                    className={addMode === "existing" ? "active" : ""}
                    type="button"
                    onClick={() => {
                      setAddMode("existing");
                      setItemForm(blankInventoryItem);
                      setSelectedExistingItemId("");
                      setSelectedDirectoryVariantId("");
                    }}
                    disabled={!directoryProducts.length && !loadingDirectoryProducts}
                  >
                    Existing Product
                  </button>
                  <button
                    className={addMode === "new" ? "active" : ""}
                    type="button"
                    onClick={() => {
                      setAddMode("new");
                      setItemForm(blankInventoryItem);
                      setSelectedExistingItemId("");
                      setSelectedDirectoryVariantId("");
                    }}
                  >
                    New Product
                  </button>
                </div>

                {addMode === "existing" ? (
                  <div className="inventoryExistingPicker">
                    <FormField label="Select Product Directory Item" fullWidth>
                      <select aria-label="Select Product Directory Item" value={selectedExistingItemId} onChange={(event) => chooseDirectoryProduct(event.target.value)}>
                        <option value="">{loadingDirectoryProducts ? "Loading product directory..." : "Choose a product"}</option>
                        {directoryProductOptions.map((product) => (
                          <option value={product.id} key={product.id}>
                            {product.name} {product.category ? `• ${product.category}` : ""} {product.sourceLabel ? `• ${product.sourceLabel}` : ""}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    {selectedDirectoryVariants.length ? (
                      <FormField label="Variant / Package Size" fullWidth>
                        <select aria-label="Variant / Package Size" value={selectedDirectoryVariantId} onChange={(event) => chooseDirectoryVariant(event.target.value)}>
                          {selectedDirectoryVariants.map((variant) => (
                            <option key={variant.id} value={variant.id}>{variant.name}</option>
                          ))}
                        </select>
                      </FormField>
                    ) : null}

                    <div className="searchBox compactSearch inventorySearchBox">
                      <Search size={17} />
                      <input value={existingItemSearch} onChange={(event) => setExistingItemSearch(event.target.value)} placeholder="Search product directory..." />
                    </div>

                    {!directoryProducts.length && !loadingDirectoryProducts ? (
                      <EmptyState icon={PackageCheck} title="No directory products" message="Choose New Product to add an inventory-only item, or add products in Products & Pricing." />
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {(editingItemId || addMode === "new" || itemForm.productId) ? (
              <form className="inventoryModalForm" onSubmit={saveItem}>
                <FormField label="Item Name *" fullWidth>
                  <input aria-label="Item Name *" value={itemForm.name} onChange={(event) => updateItemField("name", event.target.value)} placeholder="e.g., Broccoli microgreens" />
                </FormField>

                <FormField label="Category">
                  <select aria-label="Category" value={itemForm.category} onChange={(event) => updateItemField("category", event.target.value)}>
                    {inventoryCategories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </FormField>

                <FormField label="Source">
                  <select aria-label="Source" value={itemForm.sourceModule} onChange={(event) => updateItemField("sourceModule", event.target.value)}>
                    {sourceModules.map((source) => <option key={source}>{source}</option>)}
                  </select>
                </FormField>

                <FormField label="Quantity On Hand">
                  <input aria-label="Quantity On Hand" type="number" step="any" inputMode="decimal" min="0" value={itemForm.quantityOnHand} onChange={(event) => updateItemField("quantityOnHand", event.target.value)} placeholder="e.g., 24" />
                </FormField>

                <FormField label="Unit">
                  <input aria-label="Unit" value={itemForm.unit} onChange={(event) => updateItemField("unit", event.target.value)} placeholder="each, oz, lb" />
                </FormField>

                <FormField label="Par Level">
                  <input aria-label="Par Level" type="number" step="any" inputMode="decimal" min="0" value={itemForm.parLevel} onChange={(event) => updateItemField("parLevel", event.target.value)} placeholder="Target qty" />
                </FormField>

                <FormField label="Reorder Point">
                  <input aria-label="Reorder Point" type="number" step="any" inputMode="decimal" min="0" value={itemForm.reorderPoint} onChange={(event) => updateItemField("reorderPoint", event.target.value)} placeholder="e.g., 5" />
                </FormField>

                <FormField label="Storage Location">
                  <select aria-label="Storage Location" value={itemForm.storageLocation || ""} onChange={(event) => updateItemField("storageLocation", event.target.value)}>
                    <option value="">Select location</option>
                    {allStorageLocationOptions.map((location) => <option value={location} key={location}>{location}</option>)}
                  </select>
                </FormField>

                <FormField label="Cost Per Unit">
                  <input aria-label="Cost Per Unit" type="number" step="0.01" value={itemForm.costPerUnit} onChange={(event) => updateItemField("costPerUnit", event.target.value)} onBlur={(event) => updateItemField("costPerUnit", cleanCurrencyInput(event.target.value))} placeholder="e.g., 0.14" />
                </FormField>

                <FormField label="Wholesale Price">
                  <input aria-label="Wholesale Price" type="number" step="0.01" value={itemForm.wholesalePrice} onChange={(event) => updateItemField("wholesalePrice", event.target.value)} onBlur={(event) => updateItemField("wholesalePrice", cleanCurrencyInput(event.target.value))} placeholder="e.g., 7.50" />
                </FormField>

                <FormField label="Retail Price">
                  <input aria-label="Retail Price" type="number" step="0.01" value={itemForm.retailPrice} onChange={(event) => updateItemField("retailPrice", event.target.value)} onBlur={(event) => updateItemField("retailPrice", cleanCurrencyInput(event.target.value))} placeholder="e.g., 12.00" />
                </FormField>

                <FormField label="Best By / Expiration">
                  <input aria-label="Best By / Expiration" type="date" value={itemForm.bestByDate} onChange={(event) => updateItemField("bestByDate", event.target.value)} />
                </FormField>

                <FormField label="Status">
                  <select aria-label="Status" value={isArchived(itemForm) ? "Archived" : "In Stock"} onChange={(event) => updateItemField("status", event.target.value)}>
                    <option value="In Stock">Active</option>
                    <option value="Archived">Archived</option>
                  </select>
                </FormField>

                <FormField label="Notes" fullWidth>
                  <textarea aria-label="Notes" value={itemForm.notes} onChange={(event) => updateItemField("notes", event.target.value)} placeholder="Storage instructions, vendor notes, batch notes, reorder notes..." />
                </FormField>

                {selectedItem ? (
                  <div className="inventoryDetailGrid fullSpan">
                    <InventoryDetail label="Computed Status" value={getItemComputedStatus({ ...selectedItem, ...itemForm })} />
                    <InventoryDetail label="Inventory Value" value={formatCurrency(parseInventoryNumber(itemForm.quantityOnHand) * parseInventoryNumber(itemForm.costPerUnit))} />
                    <InventoryDetail label="Wholesale Value" value={formatCurrency(parseInventoryNumber(itemForm.quantityOnHand) * parseInventoryNumber(itemForm.wholesalePrice))} />
                    <InventoryDetail label="Retail Value" value={formatCurrency(parseInventoryNumber(itemForm.quantityOnHand) * parseInventoryNumber(itemForm.retailPrice))} />
                    <InventoryDetail label="Days Until Best By" value={daysUntil(itemForm.bestByDate) === null ? "" : daysUntil(itemForm.bestByDate)} />
                  </div>
                ) : null}

                <div className="inventoryModalActions fullSpan">
                  {editingItemId ? (
                    <button className="dangerButton" type="button" onClick={() => requestDeleteItem({ ...itemForm, id: editingItemId })}>
                      <Trash2 size={15} />
                      Delete
                    </button>
                  ) : null}
                  <button className="secondaryButton compactButton" type="button" onClick={closeEditor}>Cancel</button>
                  <button className={`primaryButton compactPrimary ${hasUnsavedChanges ? "dirtySaveButton" : ""}`} type="submit" disabled={saving}>
                    <Save size={15} />
                    {saving ? "Saving..." : editingItemId ? "Save Changes" : "Save Item"}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Inventory Item?"
        message={deleteTarget?.message || "This action cannot be undone."}
        confirmLabel="Delete"
        confirmVariant="danger"
        cancelLabel="Cancel"
        onConfirm={confirmDeleteItem}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast
        open={Boolean(toast) || loading}
        variant={loading ? "info" : toast?.variant}
        title={loading ? "Loading inventory" : toast?.title}
        message={loading ? "Loading inventory items..." : toast?.message}
        onClose={() => setToast(null)}
      />

      <ModuleWalkthrough
        result={toast?.message}
        isOpen={showGuide}
        moduleKey="inventory"
        title="How to Use Inventory"
        onClose={() => setShowGuide(false)}
      >
        <InventoryGuideContent />
      </ModuleWalkthrough>
    </div>
  );
}
