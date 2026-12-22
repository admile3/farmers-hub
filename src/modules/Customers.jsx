import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { getOrders } from "../services/orderService.js";
import { customerHistory, followUpStatus, isWholesale } from "../lib/customerDirectory.js";
import { localDateKey } from "../lib/routines.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  CircleHelp,
  Mail,
  MessageSquare,
  ClipboardList,
  Phone,
  Plus,
  Search,
  Star,
  UserRound,
  Users,
  X
} from "lucide-react";

import { useAuth } from "../AuthContext.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import CustomersGuideContent from "../components/CustomersGuideContent.jsx";
import StatCard from "../components/StatCard.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import {
  deleteCustomer,
  getCustomers,
  saveCustomer
} from "../services/customerService.js";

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

const CUSTOMER_STATUSES = ["Lead", "Active", "Follow-up", "Inactive"];

const CONTACT_METHODS = ["Email", "Phone", "Text", "In person", "Social media", "Other"];

function blankCustomer() {
  return {
    id: "",
    name: "",
    customerType: "Retail customer",
    status: "Lead",
    email: "",
    phone: "",
    preferredContact: "Email",
    businessName: "",
    productInterests: "",
    source: "",
    lastContactDate: "",
    followUpDate: "",
    notes: ""
  };
}

function normalize(value) {
  return String(value || "").toLowerCase().trim();
}

