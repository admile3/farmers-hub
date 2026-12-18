import { useAuth } from "../AuthContext.jsx";
import { herdStore } from "../services/herdCloud.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import {
  Beef,
  CalendarDays,
  CircleHelp,
  DollarSign,
  Edit3,
  History,
  Layers,
  PawPrint,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import ActionMenu from "../components/ActionMenu.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FormField from "../components/FormField.jsx";
import HerdTrackerGuideContent from "../components/HerdTrackerGuideContent.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import RecordList from "../components/RecordList.jsx";
import SaveButton from "../components/SaveButton.jsx";
import StatCard from "../components/StatCard.jsx";
import StatusPill from "../components/StatusPill.jsx";
import Toast from "../components/Toast.jsx";
import WorkspacePanel from "../components/WorkspacePanel.jsx";

import {
  HERD_ALLOCATION_TARGET_TYPES,
  HERD_EVENT_TYPES,
  HERD_INPUT_COST_CATEGORIES,
  HERD_INPUT_COST_UNITS,
  HERD_PARENT_TYPES,
  HERD_PURPOSE_OPTIONS,
  HERD_SOURCE_OPTIONS,
  HERD_SPECIES_OPTIONS,
  HERD_STATUS_OPTIONS,
  HERD_TAG_TYPE_OPTIONS,
  calculateAllocatedCostForTarget,
  calculateAnimalCostBasis,
  calculateGroupCostBasis,
  calculateGroupCostPerHead,
  calculateHerdStats,
  calculateInputCostAllocatedAmount,
  calculateInputCostRemainingAmount,
  calculateInputCostUnitCost,
  getAnimalDescendantIds,
  getAnimalOffspring,
  getInputCostAllocationStatus,
  getInputCostAllocationsForTarget,
  wouldCreateCircularPedigree
} from "../services/herdService";

const blankAnimal = {
  tagId: "",
  tagType: "Ear Tag",
  name: "",
  species: "Cattle",
  breed: "",
  registrationNumber: "",
  tattooId: "",
  breederName: "",
  bloodline: "",
  sex: "",
  purpose: "Meat",
  groupId: "",
  damId: "",
  damName: "",
  damRegistrationNumber: "",
  damTattooId: "",
  damBreed: "",
  damNotes: "",
  sireId: "",
  sireName: "",
  sireRegistrationNumber: "",
  sireTattooId: "",
  sireBreed: "",
  sireNotes: "",
  geneticsNotes: "",
  birthDate: "",
  purchaseDate: "",
  source: "Born on Farm",
  acquisitionWeight: "",
  currentWeight: "",
  lastWeightDate: "",
  projectedProcessingDate: "",
  withdrawalDate: "",
  location: "",
  purchaseCost: "",
  estimatedValue: "",
  accumulatedCosts: 0,
  status: "Active",
  notes: "",
  events: []
};

const blankGroup = {
  name: "",
  species: "Cattle",
  purpose: "Meat",
  status: "Active",
  startDate: "",
  projectedProcessingDate: "",
  location: "",
  startingCount: "",
  currentCount: "",
  purchaseCost: "",
  estimatedValue: "",
  accumulatedCosts: 0,
  notes: "",
  events: []
};

const blankEvent = {
  type: "General Note",
  date: new Date().toISOString().slice(0, 10),
  description: "",
  cost: "",
  weight: "",
  medication: "",
  dosage: "",
  reason: "",
  withdrawalDate: "",
  feedType: "",
  quantity: "",
  unit: "",
  location: "",
  buyer: "",
  salePrice: ""
};

const blankInputCost = {
  name: "",
  category: "Feed",
  vendor: "",
  purchaseDate: new Date().toISOString().slice(0, 10),
  totalCost: "",
  quantity: "",
  unit: "lb",
  notes: "",
  allocations: []
};

const blankAllocation = {
  targetType: HERD_ALLOCATION_TARGET_TYPES.GROUP,
  targetId: "",
  amount: "",
  quantityUsed: "",
  allocationDate: new Date().toISOString().slice(0, 10),
  notes: ""
};

function money(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD"
  });
}

function percent(value) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? `${parsed.toFixed(0)}%` : "0%";
}

function getAllocationPercent(inputCost) {
  const totalCost = Number(inputCost?.totalCost || 0);
  if (!totalCost) return 0;

  return (calculateInputCostAllocatedAmount(inputCost) / totalCost) * 100;
}

function getAllocationStatusVariant(status) {
  switch (status) {
    case "Fully Allocated":
      return "success";
    case "Partially Allocated":
      return "warning";
    case "Overallocated":
      return "danger";
    case "Unallocated":
      return "neutral";
    default:
      return "primary";
  }
}

function cleanCurrency(value) {
  if (value === "" || value === null || value === undefined) return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : "";
}

function cleanNumber(value, places = 2) {
  if (value === "" || value === null || value === undefined) return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Number(parsed.toFixed(places)).toString() : "";
}

function cleanWholeNumber(value) {
  if (value === "" || value === null || value === undefined) return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)).toString() : "";
}

