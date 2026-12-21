import Toast from "../components/Toast";
import { useId, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  ChevronRight,
  Barcode,
  ShoppingCart,
  Package,
  Printer,
  Plus,
  Truck,
  CircleHelp,
  DollarSign,
  ScanLine,
} from "lucide-react";
import { useAuth } from "../AuthContext.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import StatCard from "../components/StatCard.jsx";
import SupplyTags from "./SupplyTags.jsx";
import {
  getReorderItems,
  getReorderRequests,
  saveReorderItem,
  queueSupply,
  updateRequests,
} from "../services/dailyOperationsReorderService.js";
import { getInventoryItems } from "../services/inventoryService.js";
import {
  blankSupply,
  code,
  findSupply,
  safeLink,
  amount,
  requestFor,
} from "../lib/supplies.js";
import "./supplyManager.css";

const views = [
  "Scan & Reorder",
  "Reorder List",
  "Supply Library",
  "Print Tags",
];
const icons = [ScanLine, ShoppingCart, Package, Printer];
const samples = [
  [
    "Wide mouth jars",
    "Packaging",
    "Packing room",
    "Glassworks",
    18.5,
    2,
    "case",
    24,
  ],
  [
    "Kraft bags",
    "Market supplies",
    "Market cart",
    "Paper Mill",
    9,
    1,
    "pack",
    50,
  ],
  [
    "Label rolls",
    "Labels & printing",
    "Office",
    "Paper Mill",
    14,
    3,
    "roll",
    1,
  ],
].map(
  (
    [name, category, location, vendor, cost, quantity, unit, packageSize],
    n,
  ) => ({
    ...blankSupply,
    id: String(n),
    name,
    category,
    location,
    vendor,
    cost,
    quantity,
    unit,
    packageSize,
    barcode: "SUP-10" + n,
    tagFormat: n ? "qr" : "code128",
  }),
);
const money = (v) =>
  Number(v).toLocaleString("en-US", { style: "currency", currency: "USD" });
const sum = (rows) => rows.reduce((a, r) => a + amount(r), 0);
const date = (r) => {
  const d =
    r?.toDate?.() || (r?.seconds ? new Date(r.seconds * 1000) : new Date(r));
  return r && !isNaN(d) ? d.toLocaleDateString() : "";
};
const statusNames = {
  needed: "Needs ordering",
  ordered: "Ordered",
  received: "Received",
};
const Button = ({ primary, children, ...props }) => (
  <button
    type="button"
    className={primary ? "primaryButton" : "secondaryButton"}
    {...props}
  >
    {children}
  </button>
);

function Camera({ scan, close }) {
  const video = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream,
      stop = false,
      timer;
    async function start() {
      try {
        const detector = new BarcodeDetector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (stop) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const [hit] = await detector.detect(video.current);
          if (stop) return;
          if (hit) {
            close();
            scan(hit.rawValue);
            return;
          }
          await new Promise((resolve) => {
            timer = setTimeout(resolve, 200);
          });
        }
      } catch {
        if (!stop)
          setError(
            "Camera scanning is unavailable. Use a keyboard scanner or enter the code manually.",
          );
      }
    }
    start();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <div>
      <video muted playsInline ref={video} hidden={!!error} />
      {error}
      <Button onClick={close}>Close camera</Button>
    </div>
  );
}

