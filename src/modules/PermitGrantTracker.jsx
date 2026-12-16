import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { getDueStatus, getRelevantDate, reminderAmount } from "../lib/permitDeadlines.js";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CircleHelp,
  Edit3,
  ExternalLink,
  FileText,
  RotateCcw,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { useAuth } from "../AuthContext.jsx";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import ModuleGuideModal from "../components/ModuleGuideModal.jsx";
import PermitGrantGuideContent from "../components/PermitGrantGuideContent.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import StatCard from "../components/StatCard.jsx";
import {
  deletePermitGrantItem,
  getPermitGrantItems,
  savePermitGrantItem
} from "../services/permitGrantService.js";

const itemTypes = [
  "Permit",
  "Grant",
  "License",
  "Certification",
  "Registration",
  "Insurance",
  "Tax Filing",
  "Market Application",
  "Other"
];

const statusOptions = [
  "Not Started",
  "In Progress",
  "Submitted",
  "Approved",
  "Denied",
  "Renewal Needed",
  "Complete"
];

const priorityOptions = ["Low", "Normal", "High", "Urgent"];

const blankRecord = {
  id: "",
  name: "",
  type: "Permit",
  agency: "",
  status: "Not Started",
  priority: "Normal",
  issueDate: "",
  dueDate: "",
  submittedDate: "",
  approvedDate: "",
  renewalDate: "",
  reminderAmount: 30,
  reminderUnit: "days",
  fee: "",
  link: "",
  documentName: "",
  documentUrl: "",
  notes: ""
};

const starterItems = [
  {
    id: "sample-home-processor",
    name: "SAMPLE - Home-Based Processor",
    type: "Permit",
    agency: "Kentucky Food and Safety Branch",
    status: "Approved",
    priority: "High",
    issueDate: "2025-07-16",
    dueDate: "2026-03-31",
    submittedDate: "",
    approvedDate: "2025-07-16",
    renewalDate: "2026-03-31",
    reminderAmount: 30,
    reminderUnit: "days",
    fee: 50,
    link: "",
    documentName: "Sample Homebased Processor Permit.pdf",
    documentUrl: "",
    notes: "Example record. Replace with your own permit or renewal."
  },
  {
    id: "sample-insurance",
    name: "SAMPLE - General Liability Insurance",
    type: "Insurance",
    agency: "FarmGuard Insurance",
    status: "Renewal Needed",
    priority: "Urgent",
    issueDate: "2025-04-01",
    dueDate: "2026-04-01",
    submittedDate: "",
    approvedDate: "",
    renewalDate: "2026-04-01",
    reminderAmount: 30,
    reminderUnit: "days",
    fee: 0,
    link: "",
    documentName: "",
    documentUrl: "",
    notes: "Example insurance renewal. Edit or delete anytime."
  },
  {
    id: "sample-grant",
    name: "SAMPLE - Local Food Innovation Grant",
    type: "Grant",
    agency: "County Economic Development",
    status: "Submitted",
    priority: "Normal",
    issueDate: "",
    dueDate: "2026-05-30",
    submittedDate: "2026-05-01",
    approvedDate: "",
    renewalDate: "",
    reminderAmount: 15,
    reminderUnit: "days",
    fee: 0,
    link: "",
    documentName: "",
    documentUrl: "",
    notes: "Example grant application. Edit or delete anytime."
  }
];

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createSampleItems() {
  return starterItems.map((item) =>
    normalizeRecord({
      ...item,
      id: `${item.id}-${makeId()}`
    })
  );
}

