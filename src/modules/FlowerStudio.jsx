import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  ClipboardCheck,
  Copy,
  Edit3,
  Flower2,
  HelpCircle,
  Image as ImageIcon,
  Library,
  MapPin,
  PackageCheck,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X
} from "lucide-react";

import { useAuth } from "../AuthContext.jsx";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import FlowerStudioGuideContent from "../components/FlowerStudioGuideContent.jsx";
import StatCard from "../components/StatCard.jsx";
import { addQuantityToMatchedInventoryItem } from "../services/inventoryService.js";
import { arrangementPhotoPath, refreshArrangementPhoto, uploadFlowerStudioImage } from "../services/flowerStudioImageService.js";
import { getZoneFromZip } from "../data/zipZoneLookup.js";
import { getFlowersForZone, usdaZones } from "../data/flowerZoneLibrary.js";
import { getFlowerVisualByName } from "../data/flowerVisualDatabase.js";
import { FLOWER_STUDIO_STYLE } from "../data/flowerStudioStyle.js";
import {
  createFlowerArrangement,
  createFlowerContainer,
  createFlowerItem,
  createFlowerProductionLog,
  deleteFlowerArrangement,
  deleteFlowerContainer,
  deleteFlowerItem,
  deleteFlowerProductionLog,
  getFlowerArrangements,
  getFlowerContainers,
  getFlowerItems,
  getFlowerProductionLogs,
  updateFlowerArrangement,
  updateFlowerContainer,
  updateFlowerItem,
  updateFlowerProductionLog
} from "../services/flowerStudioService.js";

const flowerCategories = [
  "Focal",
  "Secondary Focal",
  "Filler",
  "Greenery",
  "Spike",
  "Texture",
  "Vine",
  "Woody / Branch",
  "Grass",
  "Dried",
  "Seasonal / Novelty",
  "Packaging",
  "Other"
];

const commonContainerTypes = [
  "Clear Glass Vase",
  "Ceramic Vase",
  "Bud Vase",
  "Mason Jar",
  "Paper Wrapper",
  "Kraft Sleeve",
  "Bouquet Bag",
  "Market Bucket",
  "Compote Bowl",
  "Floral Foam Container",
  "Other"
];

const emptyFlower = {
  name: "",
  category: "Focal",
  color: "",
  bloomSeason: "",
  useType: "",
  difficulty: "",
  stemCost: "",
  inventoryCount: "",
  notes: "",
  source: "Manual",
  zone: "",
  imageUrl: "",
  imageSource: ""
};

const emptyContainer = {
  name: "",
  type: "Clear Glass Vase",
  unitCost: "",
  inventoryCount: "",
  notes: ""
};

const emptyArrangement = {
  name: "",
  category: "Market Bouquet",
  description: "",
  retailPrice: "",
  wholesalePrice: "",
  packagingCost: "",
  containerId: "",
  containerName: "",
  containerCost: "",
  imageUrl: "",
  imageSource: "",
  imagePath: "",
  listInProductDirectory: true,
  stems: []
};

const emptyProduction = {
  arrangementId: "",
  productionDate: "",
  quantity: "",
  eventName: "",
  customerName: "",
  notes: ""
};

