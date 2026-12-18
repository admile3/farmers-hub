import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { listStatus } from "../lib/listProgress.js";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CircleDashed,
  RotateCcw,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Folder,
  HelpCircle,
  ListPlus,
  Percent,
  Plus,
  Search,
  Trash2,
  X
} from "lucide-react";
import { useAuth } from "../AuthContext.jsx";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import ListsGuideContent from "../components/ListsGuideContent.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import StatCard from "../components/StatCard.jsx";
import {
  addListItem,
  createList,
  deleteList,
  deleteListItem,
  getListDetail,
  getLists,
  resetListChecks,
  updateListItem
} from "../services/listsService.js";

const listCategories = [
  "General",
  "Market Prep",
  "Shopping",
  "Production",
  "Packaging",
  "Delivery",
  "Permits",
  "Ideas",
  "Other"
];

function makeId(prefix = "list") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Lists() {
  const { user, loginWithGoogle } = useAuth();
  const { isDirty: hasUnsavedChanges, markUnsaved, markSaved } =
    useUnsavedChanges();

  const [filter, setFilter] = useState("All lists");
  const [busy, setBusy] = useState(false);
  const [lists, setLists] = useState([]);
  const [selectedList, setSelectedList] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [newItemText, setNewItemText] = useState("");

  const [newList, setNewList] = useState({
    name: "",
    category: "General",
    description: ""
  });

  // Register the current draft after edits so Save and Continue includes the last keystroke.
  useEffect(() => {
    if (!isNewListOpen && !selectedList) return;
    if (!newItemText.trim() && !newList.name && !newList.description && newList.category === "General") {
      markSaved();
      return;
    }
    markUnsaved({
      source: "Lists",
      onSave: async () => {
        const saved = await saveListsDraft();

        if (!saved) {
          throw new Error("List changes could not be saved.");
        }
      }
    });
  }, [newItemText, newList, isNewListOpen, selectedList?.id, markSaved, markUnsaved]);

  async function saveListsDraft() {
    if (isNewListOpen) {
      return handleCreateList();
    }

    if (selectedList && newItemText.trim()) {
      return handleAddItem();
    }

    markSaved();
    return true;
  }

  useEffect(() => {
    if (!statusMessage) return;

    const timer = window.setTimeout(() => {
      setStatusMessage("");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [statusMessage]);


  async function loadLists() {
    if (!user) return;

    setLoading(true);

    try {
      const savedLists = await getLists(user.uid);
      setLists(savedLists);
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not load lists.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadLists();
    } else {
      setLists([]);
      setSelectedList(null);
    }
  }, [user]);

  async function openList(listId) {
    if (!user) return;

    setLoading(true);

    try {
      const detail = await getListDetail(user.uid, listId);
      setSelectedList(detail);
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not open list.");
    } finally {
      setLoading(false);
    }
  }

  function closeNewListModal() {
    setIsNewListOpen(false);

    setNewList({
      name: "",
      category: "General",
      description: ""
    });

    markSaved();
  }

  async function handleCreateList(event) {
    event?.preventDefault();

    if (!newList.name.trim()) {
      setStatusMessage("List name is required.");
      return false;
    }

    if (!user) {
      setStatusMessage("Sign in from the Market Vendor Toolkit sidebar to save lists.");
      return false;
    }

    const list = {
      id: makeId("list"),
      name: newList.name.trim(),
      category: newList.category,
      description: newList.description.trim()
    };

    if (busy) return false;
    setBusy(true);
    try {
      const listId = await createList(user.uid, list);

      setFilter("All lists");
      setSearchTerm("");
      setStatusMessage("List created.");

      setIsNewListOpen(false);
      setNewList({
        name: "",
        category: "General",
        description: ""
      });

      await loadLists();
      await openList(listId);
      markSaved();

      return true;
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not create list.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function leaveList() {
    if (newItemText.trim() && !window.confirm("Discard the unsaved item and return to Lists?")) return;
    setNewItemText("");
    setSelectedList(null);
    markSaved();
  }

  async function handleReset() {
    if (busy || !window.confirm("Uncheck all completed items in this list? Every item will be kept.")) return;
    setBusy(true);
    try {
      await resetListChecks(user.uid, selectedList.id, selectedList.items);
      const items = selectedList.items.map(item => ({ ...item, checked: false }));
      items.sort((a,b) => a.text.localeCompare(b.text, undefined, { sensitivity: "base" }));
      setSelectedList({ ...selectedList, items });
      setLists(current => current.map(list => list.id === selectedList.id ? {...list, checkedCount: 0} : list));
      setStatusMessage("Checks reset. Your list is ready to use again.");
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not reset checks.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteList(listId) {
    if (!window.confirm("Delete this list and all its items? This cannot be undone.")) return;
    if (!user) return;

    if (busy) return false;
    setBusy(true);
    try {
      await deleteList(user.uid, listId);

      setNewItemText("");
      markSaved();
      setStatusMessage("List deleted.");
      setSelectedList(null);

      await loadLists();
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not delete list.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshSelectedList() {
    const detail = await getListDetail(user.uid, selectedList.id);
    setSelectedList(detail);
    if (!detail) return loadLists();
    const checkedCount = detail.items.filter(item => item.checked).length;
    setLists(current => current.map(list => list.id === detail.id
      ? { ...list, checkedCount, itemCount: detail.items.length }
      : list
    ));
  }

  async function handleAddItem(event) {
    event?.preventDefault();

    if (!selectedList || !newItemText.trim() || !user) return false;

    const item = {
      id: makeId("item"),
      text: newItemText.trim(),
      checked: false
    };

    if (busy) return false;
    setBusy(true);
    try {
      await addListItem(user.uid, selectedList.id, item);

      setNewItemText("");

      await refreshSelectedList();
      markSaved();

      return true;
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not add item.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleItem(item) {
    if (!selectedList || !user) return;

    if (busy) return false;
    setBusy(true);
    try {
      await updateListItem(user.uid, selectedList.id, item.id, {
        checked: !item.checked
      });

      await refreshSelectedList();
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not update item.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteItem(itemId) {
    if (!selectedList || !user) return;

    if (busy) return false;
    setBusy(true);
    try {
      await deleteListItem(user.uid, selectedList.id, itemId);

      await refreshSelectedList();
    } catch (error) {
      console.error(error);
      setStatusMessage("Could not delete item.");
    } finally {
      setBusy(false);
    }
  }

  const filteredLists = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return lists.filter((list) => {
      if (filter !== "All lists" && listStatus(list) !== filter) return false;
      if (!query) return true;

      return (
        list.name?.toLowerCase().includes(query) ||
        list.category?.toLowerCase().includes(query) ||
        list.description?.toLowerCase().includes(query)
      );
    });
  }, [lists, searchTerm, filter]);

  const selectedProgress = useMemo(() => {
    if (!selectedList?.items?.length) {
      return {
        checked: 0,
        total: 0,
        percent: 0
      };
    }

    const checked = selectedList.items.filter((item) => item.checked).length;
    const total = selectedList.items.length;

    return {
      checked,
      total,
      percent: Math.round((checked / total) * 100)
    };
  }, [selectedList]);

  const listSummary = useMemo(() => {
    const totalLists = lists.length;
    const totalItems = lists.reduce((sum, list) => sum + (list.itemCount || 0), 0);
    const checkedItems = lists.reduce(
      (sum, list) => sum + (list.checkedCount || 0),
      0
    );
    const completionPercent =
      totalItems > 0 ? Math.round((checkedItems / totalItems) * 100) : 0;

    return {
      totalLists,
      totalItems,
      checkedItems,
      completionPercent
    };
  }, [lists]);

  if (!user) {
    return (
      <div className="listsModule modulePage compactSpicePage listsSharedModule">
        <ModuleHero
          eyebrow="Planning"
          title="Lists"
          description="Sign in to save market prep, production, shopping, permits, delivery, and idea lists to your Market Vendor Toolkit account."
          icon={ClipboardList}
          accent="lists"
          className="listsHero"
          actions={[
            {
              label: "Sign in with Google",
              icon: CheckSquare,
              variant: "primary",
              onClick: loginWithGoogle
            }
          ]}
        />
      </div>
    );
  }

  if (selectedList) {
    return (
      <div className="listsModule modulePage listsSharedModule">
      <ModuleWalkthrough key="listsGuide"
        result={statusMessage}
        isOpen={isGuideOpen}
        moduleKey="lists"
        title="Lists Guide"
        onClose={() => setIsGuideOpen(false)}
      >
        <ListsGuideContent />
      </ModuleWalkthrough>
        {statusMessage ? (
          <div className="floatingStatus success">
            <span>ⓘ</span>
            <span>{statusMessage}</span>

            <button type="button" onClick={() => setStatusMessage("")}>
              ×
            </button>
          </div>
        ) : null}

        <section className="listDetailHeader">
          <button type="button" className="secondaryButton compactButton" onClick={() => setIsGuideOpen(true)}>Guide</button>
          <button
            className="secondaryButton compactButton"
            type="button"
            aria-label="Back to Lists" disabled={busy} onClick={leaveList}
          >
            <ArrowLeft size={16} />
            <span>Back<span className="listBackSuffix"> to Lists</span></span>
          </button>

          <button type="button" className="secondaryButton compactButton"
            disabled={busy || !selectedProgress.checked} onClick={handleReset}>
            <RotateCcw size={15} /> Reset Checks
          </button>
          <button
            disabled={busy}
            aria-label="Delete list"
            className="iconButton danger"
            type="button"
            onClick={() => handleDeleteList(selectedList.id)}
          >
            <Trash2 size={16} />
          </button>
        </section>

        <section className="listDetailHero">
          <div>
            <p className="eyebrow">{selectedList.category || "List"}</p>

            <h2>{selectedList.name}</h2>

            {selectedList.description ? <p>{selectedList.description}</p> : null}
          </div>

          <div className="listProgressCard">
            <strong>
              {selectedProgress.checked}/{selectedProgress.total}
            </strong>

            <span>completed</span>

            <div className="listProgressTrack">
              <div
                className="listProgressFill"
                style={{ width: `${selectedProgress.percent}%` }}
              />
            </div>
          </div>
        </section>

        <section className="listAddItemPanel">
          <form onSubmit={handleAddItem}>
            <input
              disabled={busy}
              aria-label="New item"
              value={newItemText}
              onChange={(event) => {
                setNewItemText(event.target.value);
              }}
              placeholder="Add an item..."
            />

            <button
              className={`primaryButton compactPrimary ${
                hasUnsavedChanges ? "dirtySaveButton" : ""
              }`}
              disabled={busy} type="submit"
            >
              <Plus size={15} />
              {hasUnsavedChanges ? "Save Item" : "Add Item"}
            </button>
          </form>
        </section>

        <section className="listItemsPanel">
          {selectedList.items?.length ? (
            selectedList.items.map((item) => (
              <div
                className={item.checked ? "listItem checked" : "listItem"}
                key={item.id}
              >
                <button
                  className="listCheckButton"
                  aria-label={item.checked ? "Uncheck " + item.text : "Check " + item.text}
                  type="button"
                  disabled={busy}
                  aria-pressed={Boolean(item.checked)}
                  onClick={() => handleToggleItem(item)}
                >
                  {item.checked ? <CheckCircle2 size={20} /> : null}
                </button>

                <button
                  className="clickableName listItemNameButton"
                  type="button"
                  disabled={busy}
                  aria-pressed={Boolean(item.checked)}
                  onClick={() => handleToggleItem(item)}
                >
                  {item.text}
                </button>

                <button
                  className="listDeleteButton"
                  disabled={busy}
                  aria-label={"Delete " + item.text}
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          ) : (
            <div className="permitEmptyState">
              No items yet. Add your first item above.
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="listsModule modulePage listsSharedModule">
      <ModuleWalkthrough key="listsGuide"
        result={statusMessage}
        isOpen={isGuideOpen}
        moduleKey="lists"
        title="Lists Guide"
        onClose={() => setIsGuideOpen(false)}
      >
        <ListsGuideContent />
      </ModuleWalkthrough>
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
        title="Lists"
        description="Build reusable checklists for market prep, shopping and deliveries."
        icon={ClipboardList}
        accent="lists"
        className="listsHero"
        actions={[
          {
            label: "Guide",
            icon: HelpCircle,
            variant: "secondary",
            onClick: () => setIsGuideOpen(true)
          },
          {
            label: "New List",
            icon: ListPlus,
            variant: "primary",
            onClick: () => setIsNewListOpen(true)
          }
        ]}
      />

      <ModuleShortcuts label="Filter lists" items={[
        ["All lists", ClipboardList], ["Unfinished", CircleDashed],
        ["Completed", CheckCircle2], ["Empty", Folder]
      ].map(([label, icon]) => ({
        label, icon, pressed: filter === label, onClick: () => setFilter(label)
      }))} />

      <section className="hubStatGrid catalogStats">
        <StatCard
          icon={Folder}
          label="Lists"
          value={listSummary.totalLists}
          sub="saved lists"
          accent="lists"
        />

        <StatCard
          icon={ClipboardList}
          label="Total Items"
          value={listSummary.totalItems}
          sub="across all lists"
          accent="market"
        />

        <StatCard
          icon={CheckSquare}
          label="Completed"
          value={listSummary.checkedItems}
          sub="checked items"
          accent="pricing"
        />

        <StatCard
          icon={Percent}
          label="Completion"
          value={`${listSummary.completionPercent}%`}
          sub="overall progress"
          accent="sourdough"
        />
      </section>

      <section className="permitFilterBar listsFilterBar">
        <div>
          <p className="eyebrow">Directory</p>
          <h3>Saved lists <small>{filteredLists.length} of {lists.length}</small></h3>
        </div>
        <div className="permitSearch">
          <Search size={18} />

          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            aria-label="Search lists" placeholder="Search lists..."
          />
        </div>
      </section>

      <section className="listsGrid">
        {loading ? (
          <div className="permitEmptyState">Loading lists...</div>
        ) : filteredLists.length ? (
          filteredLists.map((list) => {
            const percent =
              list.itemCount > 0
                ? Math.round((list.checkedCount / list.itemCount) * 100)
                : 0;

            return (
              <button
                className="listCard"
                type="button"
                key={list.id}
                onClick={() => openList(list.id)}
              >
                <div className="listCardTop">
                  <div className="listCardIcon">
                    <ClipboardList size={22} />
                  </div>

                  <span>{list.category || "General"}</span>
                </div>

                <h3>{list.name}</h3>

                {list.description ? <p>{list.description}</p> : null}

                <div className="listCardFooter">
                  <span>
                    {list.checkedCount || 0}/{list.itemCount || 0} complete
                  </span>

                  <strong>{percent}%</strong>
                </div>

                <div className="listProgressTrack">
                  <div
                    className="listProgressFill"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </button>
            );
          })
        ) : (
          <div className="permitEmptyState">
            {!lists.length ? "Choose New List to create your first checklist." : (
              <>
                <p>No lists match these filters.</p>
                <button type="button" className="secondaryButton" onClick={() => {
                  setSearchTerm("");
                  setFilter("All lists");
                }}>Clear filters</button>
              </>
            )}
          </div>
        )}
      </section>

      {isNewListOpen ? (
        <div className="permitModalOverlay" role="dialog" aria-modal="true">
          <div className="permitModal listsModal">
            <div className="permitModalHeader">
              <h3>Create New List</h3>

              <button aria-label="Close" type="button" disabled={busy} onClick={closeNewListModal}>
                <X size={20} />
              </button>
            </div>

            <form className="permitModalForm" onSubmit={handleCreateList}>
              <label className="permitFull">
                List Name *
                <input
                  required autoFocus
                  value={newList.name}
                  onChange={(event) => {
                    setNewList((current) => ({
                      ...current,
                      name: event.target.value
                    }));
                  }}
                  placeholder="e.g., Saturday Market Pack List"
                />
              </label>

              <label className="permitFull">
                Category
                <select
                  value={newList.category}
                  onChange={(event) => {
                    setNewList((current) => ({
                      ...current,
                      category: event.target.value
                    }));
                  }}
                >
                  {listCategories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <label className="permitFull">
                Description
                <textarea
                  value={newList.description}
                  onChange={(event) => {
                    setNewList((current) => ({
                      ...current,
                      description: event.target.value
                    }));
                  }}
                  placeholder="Optional notes about this list..."
                />
              </label>

              <div className="permitModalActions permitFull">
                <button
                  className="secondaryButton compactButton"
                  type="button"
                  disabled={busy} onClick={closeNewListModal}
                >
                  Cancel
                </button>

                <button
                  className={`primaryButton compactPrimary ${
                    hasUnsavedChanges ? "dirtySaveButton" : ""
                  }`}
                  disabled={busy} type="submit"
                >
                  <Plus size={15} />
                  {hasUnsavedChanges ? "Save List" : "Create List"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}


    </div>
  );
}