function ProductLink({ item }) {
  const url = safeLink(item.purchaseUrl);
  return url ? (
    <a
      className="supplyProductLink"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open product link for ${item.name} in a new tab`}
    >
      Product link <ExternalLink size={14} />
    </a>
  ) : null;
}

function SupplyDetails({ item, stock, close, onEdit }) {
  const ref = useRef(null);
  const title = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const linked = stock.find((s) => s.id === item.inventoryId);
  const priced = item.cost != null && item.cost !== "";
  const fields = [
    ["Supplier", item.vendor],
    ["Product number", item.sku],
    ["Category", item.category],
    ["Location", item.location],
    ["Default reorder", (item.quantity || 1) + " " + (item.unit || "pack")],
    ["Units per purchase unit", item.packageSize || 1],
    ["Cost per purchase unit", priced ? money(item.cost) : "Unknown"],
    ["Reorder total", priced ? money(amount(item)) : "Unknown"],
    ["Supply tag", item.barcode],
    ["Tag format", item.tagFormat === "code128" ? "Barcode" : "QR code"],
    ["Manufacturer barcode / UPC", item.upc],
    ["Status", item.active === false ? "Archived" : "Active"],
    [
      "Linked inventory",
      linked && linked.name + " · " + (linked.quantityOnHand || 0) + " on hand",
    ],
    ["Notes", item.notes],
  ];
  return (
    <dialog
      className="supplyDialog supplyDetails"
      ref={ref}
      aria-labelledby={title}
      onCancel={close}
    >
      <div className="supplyHeading">
        <h2 id={title}>{item.name}</h2>
        <Button onClick={close}>Close</Button>
      </div>
      <ProductLink item={item} />
      <dl className="supplyFields">
        {fields
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <div className="supplyActions">
        <Button onClick={onEdit}>Edit supply</Button>
      </div>
    </dialog>
  );
}

function Editor({ draft, items, stock, close, save, busy }) {
  const ref = useRef(null);
  const [form, set] = useState({ ...blankSupply, ...draft.item });
  const [error, warn] = useState("");
  const purchase = draft.kind === "purchase",
    once = draft.kind === "once";
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const field = (key, title, type = "text", required = false) => (
    <label>
      {title}
      <input
        type={type}
        value={form[key] ?? ""}
        required={required}
        min={key === "cost" ? 0 : 1}
        step={key === "cost" ? "0.01" : "1"}
        onChange={(e) => set({ ...form, [key]: e.target.value })}
      />
    </label>
  );
  function submit(e) {
    e.preventDefault();
    const item = {
      ...form,
      name: form.name.trim(),
      upc: code(form.upc),
      vendor: form.vendor.trim(),
      quantity: Number(form.quantity),
      cost: form.cost === "" ? "" : Number(form.cost),
    };
    if (!purchase && !item.name) return warn("Enter a supply name.");
    if (!purchase && item.purchaseUrl && !safeLink(item.purchaseUrl))
      return warn("Use an https or http product link.");
    if (
      !purchase &&
      item.upc &&
      items.some(
        (i) =>
          i.id !== item.id && [code(i.upc), code(i.barcode)].includes(item.upc),
      )
    )
      return warn("That code belongs to another supply.");
    save(item).catch((e) => warn(e.message));
  }
  return (
    <dialog
      className="supplyDialog"
      ref={ref}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <form onSubmit={submit}>
        <h2>
          {purchase
            ? "Edit purchase"
            : once
              ? "One-time purchase"
              : form.id
                ? "Edit supply"
                : "New supply"}
        </h2>
        <div className="supplyFields">
          {!purchase && (
            <>
              {field("name", "Supply name", "text", true)}
              {field("category", "Category")}
              {field("vendor", "Supplier")}
              {field("purchaseUrl", "Product link", "url")}
              {field("sku", "Product number")}
              {field("unit", "Purchase unit (pack, case, roll)", "text", true)}
            </>
          )}
          {field(
            "quantity",
            purchase || once ? "Quantity" : "Default reorder quantity",
            "number",
            true,
          )}
          {field("cost", "Cost per purchase unit ($)", "number")}
          {!purchase && !once && (
            <>
              {field("packageSize", "Items per purchase unit", "number", true)}
              {field("location", "Storage location")}
              {field("upc", "Manufacturer barcode / UPC")}
              <label>
                Tag format
                <select
                  value={form.tagFormat}
                  onChange={(e) => set({ ...form, tagFormat: e.target.value })}
                >
                  <option value="qr">QR code</option>
                  <option value="code128">Barcode (Code 128)</option>
                </select>
              </label>
              {!!stock.length && (
                <label>
                  Link inventory item
                  <select
                    value={form.inventoryId}
                    onChange={(e) =>
                      set({ ...form, inventoryId: e.target.value })
                    }
                  >
                    <option value="">No inventory link</option>
                    {stock.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.unit})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          {!purchase && field("notes", "Notes")}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="supplyActions">
          <Button disabled={busy} onClick={close}>
            Cancel
          </Button>
          <button disabled={busy} className="primaryButton">
            {once ? "Add to list" : purchase ? "Save changes" : "Save supply"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

async function exportRows(rows) {
  const { default: excel } = await import("write-excel-file/browser");
  const data = [
    [
      "Supplier",
      "Supply",
      "SKU",
      "Quantity",
      "Unit",
      "Unit cost",
      "Total",
      "Status",
      "Requested",
      "Ordered",
      "Received",
    ],
    ...rows.map((r) => [
      r.vendor,
      r.itemName,
      r.sku,
      r.quantity || 1,
      r.unit || "pack",
      r.cost,
      r.cost == null || r.cost === "" ? "" : amount(r),
      statusNames[r.status],
      date(r.requestedAt),
      date(r.orderedAt),
      date(r.receivedAt),
    ]),
  ];
  await excel([
    {
      sheet: "Purchases",
      data: data.map((row) => row.map((value) => ({ value: value ?? "" }))),
    },
  ]).toFile("supply-purchases.xlsx");
}

function SupplierCard({ name, group, action, children }) {
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  const priced = group.filter((r) => r.cost != null && r.cost !== "");
  const price =
    priced.length === 0
      ? "Prices pending"
      : money(sum(priced)) +
        (priced.length < group.length ? " known subtotal" : "");
  return (
    <section className="supplierCard" aria-label={name}>
      <div className="supplyHeading supplier">
        <button
          type="button"
          className="supplierToggle"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <ChevronDown aria-hidden="true" size={19} />
          <span>
            <span className="supplierCaption">Supplier</span>
            <strong>{name}</strong>
          </span>
          <small>
            {group.length} {group.length === 1 ? "item" : "items"} · {price}
          </small>
        </button>
        <strong className="supplierPrint">
          {name} · {price}
        </strong>
        {action}
      </div>
      <div id={id} className="supplierItems" hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}

export default function SupplyManager({ preview = false }) {
  const { user, canAccessModule } = useAuth();
  const uid = preview ? null : user?.uid;
  const inventory = !!uid && canAccessModule("inventory");
  const [view, setView] = useState(views[0]);
  const [guide, setGuide] = useState(false);
  const [items, setItems] = useState(preview ? samples : []);
  const [rows, setRows] = useState(
    preview ? [{ ...requestFor(samples[1], "manual"), id: "sample" }] : [],
  );
  const [stock, setStock] = useState([]);
  const [query, search] = useState("");
  const [scanValue, enter] = useState("");
  const [status, filter] = useState("needed");
  const [draft, edit] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [notice, tell] = useState("");
  useEffect(() => {
    if (notice) setFeedback(notice);
  }, [notice]);
  const [error, warn] = useState("");
  const [undo, setUndo] = useState("");
  const [sound, enableSound] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, wait] = useState(false);
  const input = useRef(null);
  const lock = useRef(false);
  const audio = useRef(null);
  const [loaded, ready] = useState(preview);
  const library = items.filter((i) => i.active !== false);
  const needed = rows.filter((r) => r.status === "needed");
  const visible = rows.filter((r) => r.status === status);
  const groups = [
    ...new Set(visible.map((r) => r.vendor || "No supplier")),
  ].sort();
  const matches = (view === views[2] ? items : library).filter((i) =>
    [i.name, i.vendor, i.category, i.location, i.sku, i.upc, i.barcode]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  async function reload() {
    if (!uid) return;
    const [a, b, c] = await Promise.all([
      getReorderItems(uid),
      getReorderRequests(uid),
      inventory ? getInventoryItems(uid) : [],
    ]);
    setItems(a);
    setRows(b);
    setStock(c.filter((i) => i.status !== "Archived"));
    ready(true);
  }
  useEffect(() => {
    reload().catch(() =>
      warn("Could not load supplies. Refresh to try again."),
    );
    return () => {
      audio.current?.close();
    };
  }, [uid, inventory]);
  useEffect(() => {
    setCamera(false);
    search("");
    if (!preview && view === views[0])
      input.current?.focus({ preventScroll: true });
  }, [view]);
  async function run(job, editor = false) {
    if (lock.current || !loaded) return;
    const restoreScan =
      input.current && document.activeElement === input.current;
    lock.current = true;
    wait(true);
    warn("");
    setFeedback("");
    tell("");
    setUndo("");
    try {
      await job();
      edit(null);
      if (uid)
        try {
          await reload();
        } catch {
          ready(false);
          warn("Saved, but refresh failed. Reload before making more changes.");
        }
    } catch (e) {
      if (editor) throw e;
      warn(e.message);
    } finally {
      lock.current = false;
      wait(false);
      if (restoreScan)
        requestAnimationFrame(() =>
          input.current?.focus({ preventScroll: true }),
        );
    }
  }
  function alertTone() {
    if (!sound || !audio.current) return;
    const osc = audio.current.createOscillator(),
      gain = audio.current.createGain();
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(audio.current.destination);
    osc.start();
    osc.stop(audio.current.currentTime + 0.12);
  }
  async function add(i, method) {
    const prior =
      i.id && rows.find((r) => r.itemId === i.id && r.status !== "received");
    const result = preview
      ? { duplicate: prior?.id, id: crypto.randomUUID() }
      : await queueSupply(uid, i, method, prior);
    if (result.duplicate) {
      setDuplicate(result.duplicate);
      return;
    }
    if (preview)
      setRows((old) => [
        { ...requestFor(i, method), id: result.id, requestedAt: new Date() },
        ...old,
      ]);
    filter("needed");
    setUndo(result.id);
    tell("Added to reorder list");
    alertTone();
  }
  function scan(value) {
    if (lock.current || duplicate) return;
    enter("");
    run(() => add(findSupply(library, value), "barcode"));
  }
  function change(list, action, changes = {}, editor = false) {
    return run(async () => {
      if (!preview) await updateRequests(uid, list, action, changes);
      else
        setRows((old) =>
          old.flatMap((r) =>
            !list.includes(r)
              ? [r]
              : action === "remove"
                ? []
                : [
                    action === "edit"
                      ? { ...r, quantity: changes.quantity, cost: changes.cost }
                      : { ...r, status: action, [action + "At"]: new Date() },
                  ],
          ),
        );
      setDuplicate(null);
      tell(
        action === "ordered"
          ? "Marked ordered"
          : action === "received"
            ? "Received"
            : action === "remove"
              ? "Removed from list"
              : "List updated",
      );
    }, editor);
  }
  function save(i) {
    if (draft?.kind === "purchase")
      return change([draft.item], "edit", i, true);
    if (draft?.kind === "once") return run(() => add(i, "manual"), true);
    return run(async () => {
      if (preview)
        setItems((old) =>
          i.id
            ? old.map((a) => (a.id === i.id ? i : a))
            : [
                ...old,
                {
                  ...i,
                  id: crypto.randomUUID(),
                  barcode: "SUP-" + crypto.randomUUID().slice(0, 8),
                },
              ],
        );
      else await saveReorderItem(uid, i);
      search("");
      tell("Supply saved");
    }, true);
  }
  function receive(list) {
    const linked = inventory ? list.filter((r) => r.inventoryId) : [];
    const stock =
      !!linked.length &&
      window.confirm(
        "Add these quantities to linked inventory? Cancel to receive without updating stock.\n" +
          linked
            .map(
              (r) => r.itemName + " · " + r.quantity * r.packageSize + " units",
            )
            .join("\n"),
      );
    const updateCost =
      stock &&
      window.confirm(
        "Also update cost per inventory unit from the purchase price?",
      );
    change(list, "received", { stock, updateCost });
  }
  const pending = rows.find((r) => r.id === duplicate),
    last = rows.find((r) => r.id === undo);
  const openForm = (item = {}, kind = "library") => edit({ item, kind });
  const quickSearch = (
    <input
      type="search"
      aria-label="Search supplies"
      placeholder="Search supplies, locations or suppliers"
      value={query}
      onChange={(e) => search(e.target.value)}
    />
  );
  const list = matches.map((i) => {
    const link = stock.find((s) => s.id === i.inventoryId);
    return (
      <div
        key={i.id}
        className={
          view === views[2] ? "supplyRow supplyLibraryItem" : "supplyRow"
        }
      >
        <div>
          {view === views[2] ? (
            <button
              type="button"
              className="supplyInspect"
              aria-haspopup="dialog"
              onClick={() => openForm(i, "details")}
            >
              {i.name}
              <ChevronRight size={16} />
            </button>
          ) : (
            <strong>{i.name}</strong>
          )}
          <small>
            {[i.vendor, i.location, i.category].filter(Boolean).join(" · ")}
          </small>
          <small>
            {i.barcode} · {i.quantity || 1} {i.unit || "pack"}{" "}
            {i.cost !== "" && i.cost != null && " · " + money(amount(i))}
          </small>
          {link && (
            <small>
              {link.name} · {link.quantityOnHand || 0} on hand{" "}
              {Number(link.quantityOnHand) <= Number(link.reorderPoint || 0) &&
                " · Low stock"}
            </small>
          )}
        </div>
        <div className="supplyActions">
          {view === views[2] && (
            <>
              <ProductLink item={i} />
              <Button onClick={() => openForm(i)}>Edit</Button>
              <Button
                disabled={busy}
                onClick={() =>
                  save({ ...blankSupply, ...i, active: i.active === false })
                }
              >
                {i.active === false ? "Restore" : "Archive"}
              </Button>
            </>
          )}
          {i.active === false ? (
            <small>Archived</small>
          ) : (
            <Button
              disabled={busy || !!pending}
              onClick={() => run(() => add(i, "manual"))}
            >
              <Plus size={15} /> Add to list
            </Button>
          )}
        </div>
      </div>
    );
  });
  return (
    <div className="modulePage supplyManager">
      <ModuleHero
        title="Supply Manager"
        eyebrow="Purchasing"
        icon={ShoppingCart}
        accent="inventory"
        description="Scan shelf tags, group purchases by supplier and track incoming supplies."
        actions={[
          {
            label: "Guide",
            icon: CircleHelp,
            variant: "secondary",
            onClick: () => setGuide(true),
          },
          {
            label: "New Supply",
            icon: Plus,
            onClick: () => openForm(),
            disabled: !loaded || busy,
          },
        ]}
      />
      <ModuleShortcuts
        label="Supply Manager sections"
        items={views.map((label, i) => ({
          label,
          icon: icons[i],
          pressed: view === label,
          onClick: () => setView(label),
        }))}
      />
      <section className="hubStatGrid catalogStats">
        <StatCard
          label="Saved supplies"
          icon={Package}
          value={library.length}
          accent="inventory"
        />
        <StatCard
          label="Needs ordering"
          icon={ShoppingCart}
          value={needed.length}
          accent="market"
        />
        <StatCard
          label="Estimated cost"
          icon={DollarSign}
          value={money(sum(needed))}
          sub={needed.some((i) => !i.cost) ? "Known prices only" : "To order"}
          accent="pricing"
        />
        <StatCard
          label="Suppliers"
          icon={Truck}
          value={new Set(library.map((i) => i.vendor).filter(Boolean)).size}
          accent="customers"
        />
      </section>
      {error && <p role="alert">{error}</p>}
      <div role="status" className="supplyNotifications">
        <Toast
          open={!!notice && !busy}
          title={notice}
          onClose={() => tell("")}
          message={
            last ? (
              <>
                <span>
                  {last.itemName} · {last.quantity} {last.unit}
                </span>
                <span className="supplyToastActions">
                  <Button onClick={() => change([last], "remove")}>Undo</Button>
                  <Button
                    onClick={() => {
                      tell("");
                      openForm(last, "purchase");
                    }}
                  >
                    Adjust quantity
                  </Button>
                </span>
              </>
            ) : (
              ""
            )
          }
        />
      </div>
      {pending && (
        <div className="supplyActions supplyFeedback farmhubToast" role="alert">
          <strong>
            {pending.itemName} already{" "}
            {pending.status === "ordered" ? "ordered" : "on your list"} ·{" "}
            {pending.quantity || 1} {pending.unit || "pack"}
          </strong>
          {pending.status === "needed" && (
            <Button
              onClick={() =>
                change([pending], "edit", {
                  cost: pending.cost ?? "",
                  quantity:
                    (Number(pending.quantity) || 1) +
                    (Number(
                      items.find((i) => i.id === pending.itemId)?.quantity,
                    ) || 1),
                })
              }
            >
              Add{" "}
              {Number(items.find((i) => i.id === pending.itemId)?.quantity) ||
                1}{" "}
              more
            </Button>
          )}
          <Button
            onClick={() => {
              setDuplicate(null);
              input.current?.focus({ preventScroll: true });
            }}
          >
            Keep current quantity
          </Button>
        </div>
      )}
      {!loaded && !error && <p>Loading supplies…</p>}
      {view === views[0] && (
        <section className="workspacePanel supplyScan">
          <div>
            <Barcode size={32} />
            <h3>Scan a supply tag</h3>
            <p>
              {preview
                ? "Try SUP-100 to add two cases of jars. Changes reset when you leave."
                : "Scan a shelf tag or saved UPC, or type a code and press Enter."}
            </p>
          </div>
          <form
            className="supplyActions"
            onSubmit={(e) => {
              e.preventDefault();
              scan(scanValue);
            }}
          >
            <input
              ref={input}
              aria-label="Supply code"
              placeholder="Scan or enter code"
              value={scanValue}
              onChange={(e) => enter(e.target.value)}
              disabled={busy || !loaded || !!pending}
            />
            <button
              className="primaryButton"
              disabled={!scanValue.trim() || busy || !loaded || !!pending}
            >
              Add to list
            </button>
            {!preview && (
              <Button
                disabled={!!pending || busy}
                onClick={() => setCamera(true)}
              >
                Camera
              </Button>
            )}
          </form>
          {camera && <Camera close={() => setCamera(false)} scan={scan} />}
          {!preview && (
            <label className="supplyCheck">
              <input
                type="checkbox"
                checked={sound}
                onChange={(e) => {
                  if (e.target.checked && window.AudioContext)
                    audio.current ??= new AudioContext();
                  enableSound(e.target.checked);
                }}
              />
              Sound on successful scan
            </label>
          )}
        </section>
      )}
      {[views[0], views[2]].includes(view) && (
        <section className="workspacePanel supplyLibrary">
          <div className="supplyHeading">
            <h3>{view === views[0] ? "Add manually" : "Saved supplies"}</h3>
            <Button
              disabled={busy || !loaded}
              onClick={() => openForm({}, "once")}
            >
              One-time purchase
            </Button>
          </div>
          {quickSearch}
          {list.length ? (
            list
          ) : (
            <p>
              {library.length
                ? "No matching supplies."
                : "Select “New Supply” to create your first scannable tag."}
            </p>
          )}
        </section>
      )}
      {view === views[1] && (
        <section className="workspacePanel supplyOrders">
          <div className="supplyHeading">
            <h3>Purchases</h3>
            <div className="supplyActions">
              {Object.entries(statusNames).map(([s, name]) => (
                <Button
                  key={s}
                  primary={s === status}
                  onClick={() => filter(s)}
                >
                  {name} · {rows.filter((r) => r.status === s).length}
                </Button>
              ))}
            </div>
          </div>
          <div className="supplyActions">
            <strong>
              {money(sum(visible))} ·{" "}
              {status === "received" ? "Purchase history" : "Estimated total"}
            </strong>
            <Button
              disabled={!visible.length || preview}
              onClick={() =>
                exportRows(visible).catch(() =>
                  warn("Export failed. Try again."),
                )
              }
            >
              Export Excel
            </Button>
            <Button
              disabled={!visible.length || preview}
              onClick={() => window.print()}
            >
              Print list
            </Button>
          </div>
          {!visible.length && (
            <p>
              No purchases in this section. Scan a tag or add a supply manually.
            </p>
          )}
          {groups.map((v) => {
            const group = visible.filter(
              (r) => (r.vendor || "No supplier") === v,
            );
            return (
              <SupplierCard
                key={JSON.stringify([status, v])}
                name={v}
                group={group}
                action={
                  group.length > 1 &&
                  status !== "received" && (
                    <Button
                      primary
                      disabled={busy}
                      onClick={() =>
                        status === "needed"
                          ? change(group, "ordered")
                          : receive(group)
                      }
                    >
                      {status === "needed" ? "Mark all ordered" : "Receive all"}
                    </Button>
                  )
                }
              >
                {group.map((r) => (
                  <div className="supplyRow" key={r.id}>
                    <div>
                      <strong>{r.itemName}</strong>
                      <small>
                        {r.quantity || 1} {r.unit || "pack"} ·{" "}
                        {r.cost == null || r.cost === ""
                          ? "Price unknown"
                          : money(amount(r))}{" "}
                        · {date(r.receivedAt || r.orderedAt || r.requestedAt)}{" "}
                        {r.sku}
                      </small>
                      {r.notes && <small>{r.notes}</small>}
                    </div>
                    <div className="supplyActions">
                      {safeLink(r.purchaseUrl) && (
                        <a
                          className="secondaryButton"
                          href={safeLink(r.purchaseUrl)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Supplier link
                        </a>
                      )}
                      {status !== "received" && (
                        <>
                          <Button onClick={() => openForm(r, "purchase")}>
                            Edit
                          </Button>
                          {status === "needed" ? (
                            <>
                              <Button
                                onClick={() => {
                                  if (confirm("Remove this request?"))
                                    change([r], "remove");
                                }}
                              >
                                Remove
                              </Button>
                              <Button
                                primary
                                onClick={() => change([r], "ordered")}
                              >
                                Mark ordered
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button onClick={() => change([r], "needed")}>
                                Reopen
                              </Button>
                              <Button primary onClick={() => receive([r])}>
                                Receive
                              </Button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </SupplierCard>
            );
          })}
        </section>
      )}
      {view === views[3] && (
        <SupplyTags
          items={library}
          preview={preview}
          thermal={!!uid && canAccessModule("thermal-printer")}
          uid={uid}
          warn={warn}
        />
      )}
      {draft?.kind === "details" ? (
        <SupplyDetails
          item={draft.item}
          stock={stock}
          close={() => edit(null)}
          onEdit={() => openForm(draft.item)}
        />
      ) : (
        draft && (
          <Editor
            draft={draft}
            items={items}
            stock={stock}
            close={() => edit(null)}
            busy={busy}
            save={save}
          />
        )
      )}
      {!preview && (
        <ModuleWalkthrough
          moduleKey="supplyManager"
          isOpen={guide}
          onClose={() => setGuide(false)}
          result={feedback}
          reveal={setView}
        />
      )}
      {preview && guide && (
        <p>
          <Button onClick={() => setGuide(false)}>Close guide</Button> Try
          scanning SUP-100, then review the Reorder List. Printing and downloads
          are available in your own workspace.
        </p>
      )}
    </div>
  );
}