function safeLink(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function statusClass(status) {
  return String(status || "").toLowerCase().replaceAll(" ", "-");
}

function normalizeRecord(record) {
  return {
    ...blankRecord,
    ...record,
    fee: record.fee == null || record.fee === "" ? "" : Number(record.fee) || 0,
    reminderAmount: reminderAmount(record.reminderAmount)
  };
}

export default function PermitGrantTracker() {
  const { user, loginWithGoogle } = useAuth();
  const { isDirty: hasUnsavedChanges, markUnsaved, markSaved } =
    useUnsavedChanges();

  const [items, setItems] = useState([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(blankRecord);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [recordFilter, setRecordFilter] = useState("All Records");
  const [showGuide, setShowGuide] = useState(false);

  function markPermitGrantDirty(draft) {
    markUnsaved({
      source: "Permit & Grant Tracker",
      onSave: async () => {
        const saved = await saveRecord(draft);

        if (!saved) {
          throw new Error("Permit or grant record could not be saved.");
        }
      }
    });
  }

  useEffect(() => {
    if (!statusMessage) return;

    const timer = window.setTimeout(() => {
      setStatusMessage("");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [statusMessage]);


  async function loadItems() {
    if (!user) return;

    setLoadingItems(true);

    try {
      const savedItems = await getPermitGrantItems(user.uid);
      setItems(Array.isArray(savedItems) ? savedItems.map(normalizeRecord) : []);
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not load permit and grant records.");
    } finally {
      setLoadingItems(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadItems();
    } else {
      setItems([]);
    }
  }, [user]);

  const summary = useMemo(() => {
    return items.reduce(
      (sum, item) => {
        const dueStatus = getDueStatus(item);
        const isActive = ["Approved", "Complete"].includes(item.status);
        const isMissingDocs = !item.documentName && !item.documentUrl;
        const isGrant = item.type === "Grant";
        const isUpcomingGrant =
          isGrant &&
          dueStatus.days !== null &&
          dueStatus.days >= 0 &&
          dueStatus.days <= 60;

        return {
          active: sum.active + (isActive ? 1 : 0),
          expiringSoon:
            sum.expiringSoon +
            (dueStatus.inWindow
              ? 1
              : 0),
          expired: sum.expired + (dueStatus.days !== null && dueStatus.days < 0 ? 1 : 0),
          missingDocs: sum.missingDocs + (isMissingDocs ? 1 : 0),
          upcomingGrants: sum.upcomingGrants + (isUpcomingGrant ? 1 : 0)
        };
      },
      {
        active: 0,
        expiringSoon: 0,
        expired: 0,
        missingDocs: 0,
        upcomingGrants: 0
      }
    );
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return items.filter((item) => {
      const dueStatus = getDueStatus(item);

      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.agency.toLowerCase().includes(query) ||
        item.notes.toLowerCase().includes(query);

      const matchesType = typeFilter === "All Types" || item.type === typeFilter;
      const matchesStatus =
        statusFilter === "All Statuses" || item.status === statusFilter;

      const matchesRecord =
        recordFilter === "All Records" ||
        (recordFilter === "Due soon" && dueStatus.inWindow) ||
        (recordFilter === "Overdue" && dueStatus.days !== null && dueStatus.days < 0) ||
        (recordFilter === "Missing docs" && !item.documentName && !item.documentUrl);

      return matchesSearch && matchesType && matchesStatus && matchesRecord;
    }).sort((a, b) => (getRelevantDate(a) || "9999").localeCompare(getRelevantDate(b) || "9999"));
  }, [items, searchTerm, typeFilter, statusFilter, recordFilter]);

  function openNewRecord() {
    setEditingRecord({
      ...blankRecord,
      id: makeId()
    });
    setIsModalOpen(true);
  }

  function openEditRecord(item) {
    setEditingRecord(normalizeRecord(item));
    setIsModalOpen(true);
  }

  function closeModal({ discardChanges = true } = {}) {
    setIsModalOpen(false);
    setEditingRecord(blankRecord);

    if (discardChanges) {
      markSaved();
    }
  }

  function updateEditingRecord(field, value) {
    const draft = { ...editingRecord, [field]: value };
    setEditingRecord(draft);
    markPermitGrantDirty(draft);
  }

  async function saveRecord(record = editingRecord) {
    if (!record.name.trim()) {
      setStatusMessage("Record name is required.");
      return false;
    }

    if ([record.link, record.documentUrl].some(value => value?.trim() && !safeLink(value))) {
      setStatusMessage("Enter a full link beginning with https:// or http://.");
      return false;
    }
    const cleanRecord = normalizeRecord({
      ...record,
      documentUrl: record.documentUrl?.trim() || "",
      name: record.name.trim(),
      agency: record.agency.trim(),
      link: record.link.trim(),
      notes: record.notes.trim()
    });

    if (!user) {
      setItems((current) => {
        const exists = current.some((item) => item.id === cleanRecord.id);
        return exists
          ? current.map((item) => (item.id === cleanRecord.id ? cleanRecord : item))
          : [...current, cleanRecord];
      });
      setStatusMessage("Record saved locally.");
      closeModal({ discardChanges: false });
      markSaved();
      return true;
    }

    setSaving(true);

    try {
      const savedId = await savePermitGrantItem(user.uid, cleanRecord);
      const savedRecord = { ...cleanRecord, id: savedId };

      setItems((current) => {
        const exists = current.some((item) => item.id === savedRecord.id);
        return exists
          ? current.map((item) => (item.id === savedRecord.id ? savedRecord : item))
          : [...current, savedRecord];
      });

      setStatusMessage("Record saved.");
      closeModal({ discardChanges: false });
      await loadItems();
      markSaved();
      return true;
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not save record.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveSampleRecord(record) {
    if (!user) {
      setItems((current) => [...current, record]);
      return;
    }

    await savePermitGrantItem(user.uid, record);
  }

  async function loadSampleRecords() {
    if (user) {
      const confirmed = window.confirm(
        "This will add sample permit, insurance, and grant records. Continue?"
      );

      if (!confirmed) return;
    }

    const sampleRecords = createSampleItems();

    setSaving(true);

    try {
      if (user) {
        await Promise.all(sampleRecords.map((record) => saveSampleRecord(record)));
        await loadItems();
      } else {
        setItems((current) => [...current, ...sampleRecords]);
      }

      setStatusMessage("Sample records added. You can edit or delete them anytime.");
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not add sample records.");
    } finally {
      setSaving(false);
    }
  }

  async function removeItem(id) {
    if (!window.confirm("Delete this record permanently?")) return;
    if (!user) {
      setItems((current) => current.filter((item) => item.id !== id));
      setStatusMessage("Record deleted locally.");
      return;
    }

    try {
      await deletePermitGrantItem(user.uid, id);
      setStatusMessage("Record deleted.");
      await loadItems();
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not delete record.");
    }
  }

  if (!user) {
    return (
      <div className="modulePage permitGrantModule">
        <ModuleHero
          eyebrow="Planning"
          title="Sign in to save permits, grants, licenses, insurance, and renewals."
          description="Track required records, application links, documents, renewal dates, deadlines, and reminders in one organized workspace."
          accent="grant"
          icon={ShieldCheck}
          className="permitGrantHero permitGrantHeroWide"
          actions={[
            {
              label: "Sign in with Google",
              onClick: loginWithGoogle,
              variant: "primary"
            }
          ]}
        />
      </div>
    );
  }

  return (
    <div className="modulePage permitGrantModule">
      {statusMessage ? (
        <div className="floatingStatus success">
          <span>ⓘ</span>
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage("")}>
            ×
          </button>
        </div>
      ) : null}

      <ModuleHero
        eyebrow="Planning"
        title="Permit &amp; Grant Tracker"
        description="Track applications, deadlines and renewals for your business."
        accent="grant"
        icon={ShieldCheck}
        className="permitGrantHero"
        actions={[
          {
            label: "Guide",
            icon: CircleHelp,
            variant: "secondary",
            onClick: () => setShowGuide(true)
          },
          {
            label: "Add Record",
            icon: Plus,
            variant: "primary",
            onClick: openNewRecord
          }
        ]}
      />

      <ModuleShortcuts label="Record filters" items={[
        ["All Records", FileText, items.length], ["Due soon", CalendarDays, summary.expiringSoon],
        ["Overdue", AlertTriangle, summary.expired], ["Missing docs", Upload, summary.missingDocs]
      ].map(([label, icon, count]) => ({
        label, icon, count: loadingItems ? null : count,
        pressed: recordFilter === label, onClick: () => setRecordFilter(label)
      }))} />

      <section className="hubStatGrid catalogStats" aria-label="All record totals">
        <StatCard
          icon={ShieldCheck}
          label="Approved / complete"
          value={summary.active}
          sub="records"
          accent="market"
        />

        <StatCard
          icon={CalendarDays}
          label="Due soon"
          value={summary.expiringSoon}
          sub="in reminder window"
          accent="sourdough"
        />

        <StatCard
          icon={AlertTriangle}
          label="Overdue"
          value={summary.expired}
          sub="past deadline"
          accent="spice"
        />

        <StatCard
          icon={FileText}
          label="Upcoming Grants"
          value={summary.upcomingGrants}
          sub="next 60 days"
          accent="grant"
        />
      </section>

      <section className="workspacePanel compactPanel permitFilterPanel permitFilterPanelCompact">
        <div className="workspaceHeader compactPanelHeader permitFilterHeader">
          <div>
            <p className="eyebrow">Filters</p>
            <h3>Find Records</h3>
          </div>
          <button type="button" className="secondaryButton compactButton" onClick={() => {
            setSearchTerm("");
            setTypeFilter("All Types");
            setStatusFilter("All Statuses");
            setRecordFilter("All Records");
          }}><RotateCcw size={14}/> Clear filters</button>
        </div>

        <div className="permitFilterBar">
          <div className="permitSearch">
            <Search size={18} />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search records" placeholder="Name, agency or notes"
            />
          </div>

          <label>
            <span>Type</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option>All Types</option>
              {itemTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All Statuses</option>
              {statusOptions.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>

        </div>
      </section>

      <section className="workspacePanel compactPanel permitRecordsPanel">
        <div className="workspaceHeader compactPanelHeader permitRecordsHeader">
          <div>
            <p className="eyebrow">Current Entries</p>
            <h3>Records</h3>
          </div>

          <button type="button" className="secondaryButton compactButton" disabled={saving} onClick={loadSampleRecords}>
            <FileText size={14}/> Load Sample Records
          </button>
          <span className="permitRecordsCount">
            {loadingItems
              ? "Loading..."
              : `${filteredItems.length} record${filteredItems.length === 1 ? "" : "s"}`}
          </span>
        </div>

        {loadingItems ? (
          <div className="permitEmptyState">Loading records...</div>
        ) : filteredItems.length ? (
          <>
            <div className="permitMobileCardList">
              {filteredItems.map((item) => {
                const dueStatus = getDueStatus(item);
                const relevantDate = getRelevantDate(item);

                return (
                  <article className="permitRecordCard" key={`card-${item.id}`}>
                    <div className="permitRecordCardTop">
                      <div>
                        <button
                          type="button"
                          className="permitNameButton clickableName permitCardTitle"
                          onClick={() => openEditRecord(item)}
                        >
                          {item.name}
                        </button>

                        <p className="permitCardAgency">
                          {item.agency || "No organization listed"}
                        </p>
                      </div>

                      <span className={`permitDeadlinePill ${dueStatus.tone}`}>
                        {dueStatus.tone === "danger" ? (
                          <AlertTriangle size={13} />
                        ) : (
                          <CalendarDays size={13} />
                        )}
                        {dueStatus.label}
                      </span>
                    </div>

                    <div className="permitCardPills">
                      <span className="permitTypePill">{item.type}</span>
                      <span className={`permitStatusPill ${statusClass(item.status)}`}>
                        {item.status}
                      </span>
                      <span className={`permitPriorityPill ${item.priority.toLowerCase()}`}>
                        {item.priority}
                      </span>
                    </div>

                    <div className="permitCardDetails">
                      <div>
                        <span>Issue</span>
                        <strong>{item.issueDate || "Not set"}</strong>
                      </div>

                      <div>
                        <span>{relevantDate && relevantDate === item.renewalDate ? "Renewal" : "Deadline"}</span>
                        <strong>{relevantDate || "Not set"}</strong>
                      </div>

                      <div>
                        <span>Reminder</span>
                        <strong>
                          {item.reminderAmount || 0} {item.reminderUnit || "days"}
                        </strong>
                      </div>

                      <div>
                        <span>Fee</span>
                        <strong>
                          {item.fee === "" ? "Not set" : `$${Number(item.fee || 0).toFixed(2)}`}
                        </strong>
                      </div>
                    </div>

                    {item.notes ? (
                      <p className="permitCardNotes">{item.notes}</p>
                    ) : null}

                    <div className="permitCardDocumentRow">
                      {item.documentName || item.documentUrl ? (
                        <span className="permitDocument">
                          <FileText size={14} />
                          {safeLink(item.documentUrl) ? (
                            <a href={safeLink(item.documentUrl)} target="_blank" rel="noreferrer">
                              {item.documentName || "Open Document"}
                            </a>
                          ) : (
                            <span>{item.documentName}</span>
                          )}
                        </span>
                      ) : (
                        <span className="permitMissingDoc">
                          <Upload size={14} />
                          Missing document
                        </span>
                      )}
                    </div>

                    <div className="permitCardActions">
                      {safeLink(item.link) ? (
                        <a
                          className="secondaryButton compactButton"
                          href={safeLink(item.link)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={15} />
                          Open Link
                        </a>
                      ) : null}

                      <button
                        className="secondaryButton compactButton"
                        type="button"
                        onClick={() => openEditRecord(item)}
                      >
                        <Edit3 size={15} />
                        Edit
                      </button>

                      <button
                        className="secondaryButton compactButton dangerButton"
                        type="button"
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="permitTableDesktopWrap">
              <div className="permitTable">
                <div className="permitTableHeader">
                  <span>Name</span>
                  <span>Type</span>
                  <span>Organization</span>
                  <span>Status</span>
                  <span>Priority</span>
                  <span>Issue</span>
                  <span>Next date</span>
                  <span>Timing</span>
                  <span>Document</span>
                  <span>Actions</span>
                </div>

                {filteredItems.map((item) => {
                  const dueStatus = getDueStatus(item);

                  return (
                    <div className="permitTableRow" key={`row-${item.id}`}>
                      <span className="permitName">
                        <button
                          type="button"
                          className="permitNameButton clickableName"
                          onClick={() => openEditRecord(item)}
                        >
                          {item.name}
                        </button>
                      </span>

                      <span>
                        <span className="permitTypePill">{item.type}</span>
                      </span>

                      <span className="permitMuted">{item.agency || "None listed"}</span>

                      <span>
                        <span className={`permitStatusPill ${statusClass(item.status)}`}>
                          {item.status}
                        </span>
                      </span>

                      <span>
                        <span className={`permitPriorityPill ${item.priority.toLowerCase()}`}>
                          {item.priority}
                        </span>
                      </span>

                      <span className="permitMuted">{item.issueDate || "—"}</span>

                      <span className="permitMuted">
                        {getRelevantDate(item) || "—"}
                        {getRelevantDate(item) && <small className="permitDateKind">
                          {getRelevantDate(item) === item.renewalDate ? "Renewal" : "Deadline"}
                        </small>}
                      </span>

                      <span>
                        <span className={`permitDeadlinePill ${dueStatus.tone}`}>
                          {dueStatus.tone === "danger" ? (
                            <AlertTriangle size={13} />
                          ) : (
                            <CalendarDays size={13} />
                          )}
                          {dueStatus.label}
                        </span>
                      </span>

                      <span>
                        {item.documentName || item.documentUrl ? (
                          <span className="permitDocument">
                            <FileText size={14} />
                            {safeLink(item.documentUrl) ? (
                              <a href={safeLink(item.documentUrl)} target="_blank" rel="noreferrer">
                                {item.documentName || "Open Document"}
                              </a>
                            ) : (
                              <span>{item.documentName}</span>
                            )}
                          </span>
                        ) : (
                          <span className="permitMissingDoc">
                            <Upload size={14} />
                            Missing
                          </span>
                        )}
                      </span>

                      <span className="permitActions">
                        {safeLink(item.link) ? (
                          <a aria-label={"Open link for " + item.name} href={safeLink(item.link)} target="_blank" rel="noreferrer">
                            <ExternalLink size={16} />
                          </a>
                        ) : null}

                        <button type="button" aria-label={"Edit " + item.name} onClick={() => openEditRecord(item)}>
                          <Edit3 size={16} />
                        </button>

                        <button type="button" aria-label={"Delete " + item.name} onClick={() => removeItem(item.id)}>
                          <Trash2 size={16} />
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="permitEmptyState">
            {items.length ? "No matching records. Try clearing the filters." : "Choose Add Record to start tracking a permit, grant or renewal."}
          </div>
        )}
      </section>


      <ModuleGuideModal
        isOpen={showGuide}
        moduleKey="permitGrant"
        title="How to Use Permits & Grants"
        onClose={() => setShowGuide(false)}
      >
        <PermitGrantGuideContent />
      </ModuleGuideModal>

      {isModalOpen ? (
        <div className="permitModalOverlay" role="dialog" aria-modal="true">
          <div className="permitModal">
            <div className="permitModalHeader">
              <h3>
                {items.some((item) => item.id === editingRecord.id)
                  ? "Edit Record"
                  : "Add Record"}
              </h3>

              <button type="button" aria-label="Close" onClick={closeModal}>
                <X size={20} />
              </button>
            </div>

            <form
              className="permitModalForm"
              onSubmit={(event) => {
                event.preventDefault();
                saveRecord();
              }}
            >
              <label className="permitFull">
                Name *
                <input
                  required autoFocus value={editingRecord.name}
                  onChange={(event) => updateEditingRecord("name", event.target.value)}
                  placeholder="e.g., Cottage Food License"
                />
              </label>

              <label>
                Type *
                <select
                  value={editingRecord.type}
                  onChange={(event) => updateEditingRecord("type", event.target.value)}
                >
                  {itemTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label>
                Status *
                <select
                  value={editingRecord.status}
                  onChange={(event) =>
                    updateEditingRecord("status", event.target.value)
                  }
                >
                  {statusOptions.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>

              <label>
                Priority
                <select
                  value={editingRecord.priority}
                  onChange={(event) =>
                    updateEditingRecord("priority", event.target.value)
                  }
                >
                  {priorityOptions.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </select>
              </label>

              <label>
                Fee
                <input
                  type="number"
                  step="0.01"
                  value={editingRecord.fee}
                  onChange={(event) => updateEditingRecord("fee", event.target.value)}
                  placeholder="e.g., 25"
                />
              </label>

              <label className="permitFull">
                Issuing Organization
                <input
                  value={editingRecord.agency}
                  onChange={(event) => updateEditingRecord("agency", event.target.value)}
                  placeholder="e.g., State Department of Agriculture"
                />
              </label>

              <label>
                Issue Date
                <input
                  type="date"
                  value={editingRecord.issueDate}
                  onChange={(event) =>
                    updateEditingRecord("issueDate", event.target.value)
                  }
                />
              </label>

              <label>
                Expiration / Deadline Date
                <input
                  type="date"
                  value={editingRecord.dueDate}
                  onChange={(event) => updateEditingRecord("dueDate", event.target.value)}
                />
              </label>

              <label>
                Renewal Date
                <input
                  type="date"
                  value={editingRecord.renewalDate}
                  onChange={(event) =>
                    updateEditingRecord("renewalDate", event.target.value)
                  }
                />
              </label>

              <label>
                Submitted Date
                <input
                  type="date"
                  value={editingRecord.submittedDate}
                  onChange={(event) =>
                    updateEditingRecord("submittedDate", event.target.value)
                  }
                />
              </label>

              <label>
                Approved Date
                <input
                  type="date"
                  value={editingRecord.approvedDate}
                  onChange={(event) =>
                    updateEditingRecord("approvedDate", event.target.value)
                  }
                />
              </label>

              <label>
                Reminder Amount
                <input
                  type="number"
                  min="0" step="1" value={editingRecord.reminderAmount}
                  onChange={(event) =>
                    updateEditingRecord("reminderAmount", event.target.value)
                  }
                />
              </label>

              <label>
                Reminder Unit
                <select
                  value={editingRecord.reminderUnit}
                  onChange={(event) =>
                    updateEditingRecord("reminderUnit", event.target.value)
                  }
                >
                  <option>days</option>
                  <option>weeks</option>
                  <option>months</option>
                </select>
              </label>

              <label className="permitFull">
                Link
                <input
                  type="url" pattern="https?://.+" title="Use a full http or https link" value={editingRecord.link}
                  onChange={(event) => updateEditingRecord("link", event.target.value)}
                  placeholder="Application, portal, or reference URL"
                />
              </label>

              <label className="permitFull">
                Notes
                <textarea
                  value={editingRecord.notes}
                  onChange={(event) => updateEditingRecord("notes", event.target.value)}
                  placeholder="Additional notes or details..."
                />
              </label>

              <label className="permitFull">
                Document link
                <input type="url" pattern="https?://.+" title="Use a full http or https link" placeholder="https://…" value={editingRecord.documentUrl || ""}
                  onChange={event => updateEditingRecord("documentUrl", event.target.value)} />
              </label>
              <label className="permitFull">
                Document reference
                <input type="file" onChange={event => {
                  const file = event.target.files?.[0];
                  if (file) updateEditingRecord("documentName", file.name);
                }} />
                <small>Only the filename is saved. Add a link above to open the document later.</small>
                {editingRecord.documentName ? (
                  <span className="permitSelectedFile">
                    {editingRecord.documentName}
                    <button type="button" onClick={() => updateEditingRecord("documentName", "")}>Clear name</button>
                  </span>
                ) : null}
              </label>

              <div className="permitModalActions permitFull">
                <button
                  className="secondaryButton compactButton"
                  type="button"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  className={`primaryButton compactPrimary ${
                    hasUnsavedChanges ? "dirtySaveButton" : ""
                  }`}
                  type="submit"
                  disabled={saving}
                >
                  <Save size={15} />
                  {saving ? "Saving..." : hasUnsavedChanges ? "Save Changes" : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