function formatDate(value) {
  if (!value) return "";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function getDisplayName(record) {
  return record.tagId || record.name || "Unnamed Record";
}

function getAnimalOptionLabel(animal) {
  if (!animal) return "Unknown Animal";

  const primary = animal.tagId || animal.name || "Unnamed Animal";
  const secondary = [animal.name && animal.tagId ? animal.name : "", animal.breed]
    .filter(Boolean)
    .join(" • ");

  return secondary ? `${primary} (${secondary})` : primary;
}

function getParentDisplayName(parentId, parentName, animals = []) {
  if (parentId) {
    const parent = animals.find((animal) => animal.id === parentId);
    return parent ? getAnimalOptionLabel(parent) : parentName || "Linked animal not found";
  }

  return parentName || "Not recorded";
}

function getParentDetailText(animal, parentType, animals = []) {
  const isDam = parentType === HERD_PARENT_TYPES.DAM;
  const parentId = isDam ? animal.damId : animal.sireId;
  const parentName = isDam ? animal.damName : animal.sireName;
  const registrationNumber = isDam ? animal.damRegistrationNumber : animal.sireRegistrationNumber;
  const tattooId = isDam ? animal.damTattooId : animal.sireTattooId;
  const breed = isDam ? animal.damBreed : animal.sireBreed;

  const primary = getParentDisplayName(parentId, parentName, animals);
  const details = [breed, registrationNumber ? `Reg: ${registrationNumber}` : "", tattooId ? `Tattoo: ${tattooId}` : ""]
    .filter(Boolean)
    .join(" • ");

  return details && primary !== "Not recorded" ? `${primary} (${details})` : primary;
}

function getAnimalPedigreeSearchText(animal, animals = []) {
  return [
    animal.registrationNumber,
    animal.tattooId,
    animal.breederName,
    animal.bloodline,
    animal.damName,
    animal.damRegistrationNumber,
    animal.damTattooId,
    animal.damBreed,
    animal.sireName,
    animal.sireRegistrationNumber,
    animal.sireTattooId,
    animal.sireBreed,
    animal.geneticsNotes,
    getParentDisplayName(animal.damId, animal.damName, animals),
    getParentDisplayName(animal.sireId, animal.sireName, animals)
  ]
    .filter(Boolean)
    .join(" ");
}

function getStatusVariant(status) {
  switch (status) {
    case "Active":
    case "Ready for Processing":
      return "success";
    case "Quarantine":
    case "Withdrawal":
    case "Watch":
      return "warning";
    case "Sold":
    case "Deceased":
    case "Culled":
      return "danger";
    case "Inactive":
      return "neutral";
    default:
      return "primary";
  }
}

function timelineTitle(event) {
  return event.type || "Timeline Event";
}

function timelineSubtitle(event) {
  const pieces = [
    event.date ? formatDate(event.date) : "No date",
    event.cost ? `Cost: ${money(event.cost)}` : "",
    event.salePrice ? `Sale: ${money(event.salePrice)}` : "",
    event.weight ? `${event.weight} lb` : ""
  ].filter(Boolean);

  return pieces.join(" • ");
}

function useRecordDraft(initial) {
  const [value, update] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  function reset(record) {
    update(record);
    setBaseline(record);
  }
  return [value, update, reset, JSON.stringify(value) !== JSON.stringify(baseline)];
}

export default function HerdTracker() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const store = useMemo(() => user && herdStore(user.uid), [user?.uid]);
  const [cloud, setCloud] = useState("loading");
  const [writing, setWriting] = useState(false);
  const [failure, setFailure] = useState("");

  async function change(action, ...args) {
    setFailure("");
    setWriting(true);
    try {
      const result = await store.change(draft => draft[action](...args));
      loadData();
      return result;
    } catch (error) {
      setFailure(error.message.startsWith("Herd changed") ?
        "Another device changed this herd. Copy your edits, then refresh the page before retrying." :
        "Firebase could not save this change. Check your connection and try again.");
      throw error;
    } finally {
      setWriting(false);
    }
  }
  const extraForm = useRef(null);

  function jumpToHistory() {
    const form = extraForm.current;
    form?.scrollIntoView({ block: "start" });
    form?.querySelector("select")?.focus({ preventScroll: true });
  }

  const [editing, setEditing] = useState(false);
  const [animals, setAnimals] = useState([]);
  const [groups, setGroups] = useState([]);
  const [inputCosts, setInputCosts] = useState([]);
  const [activeView, setActiveView] = useState("animals");
  const [selectedAnimalId, setSelectedAnimalId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedInputCostId, setSelectedInputCostId] = useState("");
  const [animalForm, setAnimalForm, loadAnimalDraft, animalDirty] = useRecordDraft(blankAnimal);
  const [groupForm, setGroupForm, loadGroupDraft, groupDirty] = useRecordDraft(blankGroup);
  const [inputCostForm, setInputCostForm, loadInputCostDraft, inputCostDirty] = useRecordDraft(blankInputCost);
  const [allocationForm, setAllocationForm, loadAllocationDraft, allocationDirty] = useRecordDraft(blankAllocation);
  const [eventForm, setEventForm, loadEventDraft, eventDirty] = useRecordDraft(blankEvent);
  const [animalSearch, setAnimalSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [inputCostSearch, setInputCostSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [speciesFilter, setSpeciesFilter] = useState("All");
  const [showGuide, setShowGuide] = useState(false);

  const [toast, setToast] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [animalSaving, setAnimalSaving] = useState(false);
  const [animalSaved, setAnimalSaved] = useState(false);
  const [animalSaveError, setAnimalSaveError] = useState(false);

  const [groupSaving, setGroupSaving] = useState(false);
  const [groupSaved, setGroupSaved] = useState(false);
  const [groupSaveError, setGroupSaveError] = useState(false);

  const [inputCostSaving, setInputCostSaving] = useState(false);
  const [inputCostSaved, setInputCostSaved] = useState(false);
  const [inputCostSaveError, setInputCostSaveError] = useState(false);

  const recordDirty = activeView === "animals" ? animalDirty : activeView === "groups" ? groupDirty : inputCostDirty;
  const extraDirty = activeView === "costs" ? allocationDirty : eventDirty;
  const dirty = editing && (recordDirty || extraDirty);
  const { isDirty, markUnsaved, markSaved } = useUnsavedChanges();
  const pendingSave = useRef();
  pendingSave.current = async () => {
    if (recordDirty && !(await saveRecord())) return false;
    if (!extraDirty) return true;
    return saveExtra();
  };

  useEffect(() => {
    if (dirty) markUnsaved({ source: "Herd Tracker", onSave: () => pendingSave.current() });
    else if (isDirty) markSaved();
  }, [dirty, isDirty, markUnsaved, markSaved]);

  function saveRecord() {
    if (activeView === "animals") return saveAnimal();
    if (activeView === "groups") return saveGroup();
    return saveInputCost();
  }

  async function saveExtra(event) {
    event?.preventDefault();
    if (event && recordDirty && !(await saveRecord())) return false;
    try {
      if (activeView === "costs") return await saveInputAllocation();
      return await (activeView === "animals" ? saveAnimalEvent() : saveGroupEvent());
    } catch {
      showToast({ variant: "error", title: "Could not save", message: "Check your connection and try again." });
      return false;
    }
  }

  function canLeave() {
    return !dirty || window.confirm("Discard unsaved Herd Tracker changes?");
  }

  function showDirectory(view) {
    if (!canLeave()) return;
    setEditing(false);
    setActiveView(view);
    setSelectedAnimalId("");
    setSelectedGroupId("");
    setSelectedInputCostId("");
    if (view !== activeView) {
      setSpeciesFilter("All");
      setStatusFilter("All");
    }
    window.scrollTo(0, 0);
  }

  function openEditor() {
    if (!canLeave()) return false;
    setEditing(true);
    window.scrollTo(0, 0);
    return true;
  }

  function showToast(nextToast) {
    setToast(nextToast);

    window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }

  function loadData() {
    const { animals, groups, costs } = store.read();
    setAnimals(animals);
    setGroups(groups);
    setInputCosts(costs);
  }

  async function refresh() {
    setCloud("loading");
    try {
      await store.refresh();
      loadData();
      setCloud("ready");
      setFailure("");
    } catch {
      setCloud("error");
    }
  }

  useEffect(() => {
    if (store) refresh();
  }, [store]);

  const selectedAnimal = useMemo(() => {
    return animals.find((animal) => animal.id === selectedAnimalId) || null;
  }, [animals, selectedAnimalId]);

  const selectedGroup = useMemo(() => {
    return groups.find((group) => group.id === selectedGroupId) || null;
  }, [groups, selectedGroupId]);

  const selectedInputCost = useMemo(() => {
    return inputCosts.find((inputCost) => inputCost.id === selectedInputCostId) || null;
  }, [inputCosts, selectedInputCostId]);

  const selectedAnimalOffspring = useMemo(() => {
    return selectedAnimalId ? getAnimalOffspring(selectedAnimalId, animals) : [];
  }, [animals, selectedAnimalId]);

  const blockedParentIds = useMemo(() => {
    return selectedAnimalId ? getAnimalDescendantIds(selectedAnimalId, animals) : [];
  }, [animals, selectedAnimalId]);

  const parentAnimalOptions = useMemo(() => {
    return animals
      .filter((animal) => animal.id !== selectedAnimalId)
      .filter((animal) => !blockedParentIds.includes(animal.id))
      .sort((first, second) =>
        getAnimalOptionLabel(first).localeCompare(getAnimalOptionLabel(second))
      );
  }, [animals, selectedAnimalId, blockedParentIds]);

  const herdStats = useMemo(() => {
    return calculateHerdStats(animals, groups, inputCosts);
  }, [animals, groups, inputCosts]);

  const readyRecords = useMemo(() => {
    return {
      animals: animals.filter((animal) => animal.status === "Ready for Processing"),
      groups: groups.filter((group) => group.status === "Ready for Processing")
    };
  }, [animals, groups]);

  const filteredAnimals = useMemo(() => {
    const search = animalSearch.trim().toLowerCase();

    return animals.filter((animal) => {
      const searchableText = [
        animal.tagId,
        animal.tagType,
        animal.name,
        animal.species,
        animal.breed,
        animal.status,
        animal.source,
        animal.purpose,
        animal.location,
        getAnimalPedigreeSearchText(animal, animals)
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !search || searchableText.includes(search);
      const matchesStatus = statusFilter === "All" || animal.status === statusFilter;
      const matchesSpecies =
        speciesFilter === "All" || animal.species === speciesFilter;

      return matchesSearch && matchesStatus && matchesSpecies;
    });
  }, [animals, animalSearch, statusFilter, speciesFilter]);

  const filteredGroups = useMemo(() => {
    const search = groupSearch.trim().toLowerCase();

    return groups.filter((group) => {
      const searchableText = [
        group.name,
        group.species,
        group.status,
        group.purpose,
        group.location
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !search || searchableText.includes(search);
      const matchesStatus = statusFilter === "All" || group.status === statusFilter;
      const matchesSpecies =
        speciesFilter === "All" || group.species === speciesFilter;

      return matchesSearch && matchesStatus && matchesSpecies;
    });
  }, [groups, groupSearch, statusFilter, speciesFilter]);

  const filteredInputCosts = useMemo(() => {
    const search = inputCostSearch.trim().toLowerCase();

    return inputCosts.filter((inputCost) => {
      const searchableText = [
        inputCost.name,
        inputCost.category,
        inputCost.vendor,
        inputCost.unit,
        inputCost.notes,
        getInputCostAllocationStatus(inputCost)
      ]
        .join(" ")
        .toLowerCase();

      return !search || searchableText.includes(search);
    });
  }, [inputCosts, inputCostSearch]);

  const allocationTargetOptions = useMemo(() => {
    const groupOptions = groups.map((group) => ({
      type: HERD_ALLOCATION_TARGET_TYPES.GROUP,
      id: group.id,
      label: `Group: ${group.name || "Unnamed Group"}${group.currentCount ? ` (${group.currentCount} head)` : ""}`
    }));

    const animalOptions = animals.map((animal) => ({
      type: HERD_ALLOCATION_TARGET_TYPES.ANIMAL,
      id: animal.id,
      label: `Animal: ${getAnimalOptionLabel(animal)}`
    }));

    return [...groupOptions, ...animalOptions];
  }, [animals, groups]);

  const currentInputAllocations = useMemo(() => {
    if (activeView === "animals" && selectedAnimalId) {
      return getInputCostAllocationsForTarget(
        HERD_ALLOCATION_TARGET_TYPES.ANIMAL,
        selectedAnimalId,
        inputCosts
      );
    }

    if (activeView === "groups" && selectedGroupId) {
      return getInputCostAllocationsForTarget(
        HERD_ALLOCATION_TARGET_TYPES.GROUP,
        selectedGroupId,
        inputCosts
      );
    }

    return [];
  }, [activeView, selectedAnimalId, selectedGroupId, inputCosts]);

  function resetEventForm() {
    loadEventDraft({
      ...blankEvent,
      date: new Date().toISOString().slice(0, 10)
    });
  }

  function resetAnimalSaveState() {
    setAnimalSaving(false);
    setAnimalSaved(false);
    setAnimalSaveError(false);
  }

  function resetGroupSaveState() {
    setGroupSaving(false);
    setGroupSaved(false);
    setGroupSaveError(false);
  }

  function resetInputCostSaveState() {
    setInputCostSaving(false);
    setInputCostSaved(false);
    setInputCostSaveError(false);
  }

  function resetAllocationForm() {
    loadAllocationDraft({
      ...blankAllocation,
      allocationDate: new Date().toISOString().slice(0, 10)
    });
  }

  function startNewAnimal() {
    if (!openEditor()) return;
    setActiveView("animals");
    setSelectedAnimalId("");
    loadAnimalDraft(blankAnimal);
    resetEventForm();
    setAnimalSaved(false);
    setAnimalSaveError(false);
  }

  function startNewGroup() {
    if (!openEditor()) return;
    setActiveView("groups");
    setSelectedGroupId("");
    loadGroupDraft(blankGroup);
    resetEventForm();
    setGroupSaved(false);
    setGroupSaveError(false);
  }

  function startNewInputCost() {
    if (!openEditor()) return;
    setActiveView("costs");
    setSelectedInputCostId("");
    loadInputCostDraft({
      ...blankInputCost,
      purchaseDate: new Date().toISOString().slice(0, 10)
    });
    resetAllocationForm();
    setInputCostSaved(false);
    setInputCostSaveError(false);
  }

  function editAnimal(animal) {
    if (!openEditor()) return;
    setActiveView("animals");
    setSelectedAnimalId(animal.id);
    loadAnimalDraft({
      ...blankAnimal,
      ...animal,
      purchaseCost: animal.purchaseCost || "",
      estimatedValue: animal.estimatedValue || "",
      accumulatedCosts: animal.accumulatedCosts || 0,
      events: animal.events || []
    });
    resetEventForm();
    resetAnimalSaveState();
  }

  function editGroup(group) {
    if (!openEditor()) return;
    setActiveView("groups");
    setSelectedGroupId(group.id);
    loadGroupDraft({
      ...blankGroup,
      ...group,
      purchaseCost: group.purchaseCost || "",
      estimatedValue: group.estimatedValue || "",
      accumulatedCosts: group.accumulatedCosts || 0,
      events: group.events || []
    });
    resetEventForm();
    resetGroupSaveState();
  }

  function editInputCost(inputCost) {
    if (!openEditor()) return;
    setActiveView("costs");
    setSelectedInputCostId(inputCost.id);
    loadInputCostDraft({
      ...blankInputCost,
      ...inputCost,
      totalCost: inputCost.totalCost || "",
      quantity: inputCost.quantity === 0 ? "" : inputCost.quantity,
      allocations: inputCost.allocations || []
    });
    resetAllocationForm();
    resetInputCostSaveState();
  }

  function updateAnimalParentField(parentIdField, parentNameField, parentId) {
    const selectedParent = animals.find((animal) => animal.id === parentId);

    setAnimalSaved(false);
    setAnimalSaveError(false);

    setAnimalForm((current) => ({
      ...current,
      [parentIdField]: parentId,
      [parentNameField]: selectedParent ? getAnimalOptionLabel(selectedParent) : ""
    }));
  }

  function updateAnimalField(field, value) {
    setAnimalSaved(false);
    setAnimalSaveError(false);

    setAnimalForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  function updateGroupField(field, value) {
    setGroupSaved(false);
    setGroupSaveError(false);

    setGroupForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  function updateInputCostField(field, value) {
    setInputCostSaved(false);
    setInputCostSaveError(false);

    setInputCostForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  function updateAllocationField(field, value) {
    setAllocationForm((current) => {
      const next = {
        ...current,
        [field]: value
      };

      if (field === "quantityUsed") {
        const unitCost = calculateInputCostUnitCost(inputCostForm);
        if (unitCost && value !== "") {
          next.amount = cleanCurrency(Number(value) * unitCost);
        }
      }

      return next;
    });
  }

  function updateEventField(field, value) {
    setEventForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function saveAnimal(event) {
    event?.preventDefault?.();

    if (!animalForm.tagId.trim() && !animalForm.name.trim()) {
      setAnimalSaveError(true);
      showToast({
        variant: "error",
        title: "Animal needs a name",
        message: "Add a Tag ID or animal name before saving."
      });
      return false;
    }

    if (
      wouldCreateCircularPedigree(animals, selectedAnimalId || animalForm.id, animalForm.damId) ||
      wouldCreateCircularPedigree(animals, selectedAnimalId || animalForm.id, animalForm.sireId)
    ) {
      setAnimalSaveError(true);
      showToast({
        variant: "error",
        title: "Pedigree conflict",
        message: "An animal cannot be assigned as its own parent or descendant."
      });
      return false;
    }

    setAnimalSaving(true);
    setAnimalSaveError(false);

    try {
      const savedAnimal = await change("saveHerdAnimal", {
        ...animalForm,
        id: selectedAnimalId || animalForm.id,
        tagId: animalForm.tagId.trim(),
        name: animalForm.name.trim(),
        breed: animalForm.breed.trim(),
        registrationNumber: animalForm.registrationNumber.trim(),
        tattooId: animalForm.tattooId.trim(),
        breederName: animalForm.breederName.trim(),
        bloodline: animalForm.bloodline.trim(),
        damName: animalForm.damName.trim(),
        damRegistrationNumber: animalForm.damRegistrationNumber.trim(),
        damTattooId: animalForm.damTattooId.trim(),
        damBreed: animalForm.damBreed.trim(),
        damNotes: animalForm.damNotes.trim(),
        sireName: animalForm.sireName.trim(),
        sireRegistrationNumber: animalForm.sireRegistrationNumber.trim(),
        sireTattooId: animalForm.sireTattooId.trim(),
        sireBreed: animalForm.sireBreed.trim(),
        sireNotes: animalForm.sireNotes.trim(),
        geneticsNotes: animalForm.geneticsNotes.trim(),
        purchaseCost: cleanCurrency(animalForm.purchaseCost),
        estimatedValue: cleanCurrency(animalForm.estimatedValue),
        acquisitionWeight: cleanNumber(animalForm.acquisitionWeight, 2),
        currentWeight: cleanNumber(animalForm.currentWeight, 2),
        notes: animalForm.notes.trim()
      });

      setSelectedAnimalId(savedAnimal.id);
      loadAnimalDraft({
        ...savedAnimal,
        purchaseCost: savedAnimal.purchaseCost || "",
        estimatedValue: savedAnimal.estimatedValue || ""
      });

      setAnimalSaved(true);

      showToast({
        variant: "success",
        title: "Animal saved",
        message: "Animal record saved successfully."
      });

      window.setTimeout(() => {
        setAnimalSaved(false);
      }, 1200);
      return true;
    } catch (error) {
      console.error("Could not save animal:", error);
      setAnimalSaveError(true);
      showToast({
        variant: "error",
        title: "Animal could not be saved",
        message: "Please check the record and try again."
      });
      return false;
    } finally {
      setAnimalSaving(false);
    }
  }

  async function saveGroup(event) {
    event?.preventDefault?.();

    if (!groupForm.name.trim()) {
      setGroupSaveError(true);
      showToast({
        variant: "error",
        title: "Group needs a name",
        message: "Add a group or lot name before saving."
      });
      return false;
    }

    setGroupSaving(true);
    setGroupSaveError(false);

    try {
      const savedGroup = await change("saveHerdGroup", {
        ...groupForm,
        id: selectedGroupId || groupForm.id,
        name: groupForm.name.trim(),
        startingCount: cleanWholeNumber(groupForm.startingCount),
        currentCount: cleanWholeNumber(groupForm.currentCount),
        purchaseCost: cleanCurrency(groupForm.purchaseCost),
        estimatedValue: cleanCurrency(groupForm.estimatedValue),
        notes: groupForm.notes.trim()
      });

      setSelectedGroupId(savedGroup.id);
      loadGroupDraft({
        ...savedGroup,
        purchaseCost: savedGroup.purchaseCost || "",
        estimatedValue: savedGroup.estimatedValue || ""
      });

      setGroupSaved(true);

      showToast({
        variant: "success",
        title: "Group saved",
        message: "Group or lot record saved successfully."
      });

      window.setTimeout(() => {
        setGroupSaved(false);
      }, 1200);
      return true;
    } catch (error) {
      console.error("Could not save group:", error);
      setGroupSaveError(true);
      showToast({
        variant: "error",
        title: "Group could not be saved",
        message: "Please check the record and try again."
      });
      return false;
    } finally {
      setGroupSaving(false);
    }
  }

  async function saveInputCost(event) {
    event?.preventDefault?.();

    if (!inputCostForm.name.trim()) {
      setInputCostSaveError(true);
      showToast({
        variant: "error",
        title: "Input cost needs a name",
        message: "Add a name like June feed purchase before saving."
      });
      return false;
    }

    if (!Number(inputCostForm.totalCost)) {
      setInputCostSaveError(true);
      showToast({
        variant: "error",
        title: "Input cost needs a total",
        message: "Add the total cost before saving."
      });
      return false;
    }

    setInputCostSaving(true);
    setInputCostSaveError(false);

    try {
      const savedInputCost = await change("saveHerdInputCost", {
        ...inputCostForm,
        id: selectedInputCostId || inputCostForm.id,
        name: inputCostForm.name.trim(),
        vendor: inputCostForm.vendor.trim(),
        totalCost: cleanCurrency(inputCostForm.totalCost),
        quantity: cleanNumber(inputCostForm.quantity, 2),
        notes: inputCostForm.notes.trim()
      });

      setSelectedInputCostId(savedInputCost.id);
      loadInputCostDraft({
        ...savedInputCost,
        totalCost: savedInputCost.totalCost || "",
        quantity: savedInputCost.quantity === 0 ? "" : savedInputCost.quantity
      });

      setInputCostSaved(true);

      showToast({
        variant: "success",
        title: "Input cost saved",
        message: "Shared input cost pool saved successfully."
      });

      window.setTimeout(() => {
        setInputCostSaved(false);
      }, 1200);
      return true;
    } catch (error) {
      console.error("Could not save input cost:", error);
      setInputCostSaveError(true);
      showToast({
        variant: "error",
        title: "Input cost could not be saved",
        message: "Please check the record and try again."
      });
      return false;
    } finally {
      setInputCostSaving(false);
    }
  }

  function requestDeleteAnimal(animal) {
    setDeleteTarget({
      type: "animal",
      id: animal.id,
      title: animal.tagId || animal.name || "this animal",
      message: "Delete this animal record? This action cannot be undone."
    });
  }

  function requestDeleteGroup(group) {
    setDeleteTarget({
      type: "group",
      id: group.id,
      title: group.name || "this group",
      message: "Delete this group or lot? This action cannot be undone."
    });
  }

  function requestDeleteInputCost(inputCost) {
    setDeleteTarget({
      type: "inputCost",
      id: inputCost.id,
      title: inputCost.name || "this input cost",
      message: "Delete this input cost pool and its allocations? This action cannot be undone."
    });
  }

  function requestDeleteAllocation(allocationId, allocationTitle) {
    setDeleteTarget({
      type: "inputAllocation",
      id: allocationId,
      title: allocationTitle || "this allocation",
      message: "Delete this allocation from the input cost pool?"
    });
  }

  function requestDeleteEvent(eventId, eventType) {
    setDeleteTarget({
      type: activeView === "animals" ? "animalEvent" : "groupEvent",
      id: eventId,
      title: eventType || "timeline event",
      message: "Delete this timeline event? This action cannot be undone."
    });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (editing && recordDirty) {
      setDeleteTarget(null);
      showToast({ variant: "warning", title: "Save changes first", message: "Save the record before removing this entry." });
      return;
    }

    if (deleteTarget.type === "animal") {
      await change("deleteHerdAnimal", deleteTarget.id);

      if (selectedAnimalId === deleteTarget.id) {
        setEditing(false);
      }

      showToast({
        variant: "success",
        title: "Animal deleted",
        message: "Animal record deleted."
      });
    }

    if (deleteTarget.type === "group") {
      await change("deleteHerdGroup", deleteTarget.id);

      if (selectedGroupId === deleteTarget.id) {
        setEditing(false);
      }

      showToast({
        variant: "success",
        title: "Group deleted",
        message: "Group or lot record deleted."
      });
    }

    if (deleteTarget.type === "inputCost") {
      await change("deleteHerdInputCost", deleteTarget.id);

      if (selectedInputCostId === deleteTarget.id) {
        setEditing(false);
      }

      showToast({
        variant: "success",
        title: "Input cost deleted",
        message: "Input cost pool deleted."
      });
    }

    if (deleteTarget.type === "inputAllocation") {
      const updatedInputCost = await change("removeHerdInputAllocation", selectedInputCostId, deleteTarget.id);

      if (updatedInputCost) {
        loadInputCostDraft({
          ...updatedInputCost,
          totalCost: updatedInputCost.totalCost || "",
          quantity: updatedInputCost.quantity === 0 ? "" : updatedInputCost.quantity
        });
      }

      showToast({
        variant: "success",
        title: "Allocation removed",
        message: "Input cost allocation removed."
      });
    }

    if (deleteTarget.type === "animalEvent") {
      const updatedAnimal = await change("removeHerdEvent", selectedAnimalId, deleteTarget.id);

      if (updatedAnimal) {
        loadAnimalDraft({
          ...updatedAnimal,
          purchaseCost: updatedAnimal.purchaseCost || "",
          estimatedValue: updatedAnimal.estimatedValue || ""
        });
      }

      showToast({
        variant: "success",
        title: "Event removed",
        message: "Animal timeline event removed."
      });
    }

    if (deleteTarget.type === "groupEvent") {
      const updatedGroup = await change("removeHerdGroupEvent", selectedGroupId, deleteTarget.id);

      if (updatedGroup) {
        loadGroupDraft({
          ...updatedGroup,
          purchaseCost: updatedGroup.purchaseCost || "",
          estimatedValue: updatedGroup.estimatedValue || ""
        });
      }

      showToast({
        variant: "success",
        title: "Event removed",
        message: "Group timeline event removed."
      });
    }

    setDeleteTarget(null);
  }

  async function saveAnimalEvent(event) {
    event?.preventDefault?.();

    if (!selectedAnimalId) {
      showToast({
        variant: "error",
        title: "Select an animal first",
        message: "Save or select an animal before adding timeline events."
      });
      return false;
    }

    if (
      !eventForm.description.trim() &&
      !eventForm.cost &&
      !eventForm.weight &&
      !eventForm.salePrice
    ) {
      showToast({
        variant: "error",
        title: "Event needs details",
        message: "Add a note, cost, sale price, or weight before saving this event."
      });
      return false;
    }

    const updatedAnimal = await change("addHerdEvent", selectedAnimalId, {
      ...eventForm,
      description: eventForm.description.trim(),
      cost: cleanCurrency(eventForm.cost),
      salePrice: cleanCurrency(eventForm.salePrice),
      weight: cleanNumber(eventForm.weight, 2)
    });


    if (!updatedAnimal) throw new Error("Record unavailable");
    loadAnimalDraft({
      ...updatedAnimal,
      purchaseCost: updatedAnimal.purchaseCost || "",
      estimatedValue: updatedAnimal.estimatedValue || ""
    });

    resetEventForm();

    showToast({
      variant: "success",
      title: "Event added",
      message: "Animal timeline event added."
    });
    return true;
  }

  async function saveGroupEvent(event) {
    event?.preventDefault?.();

    if (!selectedGroupId) {
      showToast({
        variant: "error",
        title: "Select a group first",
        message: "Save or select a group before adding timeline events."
      });
      return false;
    }

    if (!eventForm.description.trim() && !eventForm.cost && !eventForm.salePrice) {
      showToast({
        variant: "error",
        title: "Event needs details",
        message: "Add a note, cost, or sale price before saving this event."
      });
      return false;
    }

    const updatedGroup = await change("addHerdGroupEvent", selectedGroupId, {
      ...eventForm,
      description: eventForm.description.trim(),
      cost: cleanCurrency(eventForm.cost),
      salePrice: cleanCurrency(eventForm.salePrice),
      weight: cleanNumber(eventForm.weight, 2)
    });


    if (!updatedGroup) throw new Error("Record unavailable");
    loadGroupDraft({
      ...updatedGroup,
      purchaseCost: updatedGroup.purchaseCost || "",
      estimatedValue: updatedGroup.estimatedValue || ""
    });

    resetEventForm();

    showToast({
      variant: "success",
      title: "Event added",
      message: "Group timeline event added."
    });
    return true;
  }

  async function saveInputAllocation(event) {
    event?.preventDefault?.();

    if (!selectedInputCostId) {
      showToast({
        variant: "error",
        title: "Select an input cost first",
        message: "Save or select an input cost pool before adding allocations."
      });
      return false;
    }

    if (!allocationForm.targetId) {
      showToast({
        variant: "error",
        title: "Choose an allocation target",
        message: "Select a group, lot, or animal for this allocation."
      });
      return false;
    }

    if (!Number(allocationForm.amount)) {
      showToast({
        variant: "error",
        title: "Allocation needs an amount",
        message: "Add a dollar amount or quantity used before saving."
      });
      return false;
    }

    const updatedInputCost = await change("addHerdInputAllocation", selectedInputCostId, {
      ...allocationForm,
      amount: cleanCurrency(allocationForm.amount),
      quantityUsed: cleanNumber(allocationForm.quantityUsed, 2),
      notes: allocationForm.notes.trim()
    });


    if (!updatedInputCost) throw new Error("Record unavailable");
    loadInputCostDraft({
      ...updatedInputCost,
      totalCost: updatedInputCost.totalCost || "",
      quantity: updatedInputCost.quantity === 0 ? "" : updatedInputCost.quantity
    });

    resetAllocationForm();

    showToast({
      variant: "success",
      title: "Allocation added",
      message: "Input cost allocated to the selected record."
    });
    return true;
  }

  function getAllocationTargetLabel(allocation) {
    if (!allocation) return "Unknown target";

    if (allocation.targetType === HERD_ALLOCATION_TARGET_TYPES.ANIMAL) {
      const animal = animals.find((item) => item.id === allocation.targetId);
      return animal ? getAnimalOptionLabel(animal) : "Animal not found";
    }

    const group = groups.find((item) => item.id === allocation.targetId);
    return group ? group.name || "Unnamed Group" : "Group not found";
  }

  async function markAnimalReady(animal) {
    if (dirty) {
      showToast({ variant: "warning", title: "Save changes first", message: "Save the record and any timeline changes before marking it ready." });
      return;
    }
    const updatedAnimal = await change("saveHerdAnimal", {
      ...animal,
      status: "Ready for Processing"
    });

    setSelectedAnimalId(updatedAnimal.id);
    loadAnimalDraft({
      ...updatedAnimal,
      purchaseCost: updatedAnimal.purchaseCost || "",
      estimatedValue: updatedAnimal.estimatedValue || ""
    });

    showToast({
      variant: "success",
      title: "Ready for processing",
      message: "Animal added to the Butcher Board queue."
    });
  }

  async function markGroupReady(group) {
    if (dirty) {
      showToast({ variant: "warning", title: "Save changes first", message: "Save the record and any timeline changes before marking it ready." });
      return;
    }
    const updatedGroup = await change("saveHerdGroup", {
      ...group,
      status: "Ready for Processing"
    });

    setSelectedGroupId(updatedGroup.id);
    loadGroupDraft({
      ...updatedGroup,
      purchaseCost: updatedGroup.purchaseCost || "",
      estimatedValue: updatedGroup.estimatedValue || ""
    });

    showToast({
      variant: "success",
      title: "Ready for processing",
      message: "Group added to the Butcher Board queue."
    });
  }

  function renderEventExtraFields() {
    if (eventForm.type === "Health Treatment" || eventForm.type === "Vaccine") {
      return (
        <>
          <FormField label="Medication">
            <input
              value={eventForm.medication}
              onChange={(event) => updateEventField("medication", event.target.value)}
              placeholder="Medication or vaccine"
            />
          </FormField>

          <FormField label="Dosage">
            <input
              value={eventForm.dosage}
              onChange={(event) => updateEventField("dosage", event.target.value)}
              placeholder="Dosage"
            />
          </FormField>

          <FormField label="Withdrawal Date">
            <input
              type="date"
              value={eventForm.withdrawalDate}
              onChange={(event) => updateEventField("withdrawalDate", event.target.value)}
            />
          </FormField>
        </>
      );
    }

    if (eventForm.type === "Feed Cost") {
      return (
        <>
          <FormField label="Feed Type">
            <input
              value={eventForm.feedType}
              onChange={(event) => updateEventField("feedType", event.target.value)}
              placeholder="Feed, hay, mineral, etc."
            />
          </FormField>

          <FormField label="Quantity">
            <input
              value={eventForm.quantity}
              onChange={(event) => updateEventField("quantity", event.target.value)}
              placeholder="Quantity"
            />
          </FormField>

          <FormField label="Unit">
            <input
              value={eventForm.unit}
              onChange={(event) => updateEventField("unit", event.target.value)}
              placeholder="bags, bales, lb"
            />
          </FormField>
        </>
      );
    }

    if (eventForm.type === "Sale") {
      return (
        <>
          <FormField label="Buyer">
            <input
              value={eventForm.buyer}
              onChange={(event) => updateEventField("buyer", event.target.value)}
              placeholder="Buyer or customer"
            />
          </FormField>

          <FormField label="Sale Price">
            <input
              type="number"
              min="0"
              step="0.01"
              value={eventForm.salePrice}
              onChange={(event) => updateEventField("salePrice", event.target.value)}
              onBlur={(event) =>
                updateEventField("salePrice", cleanCurrency(event.target.value))
              }
              placeholder="0.00"
            />
          </FormField>
        </>
      );
    }

    if (eventForm.type === "Pasture Move") {
      return (
        <FormField label="Location">
          <input
            value={eventForm.location}
            onChange={(event) => updateEventField("location", event.target.value)}
            placeholder="Pasture, pen, barn, or paddock"
          />
        </FormField>
      );
    }

    return null;
  }

  function getAnimalActions(animal) {
    return [
      {
        label: "Edit",
        icon: Edit3,
        onClick: () => editAnimal(animal)
      },
      {
        label: "Ready for Butcher Board",
        icon: CalendarDays,
        onClick: () => markAnimalReady(animal).catch(() => false)
      },
      {
        divider: true
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onClick: () => requestDeleteAnimal(animal)
      }
    ];
  }

  function getGroupActions(group) {
    return [
      {
        label: "Edit",
        icon: Edit3,
        onClick: () => editGroup(group)
      },
      {
        label: "Ready for Butcher Board",
        icon: CalendarDays,
        onClick: () => markGroupReady(group).catch(() => false)
      },
      {
        divider: true
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onClick: () => requestDeleteGroup(group)
      }
    ];
  }

  function getInputCostActions(inputCost) {
    return [
      {
        label: "Edit",
        icon: Edit3,
        onClick: () => editInputCost(inputCost)
      },
      {
        divider: true
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onClick: () => requestDeleteInputCost(inputCost)
      }
    ];
  }

  const currentTimeline =
    activeView === "animals" ? selectedAnimal?.events || [] : selectedGroup?.events || [];

  if (cloud !== "ready") return (
    <section className="workspacePanel" role="status">
      {cloud === "loading" ? "Loading herd records…" : <>
        <p>Could not load herd records from Firebase. Check your connection and access.</p>
        <button className="primaryButton" onClick={refresh}>Try again</button>
      </>}
    </section>
  );

  return (
    <div className="modulePage herdTrackerModule" inert={writing || undefined} aria-busy={writing}>
      {failure && <p role="alert" className="cloudNotice">{failure}</p>}
      <ModuleHero
        eyebrow="Production"
        accent="herd"
        icon={PawPrint}
        title="Herd Tracker"
        description="Track animals, shared costs and care before processing."
        actions={[
          {
            label: "Guide",
            icon: CircleHelp,
            variant: "secondary",
            onClick: () => setShowGuide(true)
          },
          ...(editing ? [{
            label: "Back to List", icon: Layers, onClick: () => showDirectory(activeView)
          }] : [])
        ]}
      />

      <ModuleShortcuts label="Herd Tracker sections" items={[
        ["animals", "Animals", PawPrint], ["groups", "Groups & Lots", Layers],
        ["costs", "Input Costs", DollarSign], ["ready", "Ready Queue", Beef]
      ].map(([view, label, icon]) => ({ label, icon, pressed: activeView === view, onClick: () => showDirectory(view) }))} />

      <section className="hubStatGrid herdStatGrid">
        <StatCard
          icon={PawPrint}
          label="Animals"
          value={herdStats.totalAnimals}
          sub={`${herdStats.activeAnimals} active`}
          accent="herd"
        />

        <StatCard
          icon={Layers}
          label="Groups / Lots"
          value={herdStats.totalGroups}
          sub={`${herdStats.activeGroups} active`}
          accent="livestock"
        />

        <StatCard
          icon={CalendarDays}
          label="Ready Queue"
          value={herdStats.readyForProcessing}
          sub="for Butcher Board"
          accent="orders"
        />

        <StatCard
          icon={DollarSign}
          label="Cost Basis"
          value={money(herdStats.totalCostBasis)}
          sub="all herd costs"
          accent="pricing"
        />

        <StatCard
          icon={DollarSign}
          label="Unallocated Inputs"
          value={money(herdStats.unallocatedInputCost)}
          sub={herdStats.totalInputCosts === 1 ? "1 cost pool" : `${herdStats.totalInputCosts || 0} cost pools`}
          accent="inventory"
        />
      </section>

      {activeView === "ready" ? (
      <WorkspacePanel
        actions={[{ label: "Open Butcher Board", icon: Beef, onClick: () => navigate("/butcherboard", { state: { readyQueue: true } }) }]}
        eyebrow="Butcher Board Queue"
        title="Ready for Processing"
        description="Animals and groups marked ready will appear here for processing planning."
      >
        {readyRecords.animals.length || readyRecords.groups.length ? (
          <RecordList
            records={[
              ...readyRecords.animals.map((animal) => ({
                ...animal,
                recordType: "animal"
              })),
              ...readyRecords.groups.map((group) => ({
                ...group,
                recordType: "group"
              }))
            ]}
            selectedRecordId={
              activeView === "animals" ? selectedAnimalId : selectedGroupId
            }
            getRecordId={(record) => `${record.recordType}-${record.id}`}
            onRecordClick={(record) =>
              record.recordType === "animal" ? editAnimal(record) : editGroup(record)
            }
            getTitle={(record) =>
              record.recordType === "animal"
                ? record.tagId || record.name || "Unnamed Animal"
                : record.name || "Unnamed Group"
            }
            getSubtitle={(record) =>
              record.recordType === "animal"
                ? `${record.species || "Animal"}${
                    record.projectedProcessingDate
                      ? ` • ${formatDate(record.projectedProcessingDate)}`
                      : ""
                  }`
                : `${record.species || "Group"}${
                    record.currentCount ? ` • ${record.currentCount} head` : ""
                  }${
                    record.projectedProcessingDate
                      ? ` • ${formatDate(record.projectedProcessingDate)}`
                      : ""
                  }`
            }
            getMeta={(record) => [
              { label: "Type", value: record.recordType === "animal" ? "Animal" : "Group" },
              { label: "Location", value: record.location || "Not set" }
            ]}
            renderStatus={(record) => (
              <StatusPill
                label={record.status || "Ready"}
                variant={getStatusVariant(record.status)}
              />
            )}
          />
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No records ready yet"
            message="Animals or groups marked Ready for Processing will appear here."
          />
        )}
      </WorkspacePanel>

      ) : !editing ? (
      <WorkspacePanel
        eyebrow="Directory"
        title={
          activeView === "animals"
            ? "Individual Animals"
            : activeView === "groups"
              ? "Groups / Lots"
              : "Input Cost Pools"
        }
        actions={[
          {
            label:
              activeView === "animals"
                ? "Add Animal"
                : activeView === "groups"
                  ? "Add Group"
                  : "Add Cost Pool",
            icon: Plus,
            onClick:
              activeView === "animals"
                ? startNewAnimal
                : activeView === "groups"
                  ? startNewGroup
                  : startNewInputCost
          },
          {
            label: "Refresh",
            icon: RefreshCw,
            variant: "secondary",
            onClick: refresh
          }
        ]}
        toolbar={
          <FilterBar
            searchValue={
              activeView === "animals"
                ? animalSearch
                : activeView === "groups"
                  ? groupSearch
                  : inputCostSearch
            }
            onSearchChange={(value) =>
              activeView === "animals"
                ? setAnimalSearch(value)
                : activeView === "groups"
                  ? setGroupSearch(value)
                  : setInputCostSearch(value)
            }
            searchPlaceholder={
              activeView === "animals"
                ? "Search tags or names"
                : activeView === "groups"
                  ? "Search groups or lots"
                  : "Search costs or vendors"
            }
            filters={[

              ...(activeView === "costs"
                ? []
                : [
                    {
                      label: "Species",
                      value: speciesFilter,
                      onChange: setSpeciesFilter,
                      options: ["All", ...HERD_SPECIES_OPTIONS]
                    },
                    {
                      label: "Status",
                      value: statusFilter,
                      onChange: setStatusFilter,
                      options: ["All", ...HERD_STATUS_OPTIONS]
                    }
                  ])
            ]}
          />
        }
      >
        {activeView === "animals" ? (
          <RecordList
            records={filteredAnimals}
            selectedRecordId={selectedAnimalId}
            onRecordClick={editAnimal}
            emptyMessage="No animal records found. Use Add Animal to start individual herd records."
            getTitle={(animal) => animal.tagId || animal.name || "Unnamed Animal"}
            getSubtitle={(animal) =>
              [
                animal.species,
                animal.breed,
                animal.purpose
              ]
                .filter(Boolean)
                .join(" • ")
            }
            getMeta={(animal) => [
              { label: "Cost Basis", value: money(calculateAnimalCostBasis(animal, inputCosts)) },
              {
                label: "Allocated Inputs",
                value: money(
                  calculateAllocatedCostForTarget(
                    HERD_ALLOCATION_TARGET_TYPES.ANIMAL,
                    animal.id,
                    inputCosts
                  )
                )
              },
              { label: "Weight", value: animal.currentWeight ? `${animal.currentWeight} lb` : "" },
              { label: "Dam", value: getParentDetailText(animal, HERD_PARENT_TYPES.DAM, animals) },
              { label: "Sire", value: getParentDetailText(animal, HERD_PARENT_TYPES.SIRE, animals) },
              { label: "Offspring", value: getAnimalOffspring(animal.id, animals).length || "" },
              { label: "Location", value: animal.location || "Not set" }
            ]}
            renderStatus={(animal) => (
              <StatusPill
                label={animal.status || "Active"}
                variant={getStatusVariant(animal.status)}
              />
            )}
            renderActions={(animal) => (
              <ActionMenu items={getAnimalActions(animal)} />
            )}
          />
        ) : activeView === "groups" ? (
          <RecordList
            records={filteredGroups}
            selectedRecordId={selectedGroupId}
            onRecordClick={editGroup}
            emptyMessage="No group or lot records found. Use Add Group for batch-style tracking."
            getTitle={(group) => group.name || "Unnamed Group"}
            getSubtitle={(group) =>
              [
                group.species,
                group.purpose,
                group.currentCount ? `${group.currentCount} head` : ""
              ]
                .filter(Boolean)
                .join(" • ")
            }
            getMeta={(group) => [
              { label: "Cost Basis", value: money(calculateGroupCostBasis(group, inputCosts)) },
              {
                label: "Allocated Inputs",
                value: money(
                  calculateAllocatedCostForTarget(
                    HERD_ALLOCATION_TARGET_TYPES.GROUP,
                    group.id,
                    inputCosts
                  )
                )
              },
              { label: "Cost / Head", value: calculateGroupCostPerHead(group, inputCosts) ? money(calculateGroupCostPerHead(group, inputCosts)) : "" },
              { label: "Location", value: group.location || "Not set" }
            ]}
            renderStatus={(group) => (
              <StatusPill
                label={group.status || "Active"}
                variant={getStatusVariant(group.status)}
              />
            )}
            renderActions={(group) => (
              <ActionMenu items={getGroupActions(group)} />
            )}
          />
         ) : (
          <RecordList
            records={filteredInputCosts}
            selectedRecordId={selectedInputCostId}
            onRecordClick={editInputCost}
            emptyMessage="No input cost pools found. Use Add Cost Pool to create shared feed, bedding, processing, or transport costs."
            getTitle={(inputCost) => inputCost.name || "Unnamed Input Cost"}
            getSubtitle={(inputCost) =>
              [
                inputCost.category,
                inputCost.vendor,
                inputCost.purchaseDate ? formatDate(inputCost.purchaseDate) : ""
              ]
                .filter(Boolean)
                .join(" • ")
            }
            getMeta={(inputCost) => [
              { label: "Total", value: money(inputCost.totalCost) },
              { label: "Allocated", value: money(calculateInputCostAllocatedAmount(inputCost)) },
              { label: "Remaining", value: money(calculateInputCostRemainingAmount(inputCost)) },
              { label: "Progress", value: percent(getAllocationPercent(inputCost)) },
              { label: "Unit Cost", value: calculateInputCostUnitCost(inputCost) ? `${money(calculateInputCostUnitCost(inputCost))} / ${inputCost.unit}` : "" }
            ]}
            renderStatus={(inputCost) => {
              const status = getInputCostAllocationStatus(inputCost);

              return (
                <StatusPill
                  label={status}
                  variant={getAllocationStatusVariant(status)}
                />
              );
            }}
            renderActions={(inputCost) => (
              <ActionMenu items={getInputCostActions(inputCost)} />
            )}
          />
        )}
      </WorkspacePanel>

      ) : activeView === "costs" ? (
        <section className="herdWorkspaceGrid compactWorkspace">
          <WorkspacePanel
            eyebrow="Input Cost Pool"
            title={selectedInputCostId ? "Edit Input Cost" : "Add Input Cost"}
            className="herdAnimalPanel"
            actions={selectedInputCost ? [{
              label: "Allocations",
              icon: History,
              className: "herdJump",
              variant: "secondary",
              onClick: jumpToHistory
            }] : []}
          >
            <form className="formGrid compactFormGrid" onSubmit={saveInputCost}>
              <FormField label="Cost Name">
                <input
                  value={inputCostForm.name}
                  onChange={(event) => updateInputCostField("name", event.target.value)}
                  placeholder="e.g., June broiler feed order"
                />
              </FormField>

              <FormField label="Category">
                <select
                  value={inputCostForm.category}
                  onChange={(event) => updateInputCostField("category", event.target.value)}
                >
                  {HERD_INPUT_COST_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Vendor">
                <input
                  value={inputCostForm.vendor}
                  onChange={(event) => updateInputCostField("vendor", event.target.value)}
                  placeholder="Supplier or vendor"
                />
              </FormField>

              <FormField label="Purchase Date">
                <input
                  type="date"
                  value={inputCostForm.purchaseDate}
                  onChange={(event) => updateInputCostField("purchaseDate", event.target.value)}
                />
              </FormField>

              <FormField label="Total Cost">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={inputCostForm.totalCost}
                  onChange={(event) => updateInputCostField("totalCost", event.target.value)}
                  onBlur={(event) =>
                    updateInputCostField("totalCost", cleanCurrency(event.target.value))
                  }
                  placeholder="0.00"
                />
              </FormField>

              <FormField label="Quantity Purchased">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={inputCostForm.quantity}
                  onChange={(event) => updateInputCostField("quantity", event.target.value)}
                  onBlur={(event) =>
                    updateInputCostField("quantity", cleanNumber(event.target.value, 2))
                  }
                  placeholder="e.g., 2000"
                />
              </FormField>

              <FormField label="Unit">
                <select
                  value={inputCostForm.unit}
                  onChange={(event) => updateInputCostField("unit", event.target.value)}
                >
                  {HERD_INPUT_COST_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="livestockCalculatedField">
                <span>Unit Cost</span>
                <strong>
                  {calculateInputCostUnitCost(inputCostForm)
                    ? `${money(calculateInputCostUnitCost(inputCostForm))} / ${inputCostForm.unit}`
                    : money(0)}
                </strong>
              </div>

              <div className="livestockCalculatedField">
                <span>Allocated</span>
                <strong>{money(calculateInputCostAllocatedAmount(inputCostForm))}</strong>
              </div>

              <div className="livestockCalculatedField">
                <span>Remaining</span>
                <strong>{money(calculateInputCostRemainingAmount(inputCostForm))}</strong>
              </div>

              <FormField label="Notes" fullWidth>
                <textarea
                  value={inputCostForm.notes}
                  onChange={(event) => updateInputCostField("notes", event.target.value)}
                  placeholder="Feed formula, invoice notes, delivery details, or allocation plan..."
                />
              </FormField>

              <div className="fullSpan herdEditorActions">
                <SaveButton
                  dirty={inputCostDirty}
                  saving={inputCostSaving}
                  saved={inputCostSaved}
                  error={inputCostSaveError}
                  label="Save Cost Pool"
                  dirtyLabel="Save Changes"
                  onClick={saveInputCost}
                />
              </div>
            </form>
          </WorkspacePanel>

          <WorkspacePanel
            eyebrow="Allocations"
            title={
              selectedInputCost
                ? selectedInputCost.name || "Selected Input Cost"
                : "Select an Input Cost"
            }
            className="herdTimelinePanel"
          >
            {selectedInputCost ? (
              <>
                <form ref={extraForm} className="formGrid compactFormGrid herdEventForm" onSubmit={saveExtra}>
                  <FormField label="Target Type">
                    <select
                      value={allocationForm.targetType}
                      onChange={(event) => {
                        updateAllocationField("targetType", event.target.value);
                        updateAllocationField("targetId", "");
                      }}
                    >
                      <option value={HERD_ALLOCATION_TARGET_TYPES.GROUP}>Group / Lot</option>
                      <option value={HERD_ALLOCATION_TARGET_TYPES.ANIMAL}>Animal</option>
                    </select>
                  </FormField>

                  <FormField label="Allocate To">
                    <select
                      value={allocationForm.targetId}
                      onChange={(event) => updateAllocationField("targetId", event.target.value)}
                    >
                      <option value="">Select target</option>
                      {allocationTargetOptions
                        .filter((target) => target.type === allocationForm.targetType)
                        .map((target) => (
                          <option key={`${target.type}-${target.id}`} value={target.id}>
                            {target.label}
                          </option>
                        ))}
                    </select>
                  </FormField>

                  <FormField label={`Quantity Used${inputCostForm.unit ? ` (${inputCostForm.unit})` : ""}`}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={allocationForm.quantityUsed}
                      onChange={(event) => updateAllocationField("quantityUsed", event.target.value)}
                      onBlur={(event) =>
                        updateAllocationField("quantityUsed", cleanNumber(event.target.value, 2))
                      }
                      placeholder="Optional"
                    />
                  </FormField>

                  <FormField label="Dollar Amount">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={allocationForm.amount}
                      onChange={(event) => updateAllocationField("amount", event.target.value)}
                      onBlur={(event) =>
                        updateAllocationField("amount", cleanCurrency(event.target.value))
                      }
                      placeholder="0.00"
                    />
                  </FormField>

                  <FormField label="Allocation Date">
                    <input
                      type="date"
                      value={allocationForm.allocationDate}
                      onChange={(event) => updateAllocationField("allocationDate", event.target.value)}
                    />
                  </FormField>

                  <FormField label="Notes" fullWidth>
                    <textarea
                      value={allocationForm.notes}
                      onChange={(event) => updateAllocationField("notes", event.target.value)}
                      placeholder="Which batch received it, ration notes, or usage details..."
                    />
                  </FormField>

                  <div className="fullSpan herdEventActions">
                    <button className={`primaryButton compactPrimary ${extraDirty ? "dirtySaveButton" : ""}`} type="submit">
                      <Plus size={15} />
                      Add Allocation
                    </button>
                  </div>
                </form>

                <div className="herdTimelineList">
                  {selectedInputCost.allocations?.length ? (
                    <RecordList
                      records={selectedInputCost.allocations}
                      getRecordId={(allocation) => allocation.id}
                      getTitle={(allocation) => getAllocationTargetLabel(allocation)}
                      getSubtitle={(allocation) =>
                        [
                          allocation.allocationDate ? formatDate(allocation.allocationDate) : "No date",
                          allocation.quantityUsed ? `${allocation.quantityUsed} ${selectedInputCost.unit}` : ""
                        ]
                          .filter(Boolean)
                          .join(" • ")
                      }
                      getMeta={(allocation) => [
                        { label: "Amount", value: money(allocation.amount) },
                        { label: "Type", value: allocation.targetType === HERD_ALLOCATION_TARGET_TYPES.ANIMAL ? "Animal" : "Group / Lot" },
                        { label: "Note", value: allocation.notes || "" }
                      ]}
                      renderStatus={(allocation) => (
                        <StatusPill label={money(allocation.amount)} variant="info" />
                      )}
                      renderActions={(allocation) => (
                        <div className="itemActions">
                          <button
                            type="button"
                            aria-label="Delete allocation"
                            onClick={() =>
                              requestDeleteAllocation(
                                allocation.id,
                                getAllocationTargetLabel(allocation)
                              )
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    />
                  ) : (
                    <EmptyState
                      icon={DollarSign}
                      title="No allocations yet"
                      message="Allocate this shared input cost to one or more groups, lots, or individual animals."
                    />
                  )}
                </div>
              </>
            ) : (
              <EmptyState
                icon={DollarSign}
                title="Select an input cost"
                message="Select or save a cost pool before adding allocations."
              />
            )}
          </WorkspacePanel>
        </section>
      ) : (
      <section className="herdWorkspaceGrid compactWorkspace">
        {activeView === "animals" ? (
          <WorkspacePanel
            eyebrow="Animal Record"
            title={selectedAnimalId ? "Edit Animal" : "Add Animal"}
            className="herdAnimalPanel"
            actions={selectedAnimal ? [{
              label: "Timeline",
              icon: History,
              className: "herdJump",
              variant: "secondary",
              onClick: jumpToHistory
            }] : []}
          >
            <form className="formGrid compactFormGrid" onSubmit={saveAnimal}>
              <FormField label="Tag ID">
                <input
                  value={animalForm.tagId}
                  onChange={(event) => updateAnimalField("tagId", event.target.value)}
                  placeholder="e.g., 104"
                />
              </FormField>

              <FormField label="Tag Type">
                <select
                  value={animalForm.tagType}
                  onChange={(event) => updateAnimalField("tagType", event.target.value)}
                >
                  {HERD_TAG_TYPE_OPTIONS.map((tagType) => (
                    <option key={tagType} value={tagType}>
                      {tagType}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Name">
                <input
                  value={animalForm.name}
                  onChange={(event) => updateAnimalField("name", event.target.value)}
                  placeholder="Optional"
                />
              </FormField>

              <FormField label="Species">
                <select
                  value={animalForm.species}
                  onChange={(event) => updateAnimalField("species", event.target.value)}
                >
                  {HERD_SPECIES_OPTIONS.map((species) => (
                    <option key={species} value={species}>
                      {species}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Breed">
                <input
                  value={animalForm.breed}
                  onChange={(event) => updateAnimalField("breed", event.target.value)}
                  placeholder="e.g., Angus"
                />
              </FormField>

              <FormField label="Registration #">
                <input
                  value={animalForm.registrationNumber}
                  onChange={(event) =>
                    updateAnimalField("registrationNumber", event.target.value)
                  }
                  placeholder="Registry number"
                />
              </FormField>

              <FormField label="Tattoo / Permanent ID">
                <input
                  value={animalForm.tattooId}
                  onChange={(event) => updateAnimalField("tattooId", event.target.value)}
                  placeholder="Tattoo, brand, or permanent ID"
                />
              </FormField>

              <FormField label="Breeder">
                <input
                  value={animalForm.breederName}
                  onChange={(event) => updateAnimalField("breederName", event.target.value)}
                  placeholder="Farm, ranch, or breeder"
                />
              </FormField>

              <FormField label="Bloodline / Line">
                <input
                  value={animalForm.bloodline}
                  onChange={(event) => updateAnimalField("bloodline", event.target.value)}
                  placeholder="Family, strain, or line"
                />
              </FormField>

              <FormField label="Sex">
                <select
                  value={animalForm.sex}
                  onChange={(event) => updateAnimalField("sex", event.target.value)}
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Steer">Steer</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </FormField>

              <FormField label="Purpose">
                <select
                  value={animalForm.purpose}
                  onChange={(event) => updateAnimalField("purpose", event.target.value)}
                >
                  {HERD_PURPOSE_OPTIONS.map((purpose) => (
                    <option key={purpose} value={purpose}>
                      {purpose}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Group / Lot">
                <select
                  value={animalForm.groupId}
                  onChange={(event) => updateAnimalField("groupId", event.target.value)}
                >
                  <option value="">No group</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Dam / Mother">
                <select
                  value={animalForm.damId}
                  onChange={(event) =>
                    updateAnimalParentField("damId", "damName", event.target.value)
                  }
                >
                  <option value="">Outside / untracked dam</option>
                  {parentAnimalOptions.map((animal) => (
                    <option key={animal.id} value={animal.id}>
                      {getAnimalOptionLabel(animal)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Dam Name / ID">
                <input
                  value={animalForm.damName}
                  onChange={(event) => updateAnimalField("damName", event.target.value)}
                  placeholder="Known dam, tag, or registration"
                />
              </FormField>

              <FormField label="Dam Registration #">
                <input
                  value={animalForm.damRegistrationNumber}
                  onChange={(event) =>
                    updateAnimalField("damRegistrationNumber", event.target.value)
                  }
                  placeholder="Registry number"
                />
              </FormField>

              <FormField label="Dam Breed">
                <input
                  value={animalForm.damBreed}
                  onChange={(event) => updateAnimalField("damBreed", event.target.value)}
                  placeholder="Breed or cross"
                />
              </FormField>

              <FormField label="Dam Tattoo / ID">
                <input
                  value={animalForm.damTattooId}
                  onChange={(event) => updateAnimalField("damTattooId", event.target.value)}
                  placeholder="Tattoo, brand, or permanent ID"
                />
              </FormField>

              <FormField label="Dam Notes">
                <input
                  value={animalForm.damNotes}
                  onChange={(event) => updateAnimalField("damNotes", event.target.value)}
                  placeholder="Outside dam notes"
                />
              </FormField>

              <FormField label="Sire / Father">
                <select
                  value={animalForm.sireId}
                  onChange={(event) =>
                    updateAnimalParentField("sireId", "sireName", event.target.value)
                  }
                >
                  <option value="">Outside / untracked sire</option>
                  {parentAnimalOptions.map((animal) => (
                    <option key={animal.id} value={animal.id}>
                      {getAnimalOptionLabel(animal)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Sire Name / ID">
                <input
                  value={animalForm.sireName}
                  onChange={(event) => updateAnimalField("sireName", event.target.value)}
                  placeholder="Known sire, tag, or registration"
                />
              </FormField>

              <FormField label="Sire Registration #">
                <input
                  value={animalForm.sireRegistrationNumber}
                  onChange={(event) =>
                    updateAnimalField("sireRegistrationNumber", event.target.value)
                  }
                  placeholder="Registry number"
                />
              </FormField>

              <FormField label="Sire Breed">
                <input
                  value={animalForm.sireBreed}
                  onChange={(event) => updateAnimalField("sireBreed", event.target.value)}
                  placeholder="Breed or cross"
                />
              </FormField>

              <FormField label="Sire Tattoo / ID">
                <input
                  value={animalForm.sireTattooId}
                  onChange={(event) => updateAnimalField("sireTattooId", event.target.value)}
                  placeholder="Tattoo, brand, or permanent ID"
                />
              </FormField>

              <FormField label="Sire Notes">
                <input
                  value={animalForm.sireNotes}
                  onChange={(event) => updateAnimalField("sireNotes", event.target.value)}
                  placeholder="Outside sire notes"
                />
              </FormField>

              <FormField label="Source">
                <select
                  value={animalForm.source}
                  onChange={(event) => updateAnimalField("source", event.target.value)}
                >
                  {HERD_SOURCE_OPTIONS.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Status">
                <select
                  value={animalForm.status}
                  onChange={(event) => updateAnimalField("status", event.target.value)}
                >
                  {HERD_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Birth Date">
                <input
                  type="date"
                  value={animalForm.birthDate}
                  onChange={(event) => updateAnimalField("birthDate", event.target.value)}
                />
              </FormField>

              <FormField label="Purchase Date">
                <input
                  type="date"
                  value={animalForm.purchaseDate}
                  onChange={(event) => updateAnimalField("purchaseDate", event.target.value)}
                />
              </FormField>

              <FormField label="Acquisition Weight">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={animalForm.acquisitionWeight}
                  onChange={(event) =>
                    updateAnimalField("acquisitionWeight", event.target.value)
                  }
                  onBlur={(event) =>
                    updateAnimalField(
                      "acquisitionWeight",
                      cleanNumber(event.target.value, 2)
                    )
                  }
                  placeholder="lb"
                />
              </FormField>

              <FormField label="Current Weight">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={animalForm.currentWeight}
                  onChange={(event) =>
                    updateAnimalField("currentWeight", event.target.value)
                  }
                  onBlur={(event) =>
                    updateAnimalField("currentWeight", cleanNumber(event.target.value, 2))
                  }
                  placeholder="lb"
                />
              </FormField>

              <FormField label="Last Weight Date">
                <input
                  type="date"
                  value={animalForm.lastWeightDate}
                  onChange={(event) =>
                    updateAnimalField("lastWeightDate", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Projected Processing Date">
                <input
                  type="date"
                  value={animalForm.projectedProcessingDate}
                  onChange={(event) =>
                    updateAnimalField("projectedProcessingDate", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Withdrawal Date">
                <input
                  type="date"
                  value={animalForm.withdrawalDate}
                  onChange={(event) =>
                    updateAnimalField("withdrawalDate", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Location / Pasture">
                <input
                  value={animalForm.location}
                  onChange={(event) => updateAnimalField("location", event.target.value)}
                  placeholder="Pasture, pen, barn, etc."
                />
              </FormField>

              <FormField label="Purchase Cost">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={animalForm.purchaseCost}
                  onChange={(event) =>
                    updateAnimalField("purchaseCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateAnimalField("purchaseCost", cleanCurrency(event.target.value))
                  }
                  placeholder="0.00"
                />
              </FormField>

              <FormField label="Estimated Value">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={animalForm.estimatedValue}
                  onChange={(event) =>
                    updateAnimalField("estimatedValue", event.target.value)
                  }
                  onBlur={(event) =>
                    updateAnimalField("estimatedValue", cleanCurrency(event.target.value))
                  }
                  placeholder="0.00"
                />
              </FormField>

              <div className="livestockCalculatedField">
                <span>Current Cost Basis</span>
                <strong>{money(calculateAnimalCostBasis(animalForm, inputCosts))}</strong>
              </div>

              <FormField label="Notes" fullWidth>
                <textarea
                  value={animalForm.notes}
                  onChange={(event) => updateAnimalField("notes", event.target.value)}
                  placeholder="Animal history, temperament, health notes, breeding notes, or processing plans..."
                />
              </FormField>

              <div className="fullSpan herdEditorActions">
                <SaveButton
                  dirty={animalDirty}
                  saving={animalSaving}
                  saved={animalSaved}
                  error={animalSaveError}
                  label="Save Animal"
                  dirtyLabel="Save Changes"
                  onClick={saveAnimal}
                />

                {selectedAnimal && !dirty && selectedAnimal.status !== "Ready for Processing" ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={() => markAnimalReady(selectedAnimal).catch(() => false)}
                  >
                    <CalendarDays size={15} />
                    Ready for Butcher Board
                  </button>
                ) : null}
              </div>
            </form>
          </WorkspacePanel>
        ) : (
          <WorkspacePanel
            eyebrow="Group / Lot Record"
            title={selectedGroupId ? "Edit Group" : "Add Group"}
            className="herdAnimalPanel"
            actions={selectedGroup ? [{
              label: "Timeline",
              icon: History,
              className: "herdJump",
              variant: "secondary",
              onClick: jumpToHistory
            }] : []}
          >
            <form className="formGrid compactFormGrid" onSubmit={saveGroup}>
              <FormField label="Group / Lot Name">
                <input
                  value={groupForm.name}
                  onChange={(event) => updateGroupField("name", event.target.value)}
                  placeholder="e.g., 2026 Feeder Steers"
                />
              </FormField>

              <FormField label="Species">
                <select
                  value={groupForm.species}
                  onChange={(event) => updateGroupField("species", event.target.value)}
                >
                  {HERD_SPECIES_OPTIONS.map((species) => (
                    <option key={species} value={species}>
                      {species}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Purpose">
                <select
                  value={groupForm.purpose}
                  onChange={(event) => updateGroupField("purpose", event.target.value)}
                >
                  {HERD_PURPOSE_OPTIONS.map((purpose) => (
                    <option key={purpose} value={purpose}>
                      {purpose}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Status">
                <select
                  value={groupForm.status}
                  onChange={(event) => updateGroupField("status", event.target.value)}
                >
                  {HERD_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Start Date">
                <input
                  type="date"
                  value={groupForm.startDate}
                  onChange={(event) => updateGroupField("startDate", event.target.value)}
                />
              </FormField>

              <FormField label="Projected Processing Date">
                <input
                  type="date"
                  value={groupForm.projectedProcessingDate}
                  onChange={(event) =>
                    updateGroupField("projectedProcessingDate", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Starting Count">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={groupForm.startingCount}
                  onChange={(event) =>
                    updateGroupField("startingCount", event.target.value)
                  }
                  onBlur={(event) =>
                    updateGroupField("startingCount", cleanWholeNumber(event.target.value))
                  }
                  placeholder="e.g., 25"
                />
              </FormField>

              <FormField label="Current Count">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={groupForm.currentCount}
                  onChange={(event) =>
                    updateGroupField("currentCount", event.target.value)
                  }
                  onBlur={(event) =>
                    updateGroupField("currentCount", cleanWholeNumber(event.target.value))
                  }
                  placeholder="e.g., 25"
                />
              </FormField>

              <FormField label="Location / Pasture">
                <input
                  value={groupForm.location}
                  onChange={(event) => updateGroupField("location", event.target.value)}
                  placeholder="Pasture, pen, barn, etc."
                />
              </FormField>

              <FormField label="Purchase Cost">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={groupForm.purchaseCost}
                  onChange={(event) =>
                    updateGroupField("purchaseCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateGroupField("purchaseCost", cleanCurrency(event.target.value))
                  }
                  placeholder="0.00"
                />
              </FormField>

              <FormField label="Estimated Value">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={groupForm.estimatedValue}
                  onChange={(event) =>
                    updateGroupField("estimatedValue", event.target.value)
                  }
                  onBlur={(event) =>
                    updateGroupField("estimatedValue", cleanCurrency(event.target.value))
                  }
                  placeholder="0.00"
                />
              </FormField>

              <div className="livestockCalculatedField">
                <span>Current Cost Basis</span>
                <strong>{money(calculateGroupCostBasis(groupForm, inputCosts))}</strong>
              </div>

              <FormField label="Notes" fullWidth>
                <textarea
                  value={groupForm.notes}
                  onChange={(event) => updateGroupField("notes", event.target.value)}
                  placeholder="Group feed plan, pasture notes, health notes, losses, or processing plans..."
                />
              </FormField>

              <div className="fullSpan herdEditorActions">
                <SaveButton
                  dirty={groupDirty}
                  saving={groupSaving}
                  saved={groupSaved}
                  error={groupSaveError}
                  label="Save Group"
                  dirtyLabel="Save Changes"
                  onClick={saveGroup}
                />

                {selectedGroup && !dirty && selectedGroup.status !== "Ready for Processing" ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={() => markGroupReady(selectedGroup).catch(() => false)}
                  >
                    <CalendarDays size={15} />
                    Ready for Butcher Board
                  </button>
                ) : null}
              </div>
            </form>
          </WorkspacePanel>
        )}

        <WorkspacePanel
          eyebrow="Timeline"
          title={
            activeView === "animals"
              ? selectedAnimal
                ? getDisplayName(selectedAnimal)
                : "Select an Animal"
              : selectedGroup
                ? selectedGroup.name || "Selected Group"
                : "Select a Group"
          }
          className="herdTimelinePanel"
          description={activeView === "animals" ? selectedAnimal?.location : selectedGroup?.location}

        >
          {(activeView === "animals" && selectedAnimal) ||
          (activeView === "groups" && selectedGroup) ? (
            <>
              <form
                ref={extraForm} className="formGrid compactFormGrid herdEventForm"
                onSubmit={saveExtra}
              >
                <FormField label="Event Type">
                  <select
                    value={eventForm.type}
                    onChange={(event) => updateEventField("type", event.target.value)}
                  >
                    {HERD_EVENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Date">
                  <input
                    type="date"
                    value={eventForm.date}
                    onChange={(event) => updateEventField("date", event.target.value)}
                  />
                </FormField>

                <FormField label="Cost">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={eventForm.cost}
                    onChange={(event) => updateEventField("cost", event.target.value)}
                    onBlur={(event) =>
                      updateEventField("cost", cleanCurrency(event.target.value))
                    }
                    placeholder="0.00"
                  />
                </FormField>

                {activeView === "animals" ? (
                  <FormField label="Weight">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={eventForm.weight}
                      onChange={(event) =>
                        updateEventField("weight", event.target.value)
                      }
                      onBlur={(event) =>
                        updateEventField("weight", cleanNumber(event.target.value, 2))
                      }
                      placeholder="lb"
                    />
                  </FormField>
                ) : null}

                {renderEventExtraFields()}

                <FormField label="Description" fullWidth>
                  <textarea
                    value={eventForm.description}
                    onChange={(event) =>
                      updateEventField("description", event.target.value)
                    }
                    placeholder="Add feed notes, treatment details, weight notes, pasture movement, sale notes, or general history..."
                  />
                </FormField>

                <div className="fullSpan herdEventActions">
                  <button className={`primaryButton compactPrimary ${extraDirty ? "dirtySaveButton" : ""}`} type="submit">
                    <Plus size={15} />
                    Add Event
                  </button>
                </div>
              </form>

              {currentInputAllocations.length ? (
                <div className="herdTimelineList">
                  <div className="sectionHeader compactSectionHeader">
                    <div>
                      <p className="eyebrowText">Enterprise Inputs</p>
                      <h4>Allocated Input Costs</h4>
                    </div>
                  </div>

                  <RecordList
                    records={currentInputAllocations}
                    getRecordId={(allocation) => `${allocation.inputCostId}-${allocation.id}`}
                    getTitle={(allocation) => allocation.inputCostName || "Input Cost"}
                    getSubtitle={(allocation) =>
                      [
                        allocation.inputCostCategory,
                        allocation.allocationDate ? formatDate(allocation.allocationDate) : "",
                        allocation.quantityUsed ? `${allocation.quantityUsed} ${allocation.inputCostUnit}` : ""
                      ]
                        .filter(Boolean)
                        .join(" • ")
                    }
                    getMeta={(allocation) => [
                      { label: "Allocated", value: money(allocation.amount) },
                      { label: "Note", value: allocation.notes || "" }
                    ]}
                    renderStatus={(allocation) => (
                      <StatusPill label={money(allocation.amount)} variant="info" />
                    )}
                  />
                </div>
              ) : null}

              {activeView === "animals" && selectedAnimal ? (
                <div className="herdTimelineList">
                  <div className="sectionHeader compactSectionHeader">
                    <div>
                      <p className="eyebrowText">Pedigree</p>
                      <h4>Offspring</h4>
                    </div>
                  </div>

                  {selectedAnimalOffspring.length ? (
                    <RecordList
                      records={selectedAnimalOffspring}
                      selectedRecordId=""
                      onRecordClick={editAnimal}
                      emptyMessage="No offspring recorded."
                      getTitle={(animal) => animal.tagId || animal.name || "Unnamed Animal"}
                      getSubtitle={(animal) =>
                        [animal.species, animal.breed, animal.birthDate ? `Born ${formatDate(animal.birthDate)}` : ""]
                          .filter(Boolean)
                          .join(" • ")
                      }
                      getMeta={(animal) => [
                        { label: "Dam", value: getParentDisplayName(animal.damId, animal.damName, animals) },
                        { label: "Sire", value: getParentDisplayName(animal.sireId, animal.sireName, animals) }
                      ]}
                    />
                  ) : (
                    <EmptyState
                      title="No offspring recorded"
                      message="When another animal lists this record as dam or sire, it will appear here automatically."
                    />
                  )}
                </div>
              ) : null}

              <div className="herdTimelineList">
                {currentTimeline.length ? (
                  <RecordList
                    records={currentTimeline}
                    getRecordId={(event) => event.id}
                    getTitle={timelineTitle}
                    getSubtitle={timelineSubtitle}
                    getMeta={(event) => [
                      {
                        label: "Medication",
                        value: event.medication || ""
                      },
                      {
                        label: "Feed",
                        value: event.feedType || ""
                      },
                      {
                        label: "Buyer",
                        value: event.buyer || ""
                      },
                      {
                        label: "Location",
                        value: event.location || ""
                      },
                      {
                        label: "Note",
                        value: event.description || "No description added."
                      }
                    ]}
                    renderStatus={(event) => (
                      <StatusPill label={event.type || "Event"} variant="info" />
                    )}
                    renderActions={(event) => (
                      <div className="itemActions">
                        <button
                          type="button"
                          aria-label="Delete timeline event"
                          onClick={() => requestDeleteEvent(event.id, event.type)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  />
                ) : (
                  <EmptyState
                    icon={History}
                    title="No timeline events yet"
                    message="Add feed costs, weight checks, health treatments, pasture moves, sales, or notes."
                  />
                )}
              </div>
            </>
          ) : (
            <EmptyState
              icon={History}
              title={
                activeView === "animals" ? "Select an animal" : "Select a group"
              }
              message="Select or save a record to begin tracking timeline events."
            />
          )}
        </WorkspacePanel>
      </section>

      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === "animal"
            ? "Delete Animal?"
            : deleteTarget?.type === "group"
              ? "Delete Group?"
              : deleteTarget?.type === "inputCost"
                ? "Delete Input Cost?"
                : deleteTarget?.type === "inputAllocation"
                  ? "Delete Allocation?"
                  : "Delete Event?"
        }
        message={deleteTarget?.message || "This action cannot be undone."}
        confirmLabel="Delete"
        confirmVariant="danger"
        cancelLabel="Cancel"
        onConfirm={() => confirmDelete().catch(() => setDeleteTarget(null))}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast
        open={Boolean(toast)}
        variant={toast?.variant}
        title={toast?.title}
        message={toast?.message}
        onClose={() => setToast(null)}
      />

      <ModuleWalkthrough
        result={animalSaved || groupSaved ? "Herd record saved" : ""}
        isOpen={showGuide}
        moduleKey="herd-tracker"
        title="How to Use Herd Tracker"
        onClose={() => setShowGuide(false)}
      >
        <HerdTrackerGuideContent />
      </ModuleWalkthrough>
    </div>
  );
}