function formatDate(value) {
  if (!value) return "Not set";

  const date = value?.toDate ? value.toDate() : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T12:00:00" : value);
  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

export default function Customers() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const [today, setToday] = useState(localDateKey);
  const [view, setView] = useState("All customers");
  const [history, setHistory] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [queryText, setQueryText] = useState("");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(blankCustomer());
  const [saving, setSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setToday(localDateKey()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, [modalOpen]);

  useEffect(() => {
    loadCustomers();
  }, [user]);

  useEffect(() => {
    if (!statusMessage) return undefined;

    const timer = window.setTimeout(() => {
      setStatusMessage("");
    }, 3200);

    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    const customerId = searchParams.get("customer");
    if (!customerId || !customers.length) return;

    const match = customers.find((customer) => customer.id === customerId);
    if (match) openCustomer(match);
  }, [searchParams, customers]);


  async function loadCustomers() {
    if (!user) return;

    setLoading(true);
    try {
      const [records, orders] = await Promise.all([
        getCustomers(user.uid),
        getOrders(user.uid).catch(() => null)
      ]);
      setLoadFailed(false);
      setHistory(orders ? customerHistory(orders) : null);
      setCustomers(Array.isArray(records) ? records : []);
    } catch (error) {
      console.error("Could not load customers:", error);
      setLoadFailed(true);
      setHistory(null);
    } finally {
      setLoading(false);
    }
  }

  function openNewCustomer() {
    setForm(blankCustomer());
    setModalOpen(true);
    if (searchParams.has("customer")) setSearchParams({}, { replace: true });
  }

  function openCustomer(customer) {
    setForm({ ...blankCustomer(), ...customer });
    setModalOpen(true);
  }

  function requestClose() {
    if (saving || (dirty && !window.confirm("Discard unsaved customer changes?"))) return;
    closeModal();
  }

  function closeModal() {
    setDirty(false);
    setFormError("");
    setForm(blankCustomer());
    setModalOpen(false);
    if (searchParams.has("customer")) setSearchParams({}, { replace: true });
  }

  function updateField(field, value) {
    setDirty(true);
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!user || saving) return;
    if (!form.name.trim()) return setFormError("Enter a customer name.");
    setFormError("");
    setSaving(true);
    try {
      await saveCustomer(user.uid, { ...form, name: form.name.trim() });
      await loadCustomers();
      closeModal();
      setStatusMessage("Customer saved.");
    } catch (error) {
      console.error("Could not save customer:", error);
      setFormError("Could not save customer. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer) {
    if (!user || !customer?.id) return;

    const confirmed = window.confirm(`Delete ${customer.name || "this customer"}?`);
    if (!confirmed) return;
    setSaving(true);

    try {
      await deleteCustomer(user.uid, customer.id);
      await loadCustomers();
      closeModal();
      setStatusMessage("Customer deleted.");
    } catch (error) {
      console.error("Could not delete customer:", error);
      setFormError("Could not delete customer.");
    } finally {
      setSaving(false);
    }
  }

  const filteredCustomers = useMemo(() => {
    const search = normalize(queryText);

    return customers.filter((customer) => {
      if (view === "Follow-ups" && !followUpStatus(customer.followUpDate, today)) return false;
      if (view === "Wholesale" && !isWholesale(customer)) return false;
      if (view === "Open orders" && !history?.get(customer.id)?.open) return false;
      const matchesSearch = search
        ? [
            customer.name,
            customer.businessName,
            customer.email,
            customer.phone,
            customer.productInterests,
            customer.notes,
            customer.source
          ]
            .map(normalize)
            .some((value) => value.includes(search))
        : true;

      const matchesType =
        typeFilter === "All types" || customer.customerType === typeFilter;

      const matchesStatus =
        statusFilter === "All statuses" || customer.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    }).sort((a, b) => view === "Follow-ups" ? a.followUpDate.localeCompare(b.followUpDate) : 0);
  }, [customers, queryText, typeFilter, statusFilter, view, history, today]);

  const stats = useMemo(() => {
    const activeCount = customers.filter((customer) => customer.status === "Active").length;
    const followUps = customers.filter(customer => followUpStatus(customer.followUpDate, today)).length;
    return { activeCount, followUps, wholesaleCount: customers.filter(isWholesale).length };
  }, [customers, today]);

  const linked = history?.get(form.id);
  const startOrder = customerId => navigate("/orders?action=new", { state: { customerId } });

  return (
    <div className="customersModule modulePage">
      <ModuleWalkthrough
        result={statusMessage}
        isOpen={showGuide}
        moduleKey="customers"
        title="How to Use Customers"
        onClose={() => setShowGuide(false)}
      >
        <CustomersGuideContent />
      </ModuleWalkthrough>

      {statusMessage ? (
        <div className="floatingStatus" role="status">
          <span>{statusMessage}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setStatusMessage("")}>
            <X size={16} />
          </button>
        </div>
      ) : null}

      <ModuleHero
        eyebrow="Relationships"
        accent="customers"
        icon={Users}
        title="Customers"
        description="Manage contacts, review orders and track follow-ups."
        actions={[
          { label: "Guide", icon: CircleHelp, variant: "secondary", onClick: () => setShowGuide(true) },
          { label: "Add Customer", icon: Plus, onClick: openNewCustomer }
        ]}
      />
      <ModuleShortcuts label="Customer filters" items={[
        ["All customers", Users], ["Follow-ups", CalendarClock],
        ["Open orders", ClipboardList], ["Wholesale", UserRound]
      ].map(([label, icon]) => ({
        label, icon, pressed: view === label,
        onClick: () => {
          setView(label);
          setTypeFilter("All types");
          setStatusFilter("All statuses");
          setQueryText("");
        }
      }))} />

      <section className="hubStatGrid catalogStats" aria-label="Customer totals">
        <StatCard
          icon={Users}
          label="Customers"
          value={loading || loadFailed ? "—" : customers.length}
          sub="saved contacts"
          accent="customers"
        />
        <StatCard
          icon={Star}
          label="Active"
          value={loading || loadFailed ? "—" : stats.activeCount}
          sub="active relationships"
          accent="market"
        />
        <StatCard
          icon={CalendarClock}
          label="Follow-ups"
          value={loading || loadFailed ? "—" : stats.followUps}
          sub="overdue or within 14 days"
          accent="sourdough"
        />
        <StatCard
          icon={UserRound}
          label="Wholesale"
          value={loading || loadFailed ? "—" : stats.wholesaleCount}
          sub="buyer accounts"
          accent="pricing"
        />
      </section>

      <section className="workspacePanel contactDirectory">
        <div className="contactHeading">
          <div>
            <p className="eyebrow">Directory</p>
            <h3>Saved Customers</h3>
            {!loading && !loadFailed && <small>{filteredCustomers.length} of {customers.length} shown</small>}
          </div>
          <button className="secondaryButton compactButton" type="button" disabled={loading} onClick={loadCustomers}>Refresh</button>
        </div>
        <div className="contactFilters">
        <div className="searchBox compactSearch customersSearchBox">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search customers" placeholder="Search contacts or notes"
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
          />
        </div>

        <label>
          Type
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option>All types</option>
            {CUSTOMER_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>

        <label>
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option>All statuses</option>
            {CUSTOMER_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        </div>

        {loadFailed ? <p role="alert">Customers couldn’t load. Select Refresh to retry.</p> :
          !loading && !history && <p role="alert">Order history unavailable. Select Refresh to retry.</p>}
        {filteredCustomers.map(customer => {
          const entry = history?.get(customer.id);
          const followUp = followUpStatus(customer.followUpDate, today);
          return (
            <article className="contactRow" key={customer.id}>
              <button className="contactName" type="button" onClick={() => openCustomer(customer)}>
                <strong>{customer.name || "Unnamed customer"}</strong>
                {customer.businessName && <span>{customer.businessName}</span>}
                <small>{customer.customerType || "Other"} · {customer.status || "Lead"}</small>
              </button>
              <div>
                <strong>{customer.email || customer.phone || "No contact info"}</strong>
                {customer.email && customer.phone && <small>{customer.phone}</small>}
                {customer.productInterests && <small>{customer.productInterests}</small>}
              </div>
              <div data-follow={followUp}>
                <small>Follow-up</small>
                <strong>{followUp === "Overdue" ? "Overdue · " : ""}{followUp === "Today" ? "Today" : formatDate(customer.followUpDate)}</strong>
              </div>
              <button type="button" className="contactHistory" onClick={() => openCustomer(customer)}
                aria-label={`View ${customer.name} order history`}>
                <strong>{history ? `${entry?.orders.length || 0} ${entry?.orders.length === 1 ? "order" : "orders"}` : "—"}</strong>
                <small>{history ? `${entry?.open || 0} open` : "Unavailable"}</small>
              </button>
              <button className="secondaryButton" type="button" onClick={() => startOrder(customer.id)}>
                <Plus size={15} />New Order
              </button>
            </article>
          );
        })}
        {!filteredCustomers.length && !loadFailed && (loading || history || view !== "Open orders") &&
          <p className="customerEmptyState">{loading ? "Loading customers…" : customers.length ? "No matching customers. Choose All customers to clear filters." : "Choose Add Customer to save your first contact."}</p>}
      </section>

      {modalOpen ? (
        <dialog ref={dialog} className="customersModal" aria-labelledby="contactTitle"
          onCancel={event => { event.preventDefault(); requestClose(); }}>
            <div className="customersModalHeader">
              <div>
                <p className="eyebrow">Customer record</p>
                <h3 id="contactTitle">{form.id ? form.name || "Edit Customer" : "Add Customer"}</h3>
              </div>

              <button type="button" onClick={requestClose} aria-label="Close customer modal">
                <X size={19} />
              </button>
            </div>

            {form.id && <section className="contactOrders">
              <div className="contactHeading">
                <strong>Order history ({history ? linked?.orders.length || 0 : "—"})</strong>
                <button className="secondaryButton" type="button" disabled={saving || dirty} onClick={() => startOrder(form.id)}>
                  <Plus size={15} /> New Order
                </button>
              </div>
              {dirty && <small>Save changes before starting an order.</small>}
              {!history ? <p>Order history unavailable.</p> : !linked ? <small>No linked orders yet.</small> :
                <div className="orderTimeline" tabIndex={0} aria-label="Orders, newest first">
                  {linked.orders.map(order => (
                    <div key={order.id}>
                      <div>
                        <strong>{order.orderNumber || "Order"} · {order.status || "Draft"}</strong>
                        <small>{formatDate(order.orderDate)}{order.dueDate && ` · Due ${formatDate(order.dueDate)}`}</small>
                        <span>{order.lineItems?.map(item => `${item.quantity} × ${item.productName}`).join(", ")}</span>
                      </div>
                      <strong>{order.totals?.total != null ? Number(order.totals.total).toLocaleString("en-US", { style: "currency", currency: "USD" }) : "—"}</strong>
                    </div>
                  ))}
                </div>}
            </section>}
            <form className="customersModalForm" onSubmit={handleSave}>
              <label>
                Customer name
                <input
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="Contact name"
                  required
                />
              </label>

              <label>
                Business / account name
                <input
                  value={form.businessName}
                  onChange={(event) => updateField("businessName", event.target.value)}
                  placeholder="Optional"
                />
              </label>

              <label>
                Customer type
                <select
                  value={form.customerType}
                  onChange={(event) => updateField("customerType", event.target.value)}
                >
                  {CUSTOMER_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label>
                Status
                <select
                  value={form.status}
                  onChange={(event) => updateField("status", event.target.value)}
                >
                  {CUSTOMER_STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>

              <label>
                Email
                <div className="customerInputWithIcon">
                  <Mail size={16} />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => updateField("email", event.target.value)}
                    placeholder="name@example.com"
                  />
                </div>
              </label>

              <label>
                Phone
                <div className="customerInputWithIcon">
                  <Phone size={16} />
                  <input
                    type="tel" value={form.phone}
                    onChange={(event) => updateField("phone", event.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </label>

              <label>
                Preferred contact
                <select
                  value={form.preferredContact}
                  onChange={(event) => updateField("preferredContact", event.target.value)}
                >
                  {CONTACT_METHODS.map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </select>
              </label>

              <label>
                Source
                <input
                  value={form.source}
                  onChange={(event) => updateField("source", event.target.value)}
                  placeholder="Market or referral"
                />
              </label>

              <label>
                Last contact date
                <input
                  type="date"
                  value={form.lastContactDate}
                  onChange={(event) => updateField("lastContactDate", event.target.value)}
                />
              </label>

              <label>
                Follow-up date
                <input
                  type="date"
                  value={form.followUpDate}
                  onChange={(event) => updateField("followUpDate", event.target.value)}
                />
              </label>

              <label className="fullSpan">
                Product interests
                <input
                  value={form.productInterests}
                  onChange={(event) => updateField("productInterests", event.target.value)}
                  placeholder="Bread, produce, flowers"
                />
              </label>

              <label className="fullSpan">
                Notes
                <div className="customerNotesWrap">
                  <MessageSquare size={16} />
                  <textarea
                    value={form.notes}
                    onChange={(event) => updateField("notes", event.target.value)}
                    placeholder="Preferences, past conversations, order notes, allergies, booth interactions, wholesale terms, or follow-up context."
                  />
                </div>
              </label>

              {formError && <p className="fullSpan" role="alert">{formError}</p>}
              <div className="customersModalActions fullSpan">
                {form.id ? (
                  <button
                    className="secondaryButton dangerButton compactButton"
                    type="button"
                    disabled={saving}
                    onClick={() => handleDelete(form)}
                  >
                    Delete
                  </button>
                ) : null}

                <button className="secondaryButton compactButton" type="button" onClick={requestClose}>
                  Cancel
                </button>

                <button className="primaryButton compactPrimary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Customer"}
                </button>
              </div>
            </form>
        </dialog>
      ) : null}
    </div>
  );
}