function changed(form, baseline) {
  const key = value => JSON.stringify(value, (_, field) => typeof field === "number" ? String(field) : field);
  return key(form) !== key(baseline);
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function money(value) {
  return `$${toNumber(value).toFixed(2)}`;
}

function cleanMoney(value) {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "";
}

function blankStemLine() {
  return {
    id: makeId("stem"),
    flowerId: "",
    flowerName: "",
    stemsPerArrangement: ""
  };
}

function getFlowerImage(flower) {
  if (flower?.imageUrl) {
    return {
      path: flower.imageUrl,
      alt: `${flower.name} uploaded image`,
      source: flower.imageSource || "uploaded"
    };
  }

  return getFlowerVisualByName(flower?.name);
}

export default function FlowerStudio() {
  const { user, loginWithGoogle } = useAuth();
  const { isDirty: hasUnsavedChanges, markUnsaved, markSaved } =
    useUnsavedChanges();

  const [flowers, setFlowers] = useState([]);
  const [containers, setContainers] = useState([]);
  const [arrangements, setArrangements] = useState([]);
  const [logs, setLogs] = useState([]);

  const [flowerOpen, setFlowerOpen] = useState(false);
  const [flowerForm, setFlowerForm] = useState(emptyFlower);
  const [editingFlowerId, setEditingFlowerId] = useState(null);
  const [uploadingFlowerImage, setUploadingFlowerImage] = useState(false);

  const [containerForm, setContainerForm] = useState(emptyContainer);
  const [editingContainerId, setEditingContainerId] = useState(null);

  const [arrangementForm, setArrangementForm] = useState(emptyArrangement);
  const [editingArrangementId, setEditingArrangementId] = useState(null);
  const [uploadingArrangementImage, setUploadingArrangementImage] = useState(false);

  const [productionForm, setProductionForm] = useState(emptyProduction);
  const [editingProductionLogId, setEditingProductionLogId] = useState(null);

  const [zipInput, setZipInput] = useState("");
  const [selectedZone, setSelectedZone] = useState("");
  const [zoneError, setZoneError] = useState("");
  const [selectedLibraryFlowers, setSelectedLibraryFlowers] = useState([]);
  const [previewFlowerVisual, setPreviewFlowerVisual] = useState(null);
  const [photoRetries, setPhotoRetries] = useState({});
  function photoKey(item) {
    return JSON.stringify([user?.uid, item.imageUrl || "", item.imagePath || ""]);
  }

  function photoUrl(item) {
    const retry = photoRetries[photoKey(item)];
    return retry ?? (item.imageUrl || "");
  }

  async function retryPhoto(item) {
    const key = photoKey(item);
    const update = url => setPhotoRetries(prev => ({ ...prev, [key]: url }));
    const tried = photoRetries[key] !== undefined;
    update("");
    if (tried) return;
    const fresh = await refreshArrangementPhoto(user?.uid, item).catch(() => "");
    if (fresh) update(fresh);
  }

  const [previewArrangementImage, setPreviewArrangementImage] = useState(null);
  const [generatedArrangementPrompt, setGeneratedArrangementPrompt] = useState("");
  const [promptCopied, setPromptCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("success");
  const [loading, setLoading] = useState(false);
  const [savingInventory, setSavingInventory] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  function showStatus(message, type = "success") {
    setStatusMessage(message);
    setStatusType(type);
  }

  const [view, setView] = useState("Arrangements");
  const [pantry, setPantry] = useState("Flowers");
  const [saving, setSaving] = useState(false);
  const [savedFlower, setSavedFlower] = useState(emptyFlower);
  const [savedContainer, setSavedContainer] = useState(emptyContainer);
  const [savedArrangement, setSavedArrangement] = useState(emptyArrangement);
  const [savedProduction, setSavedProduction] = useState(emptyProduction);
  const pendingSave = useRef(null);
  const busy = saving || uploadingFlowerImage || uploadingArrangementImage || savingInventory;
  const flowerDirty = changed(flowerForm, savedFlower);
  const containerDirty = changed(containerForm, savedContainer);
  const arrangementDirty = changed(arrangementForm, savedArrangement);
  // The arrangement and quantity alone are also used for estimates.
  const productionDirty = Boolean(editingProductionLogId || productionForm.productionDate ||
    productionForm.eventName || productionForm.customerName || productionForm.notes) &&
    changed(productionForm, savedProduction);
  const dirty = flowerDirty || containerDirty || arrangementDirty || productionDirty;

  function openView(next, supply) {
    if (supply) setPantry(supply);
    setView(next);
    window.scrollTo(0, 0);
  }

  function newArrangement() {
    if (busy || (arrangementDirty && !window.confirm("Discard this arrangement draft?"))) return;
    setEditingArrangementId(null);
    setArrangementForm(emptyArrangement);
    setSavedArrangement(emptyArrangement);
    openView("Build & Price");
  }

  useEffect(() => {
    pendingSave.current = async () => {
      if (busy) return false;
      if (flowerDirty && !await saveFlower()) return false;
      if (containerDirty && !await saveContainer()) return false;
      if (arrangementDirty && !await saveArrangement()) return false;
      if (productionDirty && !await saveProductionLog()) return false;
      return true;
    };
  });
  useEffect(() => {
    if (dirty) markUnsaved({ source: "Flower Studio", onSave: () => pendingSave.current() });
    else if (hasUnsavedChanges) markSaved();
  }, [dirty, hasUnsavedChanges, markSaved, markUnsaved]);

  async function loadData() {
    if (!user) return;

    setLoading(true);

    try {
      const [savedFlowers, savedContainers, savedArrangements, savedLogs] =
        await Promise.all([
          getFlowerItems(user.uid),
          getFlowerContainers(user.uid),
          getFlowerArrangements(user.uid),
          getFlowerProductionLogs(user.uid)
        ]);

      setFlowers(savedFlowers);
      setContainers(savedContainers);
      setArrangements(savedArrangements);
      for (const item of savedArrangements) {
        if (!item.imageUrl && item.imagePath) {
          refreshArrangementPhoto(user.uid, item).then(url => {
            if (url) setPhotoRetries(prev => ({ ...prev, [photoKey(item)]: url }));
          }).catch(() => {});
        }
      }
      setLogs(savedLogs);
    } catch (error) {
      console.error(error);
      showStatus("Could not load Flower Studio data.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadData();
    } else {
      setFlowers([]);
      setContainers([]);
      setArrangements([]);
      setLogs([]);
    }
  }, [user]);

  useEffect(() => {
    if (!statusMessage) return;

    const timer = window.setTimeout(() => setStatusMessage(""), 3000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    if (!promptCopied) return;

    const timer = window.setTimeout(() => setPromptCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [promptCopied]);


  const zoneFlowers = useMemo(
    () => getFlowersForZone(selectedZone),
    [selectedZone]
  );

  useEffect(() => {
    if (!selectedZone) {
      setSelectedLibraryFlowers([]);
      return;
    }

    setSelectedLibraryFlowers(
      getFlowersForZone(selectedZone).map((flower) => flower.name)
    );
  }, [selectedZone]);

  const allZoneFlowersSelected =
    zoneFlowers.length > 0 &&
    zoneFlowers.every((flower) => selectedLibraryFlowers.includes(flower.name));

  const selectedArrangement = useMemo(() => {
    return (
      arrangements.find((item) => item.id === productionForm.arrangementId) ||
      null
    );
  }, [arrangements, productionForm.arrangementId]);

  const selectedContainer = useMemo(() => {
    return (
      containers.find((item) => item.id === arrangementForm.containerId) ||
      null
    );
  }, [containers, arrangementForm.containerId]);

  const arrangementStemCost = useMemo(() => {
    return (arrangementForm.stems || []).reduce((sum, line) => {
      const flower = flowers.find((item) => item.id === line.flowerId);
      return sum + toNumber(flower?.stemCost) * toNumber(line.stemsPerArrangement);
    }, 0);
  }, [arrangementForm.stems, flowers]);

  const arrangementContainerCost = selectedContainer
    ? toNumber(selectedContainer.unitCost)
    : toNumber(arrangementForm.containerCost);

  const arrangementCost = useMemo(() => {
    return (
      arrangementStemCost +
      toNumber(arrangementForm.packagingCost) +
      arrangementContainerCost
    );
  }, [arrangementStemCost, arrangementForm.packagingCost, arrangementContainerCost]);

  const productionSummary = useMemo(() => {
    if (!selectedArrangement) {
      return {
        quantity: 0,
        totalStems: 0,
        stemsCost: 0,
        packagingCost: 0,
        containerCost: 0,
        cost: 0,
        revenue: 0,
        profit: 0,
        stemLines: []
      };
    }

    const quantity = toNumber(productionForm.quantity);
    const stemLines = (selectedArrangement.stems || []).map((line) => {
      const totalNeeded = quantity * toNumber(line.stemsPerArrangement);
      const flower = flowers.find((item) => item.id === line.flowerId);
      const cost = totalNeeded * toNumber(flower?.stemCost);

      return {
        ...line,
        totalNeeded,
        cost
      };
    });

    const stemsCost = stemLines.reduce((sum, line) => sum + line.cost, 0);
    const packagingCost = quantity * toNumber(selectedArrangement.packagingCost);
    const containerCost = quantity * toNumber(selectedArrangement.containerCost);
    const cost = stemsCost + packagingCost + containerCost;
    const revenue = quantity * toNumber(selectedArrangement.retailPrice);
    const profit = revenue - cost;

    return {
      quantity,
      totalStems: stemLines.reduce((sum, line) => sum + line.totalNeeded, 0),
      stemsCost,
      packagingCost,
      containerCost,
      cost,
      revenue,
      profit,
      stemLines
    };
  }, [selectedArrangement, productionForm.quantity, flowers]);

  const dashboardSummary = useMemo(() => {
    const finished = logs.reduce((sum, log) => sum + toNumber(log.quantity), 0);

    return {
      flowers: flowers.length,
      containers: containers.length,
      arrangements: arrangements.length,
      logs: logs.length,
      finished
    };
  }, [flowers, containers, arrangements, logs]);

  const filteredArrangements = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return arrangements.filter((item) => {
      if (!query) return true;

      return (
        item.name?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.containerName?.toLowerCase().includes(query) ||
        item.stems?.some(line => line.flowerName?.toLowerCase().includes(query))
      );
    });
  }, [arrangements, searchTerm]);

  async function detectZoneFromZip() {
    setZoneError("");

    try {
      const zone = await getZoneFromZip(zipInput);

      if (!zone) {
        setZoneError("No USDA zone found for that ZIP code.");
        return;
      }

      setSelectedZone(zone);
      showStatus(`Detected USDA Zone ${zone}.`);
    } catch (error) {
      console.error(error);
      setZoneError("Could not load the ZIP zone dataset.");
    }
  }

  function toggleLibraryFlower(name) {
    setSelectedLibraryFlowers((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name]
    );
  }

  function toggleAllLibraryFlowers() {
    const zoneFlowerNames = zoneFlowers.map((flower) => flower.name);
    const allSelected = zoneFlowerNames.every((name) =>
      selectedLibraryFlowers.includes(name)
    );

    setSelectedLibraryFlowers(allSelected ? [] : zoneFlowerNames);
  }

  function generateArrangementImagePrompt() {
    const stemLines = (arrangementForm.stems || [])
      .filter((line) => line.flowerName && toNumber(line.stemsPerArrangement) > 0)
      .map(
        (line) =>
          `- ${toNumber(line.stemsPerArrangement)} stems of ${line.flowerName}`
      )
      .join("\n");

    if (!stemLines) {
      showStatus("Add at least one stem line before generating a prompt.", "error");
      return;
    }

    const arrangementName =
      arrangementForm.name?.trim() || "Untitled Flower Studio Arrangement";

    const containerName =
      selectedContainer?.name ||
      arrangementForm.containerName ||
      "clear glass vase";

    const normalizedContainer = containerName.toLowerCase();

    const isWrappedBouquet =
      normalizedContainer.includes("wrapper") ||
      normalizedContainer.includes("wrap") ||
      normalizedContainer.includes("kraft") ||
      normalizedContainer.includes("paper") ||
      normalizedContainer.includes("sleeve") ||
      normalizedContainer.includes("bouquet bag");

    const containerInstruction = isWrappedBouquet
      ? `Show the arrangement as a compact farmers market wrapped bouquet in ${containerName}. The flowers should be gathered tightly together and wrapped in paper around the stems, like a real hand-tied market bouquet. The paper should form a cone-style wrap around the stems, not a freestanding container, vase, bowl, bucket, or base. The bottom should show gathered stems extending below the paper wrap, tied with twine, raffia, or simple string.`
      : `Show the arrangement as a compact farmers market floral arrangement displayed in a ${containerName}. The flowers should be arranged close together with a full, gathered market-bouquet look, not spaced far apart like a formal event centerpiece.`;

    const presentationInstruction = isWrappedBouquet
      ? `Important wrapper accuracy:
The kraft paper or paper wrapper must wrap around the bouquet stems. It should not become a pot, vase, bag, pedestal, or crumpled base. Do not show the bouquet sitting inside a paper container. Do not create a flat-bottom paper vessel. The bouquet should look hand-held or market-ready, with visible stems gathered below the wrap.`
      : `Important container accuracy:
The selected container should be visible and believable for the arrangement. The flowers should sit naturally inside the selected vessel while still looking compact, fresh, and market-ready.`;

    setPromptCopied(false);
    setGeneratedArrangementPrompt(`This prompt is designed to work best in ChatGPT image generation because it includes the Flower Studio visual style ID and full style definition.

Create a photorealistic botanical catalog image of a finished floral arrangement.

Use Flower Studio Style ID ${FLOWER_STUDIO_STYLE.id}:
${FLOWER_STUDIO_STYLE.description}

Arrangement name:
${arrangementName}

Container / presentation:
${containerName}

Stem recipe:
${stemLines}

${containerInstruction}

Overall arrangement style:
The flowers should be visually compact, clumped, and market-ready, like something sold at a farmers market flower stand. Keep the blooms close together with minimal empty space between stems. Avoid a wide, airy, spread-out wedding centerpiece look. The bouquet should feel full, gathered, practical, and saleable.

${presentationInstruction}

Strict recipe fidelity requirement:
Only include flowers, greenery, fillers, foliage, seed heads, grasses, or accent stems that are explicitly listed in the stem recipe above. Do not add extra filler, greenery, baby's breath, grasses, background stems, decorative accents, or any unlisted plant material. If the recipe looks sparse, leave it sparse, but arrange the listed stems close together.

Photorealism requirement:
The image must look like a real photograph taken with a camera, not an illustration, painting, cartoon, digital rendering, or dreamy AI image. Use natural window lighting, realistic shadows, true flower textures, realistic paper or container texture, and believable camera depth of field.

Square composition. No hands, no people, no extra props, no watermarks.`);
  }

  async function copyGeneratedPrompt() {
    if (!generatedArrangementPrompt) return;

    try {
      await navigator.clipboard.writeText(generatedArrangementPrompt);
      setPromptCopied(true);
      showStatus("Prompt copied.");
    } catch (error) {
      console.error(error);
      showStatus("Could not copy prompt. Select the text and copy manually.", "error");
    }
  }

  async function importSelectedFlowers() {
    if (!user || !selectedZone) return;

    const selected = zoneFlowers.filter((flower) =>
      selectedLibraryFlowers.includes(flower.name)
    );

    if (!selected.length) {
      showStatus("Select at least one flower to import.", "error");
      return;
    }

    const existingNames = new Set(
      flowers.map((flower) => flower.name.toLowerCase())
    );

    try {
      await Promise.all(
        selected
          .filter((flower) => !existingNames.has(flower.name.toLowerCase()))
          .map((flower) =>
            createFlowerItem(user.uid, {
              name: flower.name,
              category: flower.category,
              color: flower.colors,
              bloomSeason: flower.bloomSeason,
              useType: flower.useType,
              difficulty: flower.difficulty,
              notes: flower.notes,
              source: "Zone Library",
              zone: selectedZone
            })
          )
      );

      showStatus("Selected flowers imported.");
      setSelectedLibraryFlowers([]);
      setSelectedZone("");
      setZipInput("");
      setZoneError("");

      await loadData();

      openView("Flower Garden", "Flowers");
    } catch (error) {
      console.error(error);
      showStatus("Could not import flowers.", "error");
    }
  }

  function updateFlowerField(field, value) {
    setFlowerForm((current) => ({ ...current, [field]: value }));
  }

  async function handleFlowerImageUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !user) return;

    setUploadingFlowerImage(true);

    try {
      const imageUrl = await uploadFlowerStudioImage({
        userId: user.uid,
        file,
        folder: "flowers"
      });

      setFlowerForm((current) => ({
        ...current,
        imageUrl,
        imageSource: "uploaded"
      }));

      showStatus("Flower image uploaded.");
    } catch (error) {
      console.error(error);
      showStatus(error.message || "Could not upload flower image.", "error");
    } finally {
      setUploadingFlowerImage(false);
    }
  }

  function clearFlowerImage() {
    setFlowerForm((current) => ({
      ...current,
      imageUrl: "",
      imageSource: ""
    }));
  }

  async function saveFlower(event) {
    event?.preventDefault?.();
    if (busy) return false;
    if (!event) {
      setFlowerOpen(true);
      openView("Flower Garden", "Flowers");
    }

    if (!user) return;

    const cleanFlower = {
      ...flowerForm,
      name: flowerForm.name.trim(),
      stemCost: cleanMoney(flowerForm.stemCost),
      inventoryCount: toNumber(flowerForm.inventoryCount)
    };

    if (!cleanFlower.name) {
      showStatus("Flower name is required.", "error");
      return false;
    }

    setSaving(true);
    try {
      if (editingFlowerId) {
        await updateFlowerItem(user.uid, editingFlowerId, cleanFlower);
        showStatus("Flower updated.");
      } else {
        await createFlowerItem(user.uid, cleanFlower);
        showStatus("Flower saved.");
      }

      setSavedFlower(emptyFlower);
      setFlowerForm(emptyFlower);
      setFlowerOpen(false);
      setEditingFlowerId(null);
      await loadData();
      return true;
    } catch (error) {
      console.error(error);
      showStatus("Could not save flower.", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function editFlower(flower) {
    if (flowerDirty && !window.confirm("Replace your unsaved flower draft?")) return;
    setEditingFlowerId(flower.id);
    const draft = {
      name: flower.name || "",
      category: flower.category || "Focal",
      color: flower.color || "",
      bloomSeason: flower.bloomSeason || "",
      useType: flower.useType || "",
      difficulty: flower.difficulty || "",
      stemCost: cleanMoney(flower.stemCost),
      inventoryCount: flower.inventoryCount || "",
      notes: flower.notes || "",
      source: flower.source || "Manual",
      zone: flower.zone || "",
      imageUrl: flower.imageUrl || "",
      imageSource: flower.imageSource || ""
    };
    setSavedFlower(draft);
    setFlowerOpen(true);
    setFlowerForm(draft);
    openView("Flower Garden", "Flowers");
  }

  async function removeFlower(flowerId) {
    if (!user) return;

    if (editingFlowerId === flowerId) {
      showStatus("Close the current edit before deleting this flower.", "error");
      return;
    }
    if (!window.confirm("Delete this flower?")) return;
    try {
      await deleteFlowerItem(user.uid, flowerId);
      showStatus("Flower deleted.");
      await loadData();
    } catch (error) {
      console.error(error);
      showStatus("Could not delete flower.", "error");
    }
  }

  function updateContainerField(field, value) {
    setContainerForm((current) => ({ ...current, [field]: value }));
  }

  async function saveContainer(event) {
    event?.preventDefault?.();
    if (busy) return false;
    if (!event) openView("Flower Garden", "Containers");

    if (!user) return;

    const cleanContainer = {
      ...containerForm,
      name: containerForm.name.trim(),
      type: containerForm.type || "Other",
      unitCost: cleanMoney(containerForm.unitCost),
      inventoryCount: toNumber(containerForm.inventoryCount),
      notes: containerForm.notes.trim()
    };

    if (!cleanContainer.name) {
      showStatus("Container name is required.", "error");
      return false;
    }

    setSaving(true);
    try {
      if (editingContainerId) {
        await updateFlowerContainer(user.uid, editingContainerId, cleanContainer);
        showStatus("Container updated.");
      } else {
        await createFlowerContainer(user.uid, cleanContainer);
        showStatus("Container saved.");
      }

      setSavedContainer(emptyContainer);
      setContainerForm(emptyContainer);
      setEditingContainerId(null);
      await loadData();
      return true;
    } catch (error) {
      console.error(error);
      showStatus("Could not save container.", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function editContainer(container) {
    if (containerDirty && !window.confirm("Replace your unsaved container draft?")) return;
    setEditingContainerId(container.id);
    const draft = {
      name: container.name || "",
      type: container.type || "Other",
      unitCost: cleanMoney(container.unitCost),
      inventoryCount: container.inventoryCount || "",
      notes: container.notes || ""
    };
    setSavedContainer(draft);
    setContainerForm(draft);
    openView("Flower Garden", "Containers");
  }

  async function removeContainer(containerId) {
    if (!user) return;

    if (editingContainerId === containerId) {
      showStatus("Close the current edit before deleting this container.", "error");
      return;
    }
    if (!window.confirm("Delete this container?")) return;
    try {
      await deleteFlowerContainer(user.uid, containerId);
      showStatus("Container deleted.");
      await loadData();
    } catch (error) {
      console.error(error);
      showStatus("Could not delete container.", "error");
    }
  }

  function updateArrangementField(field, value) {
    setArrangementForm((current) => ({ ...current, [field]: value }));
  }

  function updateArrangementContainer(containerId) {

    const container = containers.find((item) => item.id === containerId);

    setArrangementForm((current) => ({
      ...current,
      containerId,
      containerName: container?.name || "",
      containerCost: container ? cleanMoney(container.unitCost) : ""
    }));
  }

  async function handleArrangementImageUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !user) return;

    setUploadingArrangementImage(true);

    try {
      const imageUrl = await uploadFlowerStudioImage({
        userId: user.uid,
        file,
        folder: "arrangements"
      });

      setArrangementForm((current) => ({
        ...current,
        imageUrl,
        imagePath: arrangementPhotoPath(user.uid, imageUrl),
        imageSource: "uploaded"
      }));

      showStatus("Arrangement image uploaded.");
    } catch (error) {
      console.error(error);
      showStatus(error.message || "Could not upload arrangement image.", "error");
    } finally {
      setUploadingArrangementImage(false);
    }
  }

  function clearArrangementImage() {
    setArrangementForm((current) => ({
      ...current,
      imageUrl: "",
      imagePath: "",
      imageSource: ""
    }));
  }

  function addStemLine() {
    setArrangementForm((current) => ({
      ...current,
      stems: [...(current.stems || []), blankStemLine()]
    }));
  }

  function updateStemLine(index, field, value) {

    setArrangementForm((current) => {
      const stems = [...(current.stems || [])];
      const nextLine = { ...stems[index], [field]: value };

      if (field === "flowerId") {
        const flower = flowers.find((item) => item.id === value);
        nextLine.flowerName = flower?.name || "";
      }

      stems[index] = nextLine;

      return { ...current, stems };
    });
  }

  function removeStemLine(index) {

    setArrangementForm((current) => ({
      ...current,
      stems: (current.stems || []).filter((_, lineIndex) => lineIndex !== index)
    }));
  }

  async function saveArrangement(event) {
    event?.preventDefault?.();
    if (busy) return false;
    if (!event) openView("Build & Price");

    if (!user) return;

    const activeContainer = containers.find(
      (item) => item.id === arrangementForm.containerId
    );

    const cleanArrangement = {
      name: arrangementForm.name.trim(),
      category: arrangementForm.category.trim() || "Arrangement",
      description: arrangementForm.description.trim(),
      listInProductDirectory: arrangementForm.listInProductDirectory !== false,
      retailPrice:
        arrangementForm.retailPrice === ""
          ? ""
          : toNumber(arrangementForm.retailPrice),
      wholesalePrice:
        arrangementForm.wholesalePrice === ""
          ? ""
          : toNumber(arrangementForm.wholesalePrice),
      packagingCost:
        arrangementForm.packagingCost === ""
          ? ""
          : toNumber(arrangementForm.packagingCost),
      containerId: activeContainer?.id || "",
      containerName: activeContainer?.name || arrangementForm.containerName || "",
      containerCost:
        arrangementForm.containerCost === ""
          ? ""
          : toNumber(arrangementForm.containerCost),
      imageUrl: photoUrl(arrangementForm) || arrangementForm.imageUrl || "",
      imagePath: arrangementForm.imagePath || arrangementPhotoPath(user.uid, arrangementForm.imageUrl),
      imageSource: arrangementForm.imageUrl
        ? arrangementForm.imageSource || "uploaded"
        : "",
      estimatedCost: arrangementCost,
      stems: (arrangementForm.stems || [])
        .filter((line) => line.flowerId && toNumber(line.stemsPerArrangement) > 0)
        .map((line) => ({
          flowerId: line.flowerId,
          flowerName: line.flowerName,
          stemsPerArrangement: toNumber(line.stemsPerArrangement)
        }))
    };

    if (!cleanArrangement.name) {
      showStatus("Arrangement name is required.", "error");
      return false;
    }

    if (cleanArrangement.stems.length !== arrangementForm.stems.length ||
        cleanArrangement.stems.some(line => !Number.isInteger(line.stemsPerArrangement))) {
      showStatus("Choose a flower and a positive whole stem count for every row.", "error");
      return false;
    }
    if (!cleanArrangement.stems.length) {
      showStatus("Add at least one stem line.", "error");
      return false;
    }

    setSaving(true);
    try {
      if (editingArrangementId) {
        await updateFlowerArrangement(
          user.uid,
          editingArrangementId,
          cleanArrangement
        );
        showStatus("Arrangement updated.");
      } else {
        await createFlowerArrangement(user.uid, cleanArrangement);
        showStatus("Arrangement saved.");
      }

      setSavedArrangement(emptyArrangement);
      setArrangementForm(emptyArrangement);
      setEditingArrangementId(null);
      setSearchTerm("");
      await loadData();
      if (event) openView("Arrangements");
      return true;
    } catch (error) {
      console.error(error);
      showStatus("Could not save arrangement.", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function editArrangement(arrangement) {
    if (arrangementDirty && !window.confirm("Replace your unsaved arrangement draft?")) return;
    setEditingArrangementId(arrangement.id);
    const draft = {
      name: arrangement.name || "",
      category: arrangement.category || "Arrangement",
      description: arrangement.description || "",
      listInProductDirectory: arrangement.listInProductDirectory !== false,
      retailPrice: arrangement.retailPrice || "",
      wholesalePrice: arrangement.wholesalePrice || "",
      packagingCost: arrangement.packagingCost || "",
      containerId: arrangement.containerId || "",
      containerName: arrangement.containerName || "",
      containerCost: cleanMoney(arrangement.containerCost),
      imageUrl: arrangement.imageUrl || "",
      imagePath: arrangement.imagePath || "",
      imageSource: arrangement.imageSource || "",
      stems: (arrangement.stems || []).map((line) => ({
        id: makeId("stem"),
        ...line
      }))
    };
    setSavedArrangement(draft);
    setArrangementForm(draft);
    openView("Build & Price");
  }

  async function removeArrangement(arrangementId) {
    if (!user) return;

    if (editingArrangementId === arrangementId) {
      showStatus("Close the current edit before deleting this arrangement.", "error");
      return;
    }
    if (!window.confirm("Delete this arrangement?")) return;
    try {
      await deleteFlowerArrangement(user.uid, arrangementId);
      showStatus("Arrangement deleted.");
      await loadData();
    } catch (error) {
      console.error(error);
      showStatus("Could not delete arrangement.", "error");
    }
  }

  function planArrangement(id) {
    if (editingProductionLogId || productionForm.arrangementId !== id) {
      if (productionDirty && !window.confirm("Discard your production draft and start a new calculation?")) return;
      setEditingProductionLogId(null);
      setSavedProduction(emptyProduction);
      setProductionForm({ ...emptyProduction, arrangementId: id });
    }
    openView("Production");
  }

  function updateProductionField(field, value) {
    setProductionForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function saveProductionLog(event) {
    event?.preventDefault?.();
    if (busy) return false;
    if (!event) openView("Production");

    if (!user || !selectedArrangement) {
      showStatus("Select an arrangement first.", "error");
      return false;
    }

    const missingDate = !productionForm.productionDate;
    const missingQuantity =
      !Number.isInteger(toNumber(productionForm.quantity)) || toNumber(productionForm.quantity) <= 0;

    if (missingDate && missingQuantity) {
      showStatus("Add a production date and quantity.", "error");
      return false;
    }

    if (missingDate) {
      showStatus("Add a production date.", "error");
      return false;
    }

    if (missingQuantity) {
      showStatus("Enter a positive whole quantity.", "error");
      return false;
    }

    const cleanLog = {
      arrangementId: selectedArrangement.id,
      arrangementName: selectedArrangement.name,
      productionDate: productionForm.productionDate,
      quantity: toNumber(productionForm.quantity),
      eventName: productionForm.eventName.trim(),
      customerName: productionForm.customerName.trim(),
      notes: productionForm.notes.trim(),
      summary: productionSummary
    };

    setSaving(true);
    try {
      if (editingProductionLogId) {
        await updateFlowerProductionLog(user.uid, editingProductionLogId, cleanLog);
        showStatus("Production log updated.");
      } else {
        await createFlowerProductionLog(user.uid, cleanLog);
        showStatus("Production logged.");
      }

      setSavedProduction(emptyProduction);
      setProductionForm(emptyProduction);
      setEditingProductionLogId(null);
      await loadData();
      return true;
    } catch (error) {
      console.error(error);
      showStatus("Could not save production log.", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function editProductionLog(log) {
    if (productionDirty && !window.confirm("Replace your unsaved log draft?")) return;
    setEditingProductionLogId(log.id);
    const draft = {
      arrangementId: log.arrangementId || "",
      productionDate: log.productionDate || "",
      quantity: log.quantity || "",
      eventName: log.eventName || "",
      customerName: log.customerName || "",
      notes: log.notes || ""
    };
    setSavedProduction(draft);
    setProductionForm(draft);
    openView("Production");
  }

  function cancelProductionEdit() {
    if (productionDirty && !window.confirm("Discard changes to this production log?")) return;
    setSavedProduction(emptyProduction);
    setEditingProductionLogId(null);
    setProductionForm(emptyProduction);
  }

  async function addProductionToInventory() {
    if (!user || !selectedArrangement) {
      showStatus("Select an arrangement before adding inventory.", "error");
      return;
    }

    const quantity = toNumber(productionForm.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      showStatus("Enter a positive whole quantity first.", "error");
      return;
    }

    setSavingInventory(true);

    try {
      await addQuantityToMatchedInventoryItem({
        userId: user.uid,
        match: {
          productId: `flower-${selectedArrangement.id}`,
          sourceModule: "Flower Studio"
        },
        itemDefaults: {
          name: selectedArrangement.name,
          category: "Finished Goods",
          sourceModule: "Flower Studio",
          productId: `flower-${selectedArrangement.id}`,
          productName: selectedArrangement.name,
          quantityOnHand: 0,
          unit: "arrangements",
          costPerUnit: productionSummary.quantity
            ? productionSummary.cost / productionSummary.quantity
            : "",
          retailPrice: selectedArrangement.retailPrice || "",
          wholesalePrice: selectedArrangement.wholesalePrice || "",
          imageUrl: selectedArrangement.imageUrl || "",
          status: "In Stock",
          notes: `Added from Flower Studio. Container: ${
            selectedArrangement.containerName || "none"
          }. Event: ${productionForm.eventName || "not recorded"}.`
        },
        quantityToAdd: quantity
      });

      showStatus("Finished arrangements added to inventory.");
    } catch (error) {
      console.error(error);
      showStatus("Could not add arrangements to inventory.", "error");
    } finally {
      setSavingInventory(false);
    }
  }

  async function removeLog(logId) {
    if (!user) return;

    if (editingProductionLogId === logId) {
      showStatus("Close the current edit before deleting this log.", "error");
      return;
    }
    if (!window.confirm("Delete this log?")) return;
    try {
      await deleteFlowerProductionLog(user.uid, logId);
      showStatus("Production log deleted.");


      await loadData();
    } catch (error) {
      console.error(error);
      showStatus("Could not delete production log.", "error");
    }
  }

  if (!user) {
    return (
      <div className="flowerStudioModule modulePage">
        <ModuleHero
          eyebrow="Flower Studio"
          accent="flowers"
          icon={Flower2}
          title="Build flower arrangements from stem planning to inventory."
          description="Sign in to manage flower pantries, container costs, arrangements, zone suggestions, production logs, and finished inventory."
          className="flowerStudioHero"
          actions={[
            {
              label: "Sign in with Google",
              variant: "primary",
              onClick: loginWithGoogle
            }
          ]}
        />
      </div>
    );
  }

  return (
    <div className="flowerStudioModule modulePage">
      {statusMessage ? (
        <div className={`floatingStatus ${statusType}`}>
          <span>ⓘ</span>
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage("")}>
            ×
          </button>
        </div>
      ) : null}

      <ModuleHero
        eyebrow="Production"
        accent="flowers"
        icon={Flower2}
        title="Flower Studio"
        description="Plan arrangements, price bouquets and calculate stems for production."
        actions={[
          {
            label: "Guide",
            icon: HelpCircle,
            variant: "secondary",
            onClick: () => setShowGuide(true)
          },
          { label: "New Arrangement", icon: Plus, onClick: newArrangement, disabled: busy }
        ]}
      />

      <ModuleShortcuts label="Flower Studio sections" items={[
        ["Arrangements", Library], ["Flower Garden", Flower2], ["Build & Price", Plus], ["Production", Calculator]
      ].map(([label, icon]) => ({ label, icon, pressed: view === label, onClick: () => openView(label) }))} />

      <section className="hubStatGrid catalogStats">
        <StatCard
          icon={Flower2}
          label="Flowers"
          value={loading ? "..." : dashboardSummary.flowers}
          sub="Saved stems"
          accent="flowers"
        />
        <StatCard
          icon={PackageCheck}
          label="Containers"
          value={loading ? "..." : dashboardSummary.containers}
          sub="Vases and wrappers"
          accent="grant"
        />
        <StatCard
          icon={Library}
          label="Arrangements"
          value={loading ? "..." : dashboardSummary.arrangements}
          sub="Saved recipes"
          accent="spice"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Finished"
          value={loading ? "..." : dashboardSummary.finished}
          sub="Arrangements made"
          accent="pricing"
        />
      </section>

      <section className="flowerStudioLayout" inert={busy}>
        <div className="flowerStudioLeftStack" hidden={view !== "Flower Garden"}>
          <div className="flowerSupplyTabs" role="group" aria-label="Flower Garden sections">
            {["Flowers", "Containers", "Zone Library"].map(name => (
              <button type="button" key={name} className="secondaryButton compactButton"
                aria-pressed={pantry === name} onClick={() => setPantry(name)}>{name}</button>
            ))}
          </div>
          <section className="workspacePanel compactPanel scrollAnchor" hidden={pantry !== "Zone Library"} id="flower-zone">
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Zone Library</p>
                <h3>Import Flowers by Zone</h3>
              </div>
              <MapPin size={22} />
            </div>

            <div className="formGrid compactFormGrid">
              <label>
                ZIP Code
                <input
                  value={zipInput}
                  onChange={(event) => setZipInput(event.target.value)}
                  placeholder="40502"
                />
              </label>

              <label>
                Manual USDA Zone
                <select
                  value={selectedZone}
                  onChange={(event) => {
                    setSelectedZone(event.target.value);
                    setZoneError("");
                  }}
                >
                  <option value="">Choose zone...</option>
                  {usdaZones.map((zone) => (
                    <option key={zone}>{zone}</option>
                  ))}
                </select>
              </label>

              <div className="formActions fullSpan">
                <button
                  className="secondaryButton compactButton"
                  type="button"
                  onClick={detectZoneFromZip}
                >
                  Detect Zone
                </button>

                <button
                  className="primaryButton compactPrimary"
                  type="button"
                  disabled={!selectedZone || !selectedLibraryFlowers.length}
                  onClick={importSelectedFlowers}
                >
                  <Plus size={15} />
                  Import Selected
                </button>
              </div>
            </div>

            {zoneError ? <p className="formErrorText">{zoneError}</p> : null}

            {selectedZone ? (
              <div className="flowerZoneResults">
                <div className="flowerZoneResultsHeader">
                  <p className="eyebrow">Recommended for USDA Zone {selectedZone}</p>

                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={toggleAllLibraryFlowers}
                  >
                    {allZoneFlowersSelected ? "Deselect All" : "Select All"}
                  </button>
                </div>

                {zoneFlowers.length ? (
                  zoneFlowers.map((flower) => {
                    const visual = getFlowerVisualByName(flower.name);
                    const isSelected = selectedLibraryFlowers.includes(flower.name);

                    return (
                      <div
                        key={flower.name}
                        className={`flowerZoneOption ${isSelected ? "selected" : ""}`}
                      >
                        <label
                          className="flowerZoneCheck"
                          title={`Select ${flower.name} for import`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleLibraryFlower(flower.name)}
                            aria-label={`Select ${flower.name} for import`}
                          />
                        </label>

                        {visual?.path ? (
                          <button
                            className="flowerImageButton"
                            type="button"
                            onClick={() => setPreviewFlowerVisual(visual)}
                            aria-label={`Preview ${flower.name}`}
                          >
                            <img
                              className="flowerZoneImage"
                              src={visual.path}
                              alt={visual.alt}
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />
                          </button>
                        ) : (
                          <div className="flowerZoneImageFallback">
                            <Flower2 size={22} />
                          </div>
                        )}

                        <button
                          className="flowerZoneTextButton"
                          type="button"
                          onClick={() => toggleLibraryFlower(flower.name)}
                        >
                          <strong>{flower.name}</strong>
                          <span>
                            {flower.category} • {flower.difficulty} •{" "}
                            {flower.bloomSeason}
                          </span>
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="permitEmptyState">
                    No flower recommendations found for this zone yet.
                  </div>
                )}
              </div>
            ) : null}
          </section>

          <section className="workspacePanel compactPanel scrollAnchor" hidden={pantry !== "Flowers"} id="flower-pantry">
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Flower Garden</p>
                <h3>{flowerOpen ? (editingFlowerId ? "Edit Flower" : "New Flower") : "Saved flowers"}</h3>
              </div>
              <button type="button" className="primaryButton compactPrimary"
                aria-expanded={flowerOpen} aria-controls="flower-editor"
                onClick={() => setFlowerOpen(open => !open)}>
                {!flowerOpen && <Plus size={16} />}
                {flowerOpen ? "Hide Form" : editingFlowerId ? "Resume Edit" : flowerDirty ? "Resume Draft" : "Add New Flower"}
              </button>
            </div>

            <form id="flower-editor" hidden={!flowerOpen} className="formGrid compactFormGrid" onSubmit={saveFlower}>
              <label>
                Name *
                <input
                  value={flowerForm.name}
                  onChange={(event) => updateFlowerField("name", event.target.value)}
                  placeholder="Zinnia"
                />
              </label>

              <label>
                Category
                <select
                  value={flowerForm.category}
                  onChange={(event) =>
                    updateFlowerField("category", event.target.value)
                  }
                >
                  {flowerCategories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <label>
                Color
                <input
                  value={flowerForm.color}
                  onChange={(event) => updateFlowerField("color", event.target.value)}
                />
              </label>

              <label>
                Bloom Season
                <input
                  value={flowerForm.bloomSeason}
                  onChange={(event) =>
                    updateFlowerField("bloomSeason", event.target.value)
                  }
                />
              </label>

              <label>
                Cost / Stem
                <input
                  type="number"
                  step="0.01"
                  value={flowerForm.stemCost}
                  onChange={(event) =>
                    updateFlowerField("stemCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateFlowerField("stemCost", cleanMoney(event.target.value))
                  }
                />
              </label>

              <label>
                Stem Inventory
                <input
                  type="number"
                  step="1"
                  value={flowerForm.inventoryCount}
                  onChange={(event) =>
                    updateFlowerField("inventoryCount", event.target.value)
                  }
                />
              </label>

              <div className="fullSpan flowerUploadField">
                <div className="flowerUploadHeader">
                  <div>
                    <span>Flower Photo</span>
                    <small>
                      Optional. Uploaded photos override the built-in library image.
                    </small>
                  </div>

                  <label className="secondaryButton compactButton flowerUploadButton">
                    <Upload size={15} />
                    {uploadingFlowerImage ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFlowerImageUpload}
                      disabled={uploadingFlowerImage}
                    />
                  </label>
                </div>

                {flowerForm.imageUrl ? (
                  <div className="flowerUploadPreview">
                    <button
                      type="button"
                      className="flowerUploadedThumbButton"
                      onClick={() =>
                        setPreviewFlowerVisual({
                          path: flowerForm.imageUrl,
                          alt: `${flowerForm.name || "Flower"} uploaded image`
                        })
                      }
                    >
                      <img
                        src={flowerForm.imageUrl}
                        alt={`${flowerForm.name || "Flower"} uploaded preview`}
                      />
                    </button>

                    <div>
                      <strong>Custom image attached</strong>
                      <p>This image will be saved with the flower variety.</p>
                    </div>

                    <button
                      type="button"
                      className="secondaryButton compactButton"
                      onClick={clearFlowerImage}
                    >
                      Remove
                    </button>
                  </div>
                ) : null}
              </div>

              <label className="fullSpan">
                Notes
                <textarea
                  value={flowerForm.notes}
                  onChange={(event) => updateFlowerField("notes", event.target.value)}
                />
              </label>

              <div className="formActions fullSpan">
                <button className={`primaryButton compactPrimary ${flowerDirty ? "dirtySaveButton" : ""}`} type="submit">
                  <Save size={15} />
                  {flowerDirty ? "Save Changes" : editingFlowerId ? "Update Flower" : "Save Flower"}
                </button>

                {editingFlowerId ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={() => {
                      if (flowerDirty && !window.confirm("Discard unsaved changes?")) return;
                      setSavedFlower(emptyFlower);
                      setEditingFlowerId(null);
                      setFlowerForm(emptyFlower);
                      setFlowerOpen(false);
                    }}
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
            </form>

            <div className="savedList compactSavedList flowerPantryList">
              {flowers.length ? (
                flowers.map((flower) => {
                  const visual = getFlowerImage(flower);

                  return (
                    <div className="savedItem compactSavedItem" key={flower.id}>
                      {visual?.path ? (
                        <button
                          className="flowerPantryImageButton"
                          type="button"
                          onClick={() => setPreviewFlowerVisual(visual)}
                          aria-label={`Preview ${flower.name}`}
                        >
                          <img
                            className="flowerPantryImage"
                            src={visual.path}
                            alt={visual.alt}
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        </button>
                      ) : (
                        <div className="flowerPantryImageFallback">
                          <Flower2 size={20} />
                        </div>
                      )}

                      <div>
                        <h4>{flower.name}</h4>
                        <p>
                          {flower.category} • {flower.color || "No color"} •{" "}
                          {flower.stemCost
                            ? `${money(flower.stemCost)} / stem`
                            : "No cost"}
                          {flower.imageUrl ? " • Custom photo" : ""}
                        </p>
                      </div>

                      <div className="itemActions">
                        <button type="button" aria-label={"Edit " + flower.name} onClick={() => editFlower(flower)}>
                          <Edit3 size={14} />
                        </button>
                        <button type="button" aria-label={"Delete " + flower.name} onClick={() => removeFlower(flower.id)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="permitEmptyState">No flowers saved yet.</div>
              )}
            </div>
          </section>

          <section
            className="workspacePanel compactPanel scrollAnchor"
            hidden={pantry !== "Containers"} id="container-pantry"
          >
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Flower Garden</p>
                <h3>Containers</h3>
              </div>
              <PackageCheck size={22} />
            </div>

            <form className="formGrid compactFormGrid" onSubmit={saveContainer}>
              <label>
                Container Name *
                <input
                  value={containerForm.name}
                  onChange={(event) =>
                    updateContainerField("name", event.target.value)
                  }
                  placeholder="12 oz Mason Jar"
                />
              </label>

              <label>
                Type
                <select
                  value={containerForm.type}
                  onChange={(event) =>
                    updateContainerField("type", event.target.value)
                  }
                >
                  {commonContainerTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label>
                Unit Cost
                <input
                  type="number"
                  step="0.01"
                  value={containerForm.unitCost}
                  onChange={(event) =>
                    updateContainerField("unitCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateContainerField("unitCost", cleanMoney(event.target.value))
                  }
                />
              </label>

              <label>
                Inventory Count
                <input
                  type="number"
                  step="1"
                  value={containerForm.inventoryCount}
                  onChange={(event) =>
                    updateContainerField("inventoryCount", event.target.value)
                  }
                />
              </label>

              <label className="fullSpan">
                Notes
                <textarea
                  value={containerForm.notes}
                  onChange={(event) =>
                    updateContainerField("notes", event.target.value)
                  }
                  placeholder="Source, size, case count, vendor, or use notes"
                />
              </label>

              <div className="formActions fullSpan">
                <button className={`primaryButton compactPrimary ${containerDirty ? "dirtySaveButton" : ""}`} type="submit">
                  <Save size={15} />
                  {containerDirty ? "Save Changes" : editingContainerId ? "Update Container" : "Save Container"}
                </button>

                {editingContainerId ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={() => {
                      if (containerDirty && !window.confirm("Discard unsaved changes?")) return;
                      setSavedContainer(emptyContainer);
                      setEditingContainerId(null);
                      setContainerForm(emptyContainer);
                    }}
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
            </form>

            <div className="savedList compactSavedList containerPantryList">
              {containers.length ? (
                containers.map((container) => (
                  <div className="savedItem compactSavedItem" key={container.id}>
                    <div className="containerListIcon">
                      <PackageCheck size={18} />
                    </div>

                    <div>
                      <h4>{container.name}</h4>
                      <p>
                        {container.type || "Container"} •{" "}
                        {container.unitCost
                          ? `${money(container.unitCost)} / ea`
                          : "No cost"}{" "}
                        • {container.inventoryCount || 0} on hand
                      </p>
                    </div>

                    <div className="itemActions">
                      <button type="button" aria-label={"Edit " + container.name} onClick={() => editContainer(container)}>
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={"Delete " + container.name} onClick={() => removeContainer(container.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="permitEmptyState">
                  No containers saved yet. Add vases, mason jars, sleeves, wraps,
                  or other presentation supplies here.
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="flowerStudioRightStack" hidden={view === "Flower Garden"}>
          <section className="workspacePanel compactPanel scrollAnchor" hidden={view !== "Build & Price"} id="flower-builder">
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Builder</p>
                <h3>Arrangement Builder</h3>
              </div>

              <button
                className="secondaryButton compactButton"
                type="button"
                onClick={generateArrangementImagePrompt}
              >
                <Sparkles size={15} />
                Generate Image Prompt
              </button>
            </div>

            <form className="formGrid compactFormGrid" onSubmit={saveArrangement}>
              <label>
                Arrangement Name *
                <input
                  value={arrangementForm.name}
                  onChange={(event) =>
                    updateArrangementField("name", event.target.value)
                  }
                  placeholder="Summer Market Bouquet"
                />
              </label>

              <label>
                Category
                <input
                  value={arrangementForm.category}
                  onChange={(event) =>
                    updateArrangementField("category", event.target.value)
                  }
                />
              </label>

              <label>
                Retail Price
                <input
                  type="number"
                  step="0.01"
                  value={arrangementForm.retailPrice}
                  onChange={(event) =>
                    updateArrangementField("retailPrice", event.target.value)
                  }
                />
              </label>

              <label>
                Wholesale Price
                <input
                  type="number"
                  step="0.01"
                  value={arrangementForm.wholesalePrice}
                  onChange={(event) =>
                    updateArrangementField("wholesalePrice", event.target.value)
                  }
                />
              </label>
<label className="toggleField">
  <span>List in Product Directory</span>

  <input
    type="checkbox"
    checked={arrangementForm.listInProductDirectory !== false}
    onChange={(event) =>
      updateArrangementField(
        "listInProductDirectory",
        event.target.checked
      )
    }
  />
</label>
              <label>
                Container / Presentation
                <select
                  value={arrangementForm.containerId}
                  onChange={(event) =>
                    updateArrangementContainer(event.target.value)
                  }
                >
                  <option value="">No saved container</option>
                  {containers.map((container) => (
                    <option key={container.id} value={container.id}>
                      {container.name} {container.unitCost ? `(${money(container.unitCost)})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Container Cost
                <input
                  type="number"
                  step="0.01"
                  value={arrangementForm.containerCost}
                  onChange={(event) =>
                    updateArrangementField("containerCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateArrangementField("containerCost", cleanMoney(event.target.value))
                  }
                  placeholder="Auto-filled from container"
                />
              </label>

              <label>
                Packaging / Add-On Cost
                <input
                  type="number"
                  step="0.01"
                  value={arrangementForm.packagingCost}
                  onChange={(event) =>
                    updateArrangementField("packagingCost", event.target.value)
                  }
                  onBlur={(event) =>
                    updateArrangementField("packagingCost", cleanMoney(event.target.value))
                  }
                  placeholder="Ribbon, card, sleeve, etc."
                />
              </label>

              <div className="fullSpan flowerUploadField">
                <div className="flowerUploadHeader">
                  <div>
                    <span>Arrangement Photo</span>
                    <small>
                      Optional. Save a generated mockup or real photo with this arrangement.
                    </small>
                  </div>

                  <label className="secondaryButton compactButton flowerUploadButton">
                    <Upload size={15} />
                    {uploadingArrangementImage ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleArrangementImageUpload}
                      disabled={uploadingArrangementImage}
                    />
                  </label>
                </div>

                {(arrangementForm.imageUrl || arrangementForm.imagePath) ? (
                  <div className="flowerUploadPreview arrangementUploadPreview">
                    {photoUrl(arrangementForm) && <button
                      type="button"
                      className="flowerUploadedThumbButton"
                      onClick={() =>
                        setPreviewArrangementImage({
                          path: photoUrl(arrangementForm),
                          alt: `${arrangementForm.name || "Arrangement"} uploaded image`
                        })
                      }
                    >
                      <img
                        src={photoUrl(arrangementForm)} onError={() => retryPhoto(arrangementForm)}
                        alt={`${arrangementForm.name || "Arrangement"} uploaded preview`}
                      />
                    </button>}

                    <div>
                      <strong>{photoUrl(arrangementForm) ? "Arrangement photo" : "Photo unavailable"}</strong>
                      {!photoUrl(arrangementForm) && <p>Try reloading or use Upload Photo to replace it.</p>}
                    </div>

                    <button
                      type="button"
                      className="secondaryButton compactButton"
                      onClick={clearArrangementImage}
                    >
                      Remove
                    </button>
                  </div>
                ) : null}
              </div>

              <label className="fullSpan">
                Description
                <textarea
                  value={arrangementForm.description}
                  onChange={(event) =>
                    updateArrangementField("description", event.target.value)
                  }
                />
              </label>

              <div className="flowerSubPanel fullSpan">
                <div className="recipeLineHeader">
                  <div>
                    <p className="eyebrow">Stem Recipe</p>
                    <h4>Stem Lines</h4>
                  </div>

                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={addStemLine}
                  >
                    <Plus size={15} />
                    Add Stem
                  </button>
                </div>

                {(arrangementForm.stems || []).map((line, index) => {
                  const selectedFlower = flowers.find(
                    (flower) => flower.id === line.flowerId
                  );

                  return (
                    <div className="flowerStemLine" key={line.id || index}>
                      <select
                        aria-label="Flower"
                        value={line.flowerId}
                        onChange={(event) =>
                          updateStemLine(index, "flowerId", event.target.value)
                        }
                      >
                        <option value="">Choose flower...</option>
                        {flowers.map((flower) => (
                          <option key={flower.id} value={flower.id}>
                            {flower.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        step="1"
                        min="1" aria-label="Stems per arrangement"
                        value={line.stemsPerArrangement}
                        onChange={(event) =>
                          updateStemLine(
                            index,
                            "stemsPerArrangement",
                            event.target.value
                          )
                        }
                        placeholder="Stems"
                      />

                      <div className="flowerStemCostBadge">
                        {selectedFlower?.stemCost
                          ? `${money(selectedFlower.stemCost)} / ea`
                          : "No cost"}
                      </div>

                      <button
                        className="iconButton"
                        type="button"
                        aria-label="Remove stem" onClick={() => removeStemLine(index)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}

                {arrangementForm.stems?.length ? null : (
                  <div className="permitEmptyState">No stems added yet.</div>
                )}
              </div>

              <div className="batchTotals fullSpan flowerTotals">
                <div>
                  <span>Stem Cost</span>
                  <h4>{money(arrangementStemCost)}</h4>
                </div>
                <div>
                  <span>Container Cost</span>
                  <h4>{money(arrangementContainerCost)}</h4>
                </div>
                <div>
                  <span>Estimated Cost</span>
                  <h4>{money(arrangementCost)}</h4>
                </div>
                <div>
                  <span>Stems</span>
                  <h4>
                    {(arrangementForm.stems || []).reduce(
                      (sum, line) => sum + toNumber(line.stemsPerArrangement),
                      0
                    )}
                  </h4>
                </div>
                <div>
                  <span>Margin</span>
                  <h4>
                    {toNumber(arrangementForm.retailPrice)
                      ? `${Math.round(
                          ((toNumber(arrangementForm.retailPrice) -
                            arrangementCost) /
                            toNumber(arrangementForm.retailPrice)) *
                            100
                        )}%`
                      : "N/A"}
                  </h4>
                </div>
              </div>

              <div className="formActions fullSpan">
                <button
                  className={`primaryButton compactPrimary ${
                    arrangementDirty ? "dirtySaveButton" : ""
                  }`}
                  type="submit"
                >
                  <Save size={15} />
                  {arrangementDirty ? "Save Changes" : editingArrangementId ? "Update Arrangement" : "Save Arrangement"}
                </button>

                {editingArrangementId ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={() => {
                      if (arrangementDirty && !window.confirm("Discard unsaved changes?")) return;
                      setSavedArrangement(emptyArrangement);
                      setEditingArrangementId(null);
                      setArrangementForm(emptyArrangement);
                    }}
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
            </form>
          </section>

          <section hidden={view !== "Arrangements"} className="workspacePanel compactPanel">
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Library</p>
                <h3>Saved arrangements</h3>
              </div>

              <div className="searchBox compactSearch">
                <Search size={16} />
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  aria-label="Search arrangements" placeholder="Search arrangements"
                />
              </div>
            </div>

            <div className="savedList compactSavedList arrangementLibraryList">
              {filteredArrangements.length ? (
                filteredArrangements.map((arrangement) => (
                  <div
                    className="savedItem compactSavedItem arrangementLibraryItem"
                    key={arrangement.id}
                  >
                    {photoUrl(arrangement) ? (
                      <button
                        className="arrangementLibraryImageButton"
                        type="button"
                        onClick={() =>
                          setPreviewArrangementImage({
                            path: photoUrl(arrangement),
                            alt: `${arrangement.name} arrangement image`
                          })
                        }
                        aria-label={`Preview ${arrangement.name}`}
                      >
                        <img
                          src={photoUrl(arrangement)} onError={() => retryPhoto(arrangement)}
                          alt={`${arrangement.name} arrangement`}
                        />
                      </button>
                    ) : (
                      <div className="arrangementLibraryImageFallback">
                        <ImageIcon size={20} />
                      </div>
                    )}

                    <div>
                      <h4><button type="button" className="savedItemLink" onClick={() => editArrangement(arrangement)}>{arrangement.name}</button></h4>
                      <p>
                        {arrangement.category} • {arrangement.stems?.length || 0} stem
                        {arrangement.stems?.length === 1 ? "line" : "lines"} •{" "}
                        {arrangement.containerName
                          ? `${arrangement.containerName} • `
                          : ""}
                        {arrangement.retailPrice
                          ? `${money(arrangement.retailPrice)} retail`
                          : "No price"}
                        {(arrangement.imageUrl || arrangement.imagePath) && !photoUrl(arrangement) ? " • Photo unavailable" : ""}
{arrangement.listInProductDirectory !== false
  ? " • Listed in Product Directory"
  : ""}
                      </p>
                    </div>

                    <div className="itemActions">
                      <button type="button" className="secondaryButton compactButton flowerCalculate"
                        aria-label={"Calculate stems for " + arrangement.name} onClick={() => planArrangement(arrangement.id)}>
                        <Calculator size={15} /> Calculate
                      </button>
                      <button type="button" aria-label={"Edit " + arrangement.name} onClick={() => editArrangement(arrangement)}>
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={"Delete " + arrangement.name} onClick={() => removeArrangement(arrangement.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="permitEmptyState">{searchTerm.trim() ? "No arrangements match your search." : "Choose New Arrangement to build your first recipe."}</div>
              )}
            </div>
          </section>

          <section className="workspacePanel compactPanel scrollAnchor" hidden={view !== "Production"} id="flower-production">
            <div className="workspaceHeader compactPanelHeader">
              <div>
                <p className="eyebrow">Production</p>
                <h3>Stem Calculator & Log</h3>
              </div>

              <button
                className="secondaryButton compactButton"
                type="button"
                onClick={addProductionToInventory}
                disabled={savingInventory}
              >
                <PackageCheck size={15} />
                {savingInventory ? "Adding..." : "Add to Inventory"}
              </button>
            </div>

            {editingProductionLogId ? (
              <div className="flowerEditNotice">
                <span>Editing a saved production log.</span>
                <button type="button" onClick={cancelProductionEdit}>
                  <X size={14} />
                  Cancel Edit
                </button>
              </div>
            ) : null}

            <form className="formGrid compactFormGrid" onSubmit={saveProductionLog}>
              <label>
                Arrangement
                <select
                  value={productionForm.arrangementId}
                  onChange={(event) =>
                    updateProductionField("arrangementId", event.target.value)
                  }
                >
                  <option value="">Choose arrangement...</option>
                  {arrangements.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Quantity
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={productionForm.quantity}
                  onChange={(event) =>
                    updateProductionField("quantity", event.target.value)
                  }
                />
              </label>

              <label>
                Production Date
                <input
                  type="date"
                  value={productionForm.productionDate}
                  onChange={(event) =>
                    updateProductionField("productionDate", event.target.value)
                  }
                />
              </label>

              <label>
                Event / Market
                <input
                  value={productionForm.eventName}
                  onChange={(event) =>
                    updateProductionField("eventName", event.target.value)
                  }
                />
              </label>

              <label>
                Customer
                <input
                  value={productionForm.customerName}
                  onChange={(event) =>
                    updateProductionField("customerName", event.target.value)
                  }
                />
              </label>

              <label className="fullSpan">
                Notes
                <textarea
                  value={productionForm.notes}
                  onChange={(event) =>
                    updateProductionField("notes", event.target.value)
                  }
                />
              </label>

              <div className="batchTotals fullSpan flowerTotals">
                <div>
                  <span>Total Stems</span>
                  <h4>{productionSummary.totalStems}</h4>
                </div>
                <div>
                  <span>Container Cost</span>
                  <h4>{money(productionSummary.containerCost)}</h4>
                </div>
                <div>
                  <span>Cost</span>
                  <h4>{money(productionSummary.cost)}</h4>
                </div>
                <div>
                  <span>Revenue</span>
                  <h4>{money(productionSummary.revenue)}</h4>
                </div>
                <div>
                  <span>Profit</span>
                  <h4>{money(productionSummary.profit)}</h4>
                </div>
              </div>

              <div className="flowerNeededList fullSpan">
                {selectedArrangement?.containerName ? (
                  <div className="recipePartsRow flowerContainerNeededRow">
                    <span>Container</span>
                    <strong>
                      {productionSummary.quantity} × {selectedArrangement.containerName}
                    </strong>
                  </div>
                ) : null}

                {productionSummary.stemLines.map((line) => (
                  <div className="recipePartsRow" key={line.flowerId}>
                    <span>{line.flowerName}</span>
                    <strong>{line.totalNeeded} stems</strong>
                  </div>
                ))}
              </div>

              <div className="formActions fullSpan">
                <button className={`primaryButton compactPrimary ${productionDirty ? "dirtySaveButton" : ""}`} type="submit">
                  <Save size={15} />
                  {productionDirty ? "Save Changes" : editingProductionLogId
                    ? "Update Production Log"
                    : "Save Production Log"}
                </button>

                {editingProductionLogId ? (
                  <button
                    className="secondaryButton compactButton"
                    type="button"
                    onClick={cancelProductionEdit}
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      </section>

      <section hidden={view !== "Production"} inert={busy} className="workspacePanel compactPanel flowerRecords">
        <div className="workspaceHeader compactPanelHeader">
          <div>
            <p className="eyebrow">Records</p>
            <h3>Production Log</h3>
          </div>
        </div>

        <div className="savedList compactSavedList">
          {logs.length ? (
            logs.map((log) => (
              <div className="savedItem compactSavedItem" key={log.id}>
                <div>
                  <h4>{log.arrangementName}</h4>
                  <p>
                    {log.productionDate || "No date"} • {log.quantity || 0} finished •{" "}
                    {log.summary?.containerCost
                      ? `${money(log.summary.containerCost)} containers • `
                      : ""}
                    {log.eventName || "No event"}
                  </p>
                </div>

                <div className="itemActions">
                  <button type="button" aria-label={"Edit " + log.arrangementName} onClick={() => editProductionLog(log)}>
                    <Edit3 size={14} />
                  </button>
                  <button type="button" aria-label={"Delete " + log.arrangementName} onClick={() => removeLog(log.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="permitEmptyState">No production logs yet.</div>
          )}
        </div>
      </section>

      {previewFlowerVisual ? (
        <div
          className="flowerImagePreviewOverlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewFlowerVisual(null)}
        >
          <div
            className="flowerImagePreviewModal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="moduleGuideCloseButton"
              type="button"
              onClick={() => setPreviewFlowerVisual(null)}
              aria-label="Close flower image preview"
            >
              ×
            </button>

            <img src={previewFlowerVisual.path} alt={previewFlowerVisual.alt} />
          </div>
        </div>
      ) : null}

      {previewArrangementImage ? (
        <div
          className="flowerImagePreviewOverlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewArrangementImage(null)}
        >
          <div
            className="flowerImagePreviewModal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="moduleGuideCloseButton"
              type="button"
              onClick={() => setPreviewArrangementImage(null)}
              aria-label="Close arrangement image preview"
            >
              ×
            </button>

            <img src={previewArrangementImage.path} alt={previewArrangementImage.alt} />
          </div>
        </div>
      ) : null}

      {generatedArrangementPrompt ? (
        <div
          className="flowerImagePreviewOverlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setGeneratedArrangementPrompt("")}
        >
          <div
            className="flowerPromptModal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="moduleGuideCloseButton flowerPromptCloseButton"
              type="button"
              onClick={() => setGeneratedArrangementPrompt("")}
              aria-label="Close arrangement image prompt"
            >
              ×
            </button>

            <div className="flowerPromptHeader">
              <div className="flowerPromptTitleIcon">
                <Sparkles size={20} />
              </div>

              <div>
                <p className="eyebrow">ChatGPT Image Prompt</p>
                <h3>Arrangement Image Prompt</h3>
                <p>
                  Generate a visual mockup of this arrangement using the Flower
                  Studio style standard.
                </p>
              </div>
            </div>

            <div className="flowerPromptMeta">
              <span className="flowerPromptStyleBadge">
                Style: {FLOWER_STUDIO_STYLE.id}
              </span>
              <span className="flowerPromptOptimized">
                Optimized for ChatGPT image generation
              </span>
            </div>

            <div className="flowerPromptSummary">
              <div>
                <span>Arrangement</span>
                <strong>
                  {arrangementForm.name?.trim() || "Untitled Arrangement"}
                </strong>
              </div>

              <div>
                <span>Container</span>
                <strong>
                  {selectedContainer?.name ||
                    arrangementForm.containerName ||
                    "No container"}
                </strong>
              </div>

              <div>
                <span>Total Stems</span>
                <strong>
                  {(arrangementForm.stems || []).reduce(
                    (sum, line) => sum + toNumber(line.stemsPerArrangement),
                    0
                  )}
                </strong>
              </div>
            </div>

            <textarea
              className="flowerPromptTextarea"
              readOnly
              value={generatedArrangementPrompt}
              aria-label="Generated arrangement image prompt"
            />

            <div className="flowerPromptActions">
              <button
                className="primaryButton compactPrimary"
                type="button"
                onClick={copyGeneratedPrompt}
              >
                <Copy size={15} />
                {promptCopied ? "Copied" : "Copy Prompt"}
              </button>

              <button
                className="secondaryButton compactButton"
                type="button"
                onClick={() => setGeneratedArrangementPrompt("")}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ModuleWalkthrough
        result={statusMessage}
        reveal={setView}
        isOpen={showGuide}
        moduleKey="flowerStudio"
        title="Flower Studio Guide"
        onClose={() => setShowGuide(false)}
      >
        <FlowerStudioGuideContent />
      </ModuleWalkthrough>
    </div>
  );
}
