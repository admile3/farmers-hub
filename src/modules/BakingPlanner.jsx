import {preferments,guidance,methods} from "../lib/preferments.mjs";
import {linkedRecipes,reconnectBaking} from "../lib/pantryLinks.mjs";
import {editPantryField,recipeSources,identity} from "../lib/allergens.mjs";
import AllergenReview, {PantryAllergens,NoticePills} from "../components/AllergenReview.jsx";
import {ingredientPercentDisplay} from "../lib/measurements.mjs";
import CustomRecipe from "../components/CustomRecipe";
import {newCustom,templateOf,spongeTemplate} from "../lib/customRecipe.mjs";
import BakingMeasure from "../components/BakingMeasure.jsx";
import {
  defaultSettings, starterFeedingPresets, pantryCategories, blankPantryItem,
  makeId, pantryAmount, formatPackageSize, formatMoney,
  normalizePantryItem, formatLowStockAlert, getRemainingPackageCount, findPantryMatch,
  getInventoryStatus, formatSmartWeight, formatPullWeight, formatCompactPackagePull,
  buildIngredientPullRow, calculatePlanIngredientCost, round, formatNumber,
  formatGrams, formatWeight, getRecipeIngredientMode, formatIngredientCompanion,
  minutesToLabel, minutesToClock, getTodayISODate,
  formatDisplayDate, getBakingProductName, getBakingProductUnit, getBakingProductCategory,
  getBakingProductId, normalizeRecipe, calculateRecipePlan, convertIngredientMode,
  buildPlanCostRows
} from "../lib/bakingCalculations.mjs";
import BakeDay, {BakeSteps} from "../components/BakeDay.jsx";
import {planBakeDay,dayLabel} from "../lib/bakeDay.mjs";
import Walkthrough, { useWalkthrough } from "../components/Walkthrough.jsx";
import { guideForMode, bakingStep } from "../lib/bakingWalkthrough.js";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Printer,
  Wheat,
  Thermometer,
  Droplets,
  Mountain,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Scale,
  ChefHat,
  Settings,
  BookOpen,
  CircleHelp,
  ClipboardList,
  FlaskConical,
  Save,
  Copy,
  Cloud,
  Package
} from "lucide-react";
import { runTransaction, doc, getDocFromServer, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext.jsx";
import { useUnsavedChanges } from "../UnsavedChangesContext.jsx";
import StatCard from "../components/StatCard.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import ModuleGuideModal from "../components/ModuleGuideModal.jsx";
import BakingPlannerGuideContent from "../components/BakingPlannerGuideContent.jsx";
import { changeBake,usageForBake } from "../lib/bakeStock.mjs";
import { bakeInventoryWriter } from "../services/inventoryService.js";

function Card({ children, className = "" }) {
  return <div className={`card ${className}`}>{children}</div>;
}

function CardContent({ children, walk, className = "" }) {
  return <div data-walk={walk} className={className}>{children}</div>;
}

function Button({ walk, children, onClick, className = "", variant, size, disabled }) {
  return (
    <button data-walk={walk}
      onClick={onClick}
      disabled={disabled}
      className={`btn ${variant || ""} ${size || ""} ${className}`}
      type="button"
    >
      {children}
    </button>
  );
}

const initialRecipes = [
  {
    id: "rustic-loaf",
    name: "Rustic Sourdough Loaf",
    category: "Loaf",
    unitsLabel: "loaves",
    vesselType: "Banneton / Dutch Oven",
    finishedUnitWeight: 680,
    bakeLossPct: 12,
    batchMaxDoughG: 7200,
    ovenCapacityUnits: 8,
    flourTypes: [
      { name: "Bread Flour", pct: 85 },
      { name: "Whole Wheat Flour", pct: 15 }
    ],
    hydrationPct: 78,
    starterPct: 22,
    starterHydrationPct: 100,
    saltPct: 2.1,
    otherIngredients: [],
    process: {
      autolyseMin: 30,
      mixMin: 12,
      bulkMin: 300,
      foldCount: 4,
      foldIntervalMin: 30,
      foldDurationMin: 5,
      divideAndPreshapeMin: 12,
      benchRestMin: 20,
      finalShapeMin: 18,
      finalProofMin: 180,
      bakeTempF: 475,
      bakeMin: 42,
      coolMin: 120
    }
  },
  {
    id: "ciabatta",
    name: "Ciabatta",
    category: "High Hydration",
    unitsLabel: "pieces",
    vesselType: "Sheet Pan",
    finishedUnitWeight: 280,
    bakeLossPct: 14,
    batchMaxDoughG: 6500,
    ovenCapacityUnits: 30,
    flourTypes: [{ name: "Bread Flour", pct: 100 }],
    hydrationPct: 88,
    starterPct: 18,
    starterHydrationPct: 100,
    saltPct: 2.2,
    otherIngredients: [{ name: "Olive Oil", pct: 2 }],
    process: {
      autolyseMin: 20,
      mixMin: 10,
      bulkMin: 240,
      foldCount: 4,
      foldIntervalMin: 25,
      foldDurationMin: 5,
      divideAndPreshapeMin: 0,
      benchRestMin: 0,
      finalShapeMin: 12,
      finalProofMin: 60,
      bakeTempF: 460,
      bakeMin: 24,
      coolMin: 60
    }
  },
  {
    id: "baguette",
    name: "Baguette",
    category: "Baguette",
    unitsLabel: "baguettes",
    vesselType: "Baguette Tray / Stone",
    finishedUnitWeight: 300,
    bakeLossPct: 13,
    batchMaxDoughG: 6000,
    ovenCapacityUnits: 18,
    flourTypes: [{ name: "Bread Flour", pct: 100 }],
    hydrationPct: 72,
    starterPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
    otherIngredients: [],
    process: {
      autolyseMin: 25,
      mixMin: 10,
      bulkMin: 210,
      foldCount: 3,
      foldIntervalMin: 30,
      foldDurationMin: 5,
      divideAndPreshapeMin: 10,
      benchRestMin: 20,
      finalShapeMin: 20,
      finalProofMin: 75,
      bakeTempF: 480,
      bakeMin: 22,
      coolMin: 45
    }
  },
  {
    id: "sandwich-loaf",
    name: "Sandwich Loaf",
    category: "Pan Loaf",
    unitsLabel: "loaves",
    vesselType: "Sandwich Loaf Pan",
    finishedUnitWeight: 720,
    bakeLossPct: 10,
    batchMaxDoughG: 7800,
    ovenCapacityUnits: 12,
    flourTypes: [{ name: "Bread Flour", pct: 100 }],
    hydrationPct: 68,
    starterPct: 18,
    starterHydrationPct: 100,
    saltPct: 2,
    otherIngredients: [
      { name: "Honey / Sugar", pct: 5 },
      { name: "Butter / Oil", pct: 6 },
      { name: "Milk Powder", pct: 3 }
    ],
    process: {
      autolyseMin: 0,
      mixMin: 14,
      bulkMin: 240,
      foldCount: 2,
      foldIntervalMin: 35,
      foldDurationMin: 5,
      divideAndPreshapeMin: 8,
      benchRestMin: 15,
      finalShapeMin: 12,
      finalProofMin: 150,
      bakeTempF: 385,
      bakeMin: 38,
      coolMin: 120
    }
  }
];

function ProgressBar({ label, value, max, suffix = "", warningAt = 90 }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const isWarn = pct >= warningAt;

  return (
    <div className="progress-wrap">
      <div className="progress-head">
        <span>{label}</span>
        <span className={isWarn ? "warning-text" : "muted"}>
          {round(value)} / {round(max)}
          {suffix}
        </span>
      </div>
      <div className="progress-track">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7 }}
          className={isWarn ? "progress-fill warning" : "progress-fill"}
        />
      </div>
    </div>
  );
}

function NumberInput({ walk, label, value, onChange, suffix, min = 0, step = "any", measure }) {
  if (measure && suffix !== "%") {
    return <BakingMeasure {...{walk,label,value,onChange,measure}} />;
  }
  return (
    <label data-walk={walk} className="field">
      <span>{label}</span>
      <div className="input-wrap">
        <input
          type="number"
          min={min}
          step={step}
          value={measure && suffix === "%" ? ingredientPercentDisplay(value) : value}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
    </label>
  );
}

function TextInput({ label, value, onChange, placeholder = "" }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        className="text-field"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function sampleRecipes() {
  return ["Country sourdough", "Whole wheat boule", "Olive oil focaccia"].map((name, i) => normalizeRecipe({
    id: "bread-" + i, name, category: "Bread", unitsLabel: i === 2 ? "pans" : "loaves",
    vesselType: i === 2 ? "Tray / Pan" : "Dutch Oven",
    preBakeUnitWeight: [850, 750, 600][i], bakeLossPct: 12,
    flourTypes: i === 1 ? [{name:"Bread Flour", pct:70}, {name:"Whole Wheat Flour", pct:30}] : [{name:"Bread Flour", pct:100}],
    ingredientMode: "percentage", hydrationPct: [72, 76, 80][i], starterPct: 20,
    saltPct: 2, starterHydrationPct: 100, ovenCapacityUnits: 12, batchMaxDoughG: 12000,
    otherIngredients: [], process: { mixMin: 10, bulkMin: 240, foldCount: 3, foldIntervalMin: 30,
      foldDurationMin: 5, divideAndPreshapeMin: 10, benchRestMin: 20, finalShapeMin: 10,
      finalProofMin: 90, bakeTempF: 450, bakeMin: 35, coolMin: 60 }
  }));
}

const RecipeNotices = React.memo(function RecipeNotices({recipe,env,settings,starter,pantry}) {
  const plan=recipe.builder==="custom" ? null : calculateRecipePlan(recipe,1,env,settings);
  const rows=recipeSources(recipe,plan,starter,pantry);
  return <NoticePills rows={rows} review={recipe.labelReview}/>;
});

export default function BakingPlanner({ preview = false }) {
  const auth = useAuth();
  const user = preview ? null : auth.user;
  const { isDirty: hasUnsavedChanges, markUnsaved, markSaved } = useUnsavedChanges();

  const [activeTab, setActiveTab] = useState(preview ? "planner" : "recipes");
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("Waiting for Firebase");

  const [storedRecipes, setRecipes] = useState(preview ? sampleRecipes : []);
  const [settings, setSettings] = useState(preview ? { ...defaultSettings, bakingPlannerMode: "advanced" } : defaultSettings);
  const [env, setEnv] = useState({ tempF: 74, humidityPct: 52 });
  const [productionDate, setProductionDate] = useState(preview ? () => {
    const next = new Date();
    next.setDate(next.getDate() + 2);
    return [next.getFullYear(), String(next.getMonth() + 1).padStart(2, "0"), String(next.getDate()).padStart(2, "0")].join("-");
  } : "");
  const [bakeProgress, setBakeProgress] = useState(null);
  const [bakeProgressError, setBakeProgressError] = useState("");
  const progressSave = React.useRef(Promise.resolve());
  const progressCount = React.useRef(0);
  const [progressStatus, setProgressStatus] = useState("");
  const [productionItems, setProductionItems] = useState(preview ? [
    {recipeId:"bread-0", quantity:12}, {recipeId:"bread-1", quantity:6}
  ] : []);
  const [pantryItems, setPantryItems] = useState(preview ?
    ["Bread Flour", "Whole Wheat Flour", "Salt"].map((name,i) => ({
      ...blankPantryItem, id:"sample-"+i, name, packageSize:5, packageCost:5+i,
      trackInventory:true, quantityOnHand: [30,10,4][i], lowStockThreshold:5
    })) : []);
  const recipes=useMemo(()=>linkedRecipes(storedRecipes,pantryItems),[storedRecipes,pantryItems]);

  const [pantryDraft, setPantryDraft] = useState(blankPantryItem);
  const [quickRecipeIngredient, setQuickRecipeIngredient] = useState(blankPantryItem);
  const [showRecipeChoices, setShowRecipeChoices] = useState(false);
  const [showQuickRecipeIngredient, setShowQuickRecipeIngredient] = useState(false);
  const [activePantryEditId, setActivePantryEditId] = useState("");
  const [selectedRecipeId, setSelectedRecipeId] = useState(
    recipes[0]?.id || ""
  );
  const [lastSavedAt, setLastSavedAt] = useState("");
  const version=React.useRef(0);
  const posting=React.useRef(false);
  const [stockNotice,setStockNotice]=useState("");
  const [stockError,setStockError]=useState("");
  const [usageEdits,setUsageEdits]=useState({});
  const [repeat,setRepeat]=useState(false);
  const [productionCompletions, setProductionCompletions] = useState([]);
  const [showProductionCompletionModal, setShowProductionCompletionModal] = useState(false);
  const [productionCompletionRows, setProductionCompletionRows] = useState([]);
  const [productionCompletionNotes, setProductionCompletionNotes] = useState("");
  const [savingProductionCompletion, setSavingProductionCompletion] = useState(false);
  const flow = useWalkthrough(guideForMode(settings.bakingPlannerMode), preview);
  const plannerRoot = React.useRef(null);
  function switchTab(tab) {
    flow.pause();
    setActiveTab(tab);
  }
  const [guideSelectedMode, setGuideSelectedMode] = useState(
    settings.bakingPlannerMode || "basic"
  );
  const [hasLoadedCloudData, setHasLoadedCloudData] = useState(preview);

  const [recipeSearch, setRecipeSearch] = useState("");
  const recipePicker = React.useRef(null);
  const latestSave = React.useRef(null);
  React.useLayoutEffect(() => { latestSave.current = savePlannerData; });

  // Capture only fields saved by the planner, excluding search and navigation.
  const draft = useMemo(() => JSON.stringify([
    settings, recipes, env, pantryItems, productionItems, productionDate
  ]), [settings, recipes, env, pantryItems, productionItems, productionDate]);
  const [savedDraft, setSavedDraft] = useState(null);
  const [savingDraft, setSavingDraft] = useState(false);

  useEffect(() => {
    if (!savingDraft && hasUnsavedChanges && savedDraft === draft) {
      markSaved();
      setSavedDraft(null);
    }
  }, [draft, savedDraft, savingDraft, hasUnsavedChanges, markSaved]);

  function markBakingDirty() {
    if (preview) return;
    if (!hasUnsavedChanges) setSavedDraft(draft);
    markUnsaved({
      source: "Baking Planner",
      onSave: async () => {
        return await latestSave.current();
      }
    });
  }

  useEffect(() => {
    async function loadCloudData() {
      if (preview) return;
      if (!user) {
        setCloudStatus("Waiting for Firebase");
        return;
      }

      setCloudLoading(true);
      setCloudStatus("Loading cloud data...");

      try {
        const ref = doc(db, "users", user.uid, "bakingPlanner", "main");
        const snapshot = await getDocFromServer(ref);

        if (snapshot.exists()) {
          const data = snapshot.data();
          version.current=data.bakeRevision || 0;

          if (Array.isArray(data.recipes)) {
            const cloudRecipes = data.recipes.map(normalizeRecipe);
            setRecipes(cloudRecipes);
            setSelectedRecipeId(cloudRecipes[0]?.id || "");
          } else {
            setRecipes([]);
            setSelectedRecipeId("");
          }

          if (data.settings) setSettings({ ...defaultSettings, ...data.settings });
          if (data.env) setEnv(data.env);
          setProductionDate(data.productionDate || "");
          if (data.bakeDayProgress?.tasks?.length) {
            // Come back to the bake after a refresh or on another device.
            setBakeProgress(data.bakeDayProgress);
            setActiveTab("day");
          } else setBakeProgress(null);
          if (Array.isArray(data.productionItems)) {
            setProductionItems(data.productionItems);
          } else {
            setProductionItems([]);
          }

          if (Array.isArray(data.productionCompletions)) {
            setProductionCompletions(data.productionCompletions);
          } else {
            setProductionCompletions([]);
          }

          if (Array.isArray(data.pantryItems)) {
            setPantryItems(data.pantryItems.map(normalizePantryItem));
          } else {
            setPantryItems([]);
          }

          setCloudStatus("Cloud data loaded");
        } else {
          setRecipes([]);
          setSelectedRecipeId("");
          setProductionItems([]);
          setProductionCompletions([]);
          setPantryItems([]);
          setCloudStatus("No cloud save yet");
        }
        setHasLoadedCloudData(true);
      } catch (error) {
        console.error(error);
        setCloudStatus("Cloud load failed");
      } finally {
        setCloudLoading(false);
      }
    }

    loadCloudData();
  }, [user, preview]);

  useEffect(() => {
    setGuideSelectedMode(settings.bakingPlannerMode || "basic");
  }, [settings.bakingPlannerMode]);


  const productionRecipes = useMemo(() => {
    return productionItems
      .map((item) => {
        const recipe = recipes.find((r) => r.id === item.recipeId);
        if (!recipe) return null;
        return { recipe, quantity: Number(item.quantity) || 0 };
      })
      .filter(Boolean);
  }, [productionItems, recipes]);

  const plans = useMemo(() => {
    return productionRecipes
      .map(({ recipe, quantity }) =>
        calculateRecipePlan(recipe, quantity, env, settings)
      )
      .filter((plan) => plan.quantity > 0);
  }, [productionRecipes, env, settings]);

  // Fitting several doughs together takes a moment, so let typing finish first.
  const schedulePlans = useDeferredValue(plans);
  const scheduleSettings = useDeferredValue(settings);
  const bakeDay = useMemo(() => planBakeDay(schedulePlans, scheduleSettings), [schedulePlans, scheduleSettings]);
  const bakeDate = productionDate || getTodayISODate();

  // Checked-off steps save by themselves, apart from recipe and plan edits.
  function saveBakeProgress(next) {
    setBakeProgress(next);
    setBakeProgressError("");
    if (preview || !user) return;
    const ref = doc(db, "users", user.uid, "bakingPlanner", "main");
    const count = ++progressCount.current;
    setProgressStatus("Saving…");
    progressSave.current = progressSave.current.then(() =>
      setDoc(ref, { bakeDayProgress: next ? JSON.parse(JSON.stringify(next)) : null }, { mergeFields: ["bakeDayProgress"] })
    ).then(() => {
      if (count === progressCount.current) setProgressStatus("Progress saved");
    }).catch(error => {
      console.error(error);
      setProgressStatus("Not saved");
      setBakeProgressError("Your last step didn’t save. Check your connection. You can keep baking on this screen.");
    });
  }

  const totals = useMemo(() => {
    const flourMap = {};

    let doughWeight = 0;
    let starterG = 0;
    let waterG = 0;
    let saltG = 0;
    let units = 0;

    plans.forEach((plan) => {
      doughWeight += plan.doughWeight;
      starterG += plan.starterG;
      waterG += plan.waterG;
      saltG += plan.saltG;
      units += plan.quantity;

      plan.flourBreakdown.forEach((f) => {
        flourMap[f.name] = (flourMap[f.name] || 0) + f.grams;
      });


    });

    const ingredientBuffer = 1 + settings.ingredientBufferPct / 100;

    return {
      doughWeight,
      starterG,
      waterG,
      saltG,
      units,
      flourMap,
      bufferedStarterG: starterG * (1 + settings.levainBufferPct / 100),
      bufferedFlourMap: Object.fromEntries(
        Object.entries(flourMap).map(([k, v]) => [k, v * ingredientBuffer])
      ),
      bufferedWaterG: waterG * ingredientBuffer,
      bufferedSaltG: saltG * ingredientBuffer
    };
  }, [plans, settings]);

  const levain = useMemo(() => {
    const totalLevain = totals.bufferedStarterG;
    const preset = starterFeedingPresets[settings.starterFeedingPreset];
    const seedParts = Math.max(0, Number(preset?.seed ?? settings.starterSeedParts) || 0);
    const flourParts = Math.max(0, Number(preset?.flour ?? settings.starterFlourParts) || 0);
    const waterParts = Math.max(0, Number(preset?.water ?? settings.starterWaterParts) || 0);
    const totalParts = seedParts + flourParts + waterParts;

    if (totalParts <= 0 || totalLevain <= 0) {
      return {
        totalLevain,
        flour: 0,
        water: 0,
        seedStarter: 0,
        seedParts,
        flourParts,
        waterParts,
        ratioLabel: `${seedParts}:${flourParts}:${waterParts}`
      };
    }

    const seedStarter = (totalLevain * seedParts) / totalParts;
    const flour = (totalLevain * flourParts) / totalParts;
    const water = (totalLevain * waterParts) / totalParts;

    return {
      totalLevain,
      flour,
      water,
      seedStarter,
      seedParts,
      flourParts,
      waterParts,
      ratioLabel: `${seedParts}:${flourParts}:${waterParts}`
    };
  }, [
    totals.bufferedStarterG,
    settings.starterFeedingPreset,
    settings.starterSeedParts,
    settings.starterFlourParts,
    settings.starterWaterParts
  ]);

  const warnings = useMemo(() => {
    const list = [];
    const totalOvenLoads = plans.reduce((sum, p) => sum + p.ovenLoads, 0);
    const maxBatch = plans.some((p) => p.batchesByMixer > 1);

    if (maxBatch) {
      list.push(
        "One or more products exceed mixer or recipe batch capacity and need split batches."
      );
    }

    list.push(...bakeDay.warnings);

    if (totalOvenLoads > 6) {
      list.push(
        "This bake needs " + totalOvenLoads + " oven loads. Check the start time in Bake Day."
      );
    }

    if (env.tempF >= settings.baselineTempF + 6) {
      list.push("Room is warm compared with baseline. Watch bulk fermentation closely.");
    }

    if (env.tempF <= settings.baselineTempF - 6) {
      list.push("Room is cool compared with baseline. Expect slower fermentation.");
    }

    return list;
  }, [plans, settings, env, bakeDay]);

  const selectedRecipe =
    recipes.find((r) => r.id === selectedRecipeId) || recipes[0] || null;

  const fixedRecipe = selectedRecipe && getRecipeIngredientMode(selectedRecipe) === "weight";

  const activePantryEditItem =
    pantryItems.find((item) => item.id === activePantryEditId) || null;

  function recipeMeasure(field,base="g") {
    const measures = selectedRecipe.measures || {};
    return {
      unit:base,base,...measures[field],
      save: next => updateRecipeField("measures", {...measures, [field]:next})
    };
  }

  function pantryMeasure(item,field,update) {
    const base = field === "packageSize" ? item.packageUnit : item.onHandUnit;
    const measures = item.measures || {};
    return {
      unit:base, ...measures[field], base,
      factors:{...measures[field]?.factors,...item.conversions},
      subject:[item.name, field === "packageSize" ? "Package size" :
        field === "quantityOnHand" ? "Quantity on hand" : "Low stock alert"].filter(Boolean).join(" · "),
      save: next => {
        update("conversions",next.factors);
        const updated = Object.fromEntries(Object.entries(measures).map(([key,m]) =>
          [key,{...m,factors:next.factors}]));
        update("measures",{...updated,[field]:next});
      }
    };
  }

  function getRecipeIngredientPantryId(ingredient) {
    if (ingredient?.pantryItemId) return ingredient.pantryItemId;

    const match = findPantryMatch(ingredient?.name, pantryItems);
    return match?.id || "";
  }

  const availableRecipesForCycle = useMemo(() => {
    const usedIds = new Set(productionItems.map((item) => item.recipeId));
    return recipes.filter((recipe) => !usedIds.has(recipe.id));
  }, [recipes, productionItems]);

  function setBakingPlannerMode(mode) {
    markBakingDirty();
    setSettings((previous) => {
      const next = {
        ...previous,
        bakingPlannerMode: mode
      };

      return next;
    });
  }

  async function setBakingPlannerModePreference(mode) {
    const cleanMode = mode === "advanced" ? "advanced" : "basic";
    const nextSettings = {
      ...settings,
      bakingPlannerMode: cleanMode
    };

    setSettings(nextSettings);

    if (!user) return;

    try {
      const ref = doc(db, "users", user.uid, "bakingPlanner", "main");

      await setDoc(
        ref,
        {
          settings: nextSettings,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (error) {
      console.error(error);
    }
  }

  const isAdvancedMode = settings.bakingPlannerMode === "advanced";
  const trimmedStarterName = String(settings.starterName || "").trim();
  const shouldUseStarterName = Boolean(
    trimmedStarterName && settings.useStarterNameInLabels
  );
  const starterDisplayName = shouldUseStarterName
    ? trimmedStarterName
    : "Preferment";
  const starterRecipeLabel = shouldUseStarterName
    ? trimmedStarterName
    : "Starter / Levain";
  const starterNeededLabel = shouldUseStarterName
    ? `${trimmedStarterName} Needed`
    : "Preferment Needed";
  const starterBufferSub = shouldUseStarterName
    ? `includes ${settings.levainBufferPct}% ${trimmedStarterName} buffer`
    : `includes ${settings.levainBufferPct}% preferment buffer`;
  const starterBuilderTitle = shouldUseStarterName
    ? `${trimmedStarterName} Builder`
    : "Starter / Preferment Builder";
  const starterBuilderDescription = shouldUseStarterName
    ? `This uses the total ${trimmedStarterName} required across the active bake plan and adds your saved buffer.`
    : "This uses the total starter or preferment required across the active bake plan and adds your saved buffer.";
  const starterHydrationLabel = shouldUseStarterName
    ? `${trimmedStarterName} Hydration`
    : "Starter Hydration";
  const starterBufferLabel = shouldUseStarterName
    ? `${trimmedStarterName} Buffer`
    : "Preferment Buffer";
  const matureStarterPullLabel = shouldUseStarterName
    ? `Mature ${trimmedStarterName}`
    : "Mature Starter / Preferment";
  const starterSeedLabel = shouldUseStarterName
    ? `Seed ${trimmedStarterName} Estimate`
    : "Seed Starter / Preferment Estimate";
  const starterFlourSub = shouldUseStarterName
    ? `for ${trimmedStarterName} at ${settings.starterHydrationPct}% hydration`
    : `${settings.starterHydrationPct}% hydration`;
  const starterWaterSub = shouldUseStarterName
    ? `for ${trimmedStarterName}`
    : "for preferment build";
  const starterFeedRatioLabel = `Feeding ratio ${levain.ratioLabel || "1:2:2"}`;
  const starterFlourLabel = shouldUseStarterName
    ? `Flour to Feed ${trimmedStarterName}`
    : "Flour to Feed";
  const starterWaterLabel = shouldUseStarterName
    ? `Water to Feed ${trimmedStarterName}`
    : "Water to Feed";

  const ingredientPullRows = useMemo(() => {
    const rows = [];
    const ingredientBuffer = 1 + settings.ingredientBufferPct / 100;

    Object.entries(totals.bufferedFlourMap).forEach(([name, grams]) => {
      rows.push(buildIngredientPullRow(name, grams, pantryItems));
    });

    rows.push(
      buildIngredientPullRow("Water", plans.reduce((sum,p)=>sum+p.initialWaterG,0)*ingredientBuffer, pantryItems, {
        isNonCosted: true
      })
    );

    const bassinageWaterG = plans.reduce(
      (sum, plan) => sum + (plan.bassinageWaterG || 0),
      0
    ) * ingredientBuffer;

    if (bassinageWaterG > 0) {
      rows.push(
        buildIngredientPullRow("Bassinage Water", bassinageWaterG, pantryItems, {
          isNonCosted: true
        })
      );
    }

    rows.push(
      buildIngredientPullRow(
        matureStarterPullLabel,
        totals.bufferedStarterG,
        pantryItems,
        { isNonCosted: true }
      )
    );

    rows.push(buildIngredientPullRow("Salt", totals.bufferedSaltG, pantryItems));

    for (const plan of plans) {
      plan.otherBreakdown.forEach((item,index)=>{
        const pantryItemId=plan.recipe.otherIngredients[index].pantryItemId;
        rows.push(buildIngredientPullRow(item.name,item.grams*ingredientBuffer,pantryItems,{pantryItemId,exactOnly:plan.recipe.builder==="custom"}));
      });
    }
    const combined=new Map();
    for(const row of rows.filter(r=>r.grams>0)) {
      const id=row.pantryItem?.id || "unmatched:"+row.name;
      const previous=combined.get(id);
      if(!previous) combined.set(id,row);
      else {
        previous.grams+=row.grams;
        previous.estimatedCost+=row.estimatedCost;
        previous.packageCount+=row.packageCount;
      }
    }
    return Array.from(combined.values());
  }, [
    totals.bufferedFlourMap,
    totals.bufferedWaterG,
    totals.bufferedStarterG,
    totals.bufferedSaltG,
    plans,
    settings.ingredientBufferPct,
    pantryItems,
    matureStarterPullLabel
  ]);

  const ingredientPullTotalCost = ingredientPullRows.reduce(
    (sum, row) => sum + (row.estimatedCost || 0),
    0
  );

  const inventoryAlerts = ingredientPullRows
    .filter((row) => row.pantryItem?.trackInventory)
    .map((row) => ({
      row,
      inventory: getInventoryStatus(row)
    }))
    .filter(({ inventory }) => inventory.status === "short" || inventory.status === "low");

  const lowStockPantryItems = pantryItems
    .filter((item) => item.trackInventory)
    .filter((item) => {
      const onHand = Number(item.quantityOnHandGrams) || 0;
      if (onHand <= 0) return true;

      if (item.lowStockAlertMode === "package") {
        const threshold = Number(item.lowStockPackageThreshold) || 0;
        return threshold > 0 && getRemainingPackageCount(item) <= threshold;
      }

      return (
        Number(item.lowStockThresholdGrams) > 0 &&
        onHand <= Number(item.lowStockThresholdGrams)
      );
    });

  const planCostRows = useMemo(() => {
    return plans.map((plan) => ({
      plan,
      cost: calculatePlanIngredientCost(
        plan,
        pantryItems,
        matureStarterPullLabel,
        false,
        settings.ingredientBufferPct
      )
    }));
  }, [plans, pantryItems, matureStarterPullLabel, settings.ingredientBufferPct]);

  const bakeCycleIngredientCost = planCostRows.reduce(
    (sum, row) => sum + (row.cost.totalCost || 0),
    0
  );

  const bakeCycleMatchedIngredientCount = planCostRows.reduce(
    (sum, row) => sum + row.cost.matchedRows,
    0
  );

  const bakeCycleIngredientCount = planCostRows.reduce(
    (sum, row) => sum + row.cost.totalRows,
    0
  );

  const averageIngredientCostPerUnit =
    totals.units > 0 ? bakeCycleIngredientCost / totals.units : 0;

  const selectedRecipePreviewPlan = useMemo(() => {
    if (!selectedRecipe) return null;

    return calculateRecipePlan(selectedRecipe, 1, env, settings);
  }, [selectedRecipe, env, settings]);

  const selectedRecipeCostPreview = useMemo(() => {
    if (!selectedRecipePreviewPlan) return null;

    return calculatePlanIngredientCost(
      selectedRecipePreviewPlan,
      pantryItems,
      matureStarterPullLabel,
      false,
      settings.ingredientBufferPct
    );
  }, [selectedRecipePreviewPlan, pantryItems, matureStarterPullLabel, settings.ingredientBufferPct]);

  function updateSettingField(field, value) {
    markBakingDirty();
    setSettings((previous) => ({
      ...previous,
      [field]: value
    }));
  }

  function updateStarterFeedingPreset(value) {
    markBakingDirty();
    const preset = starterFeedingPresets[value];

    setSettings((previous) => ({
      ...previous,
      starterFeedingPreset: value,
      starterSeedParts: preset ? preset.seed : previous.starterSeedParts,
      starterFlourParts: preset ? preset.flour : previous.starterFlourParts,
      starterWaterParts: preset ? preset.water : previous.starterWaterParts
    }));
  }

  function plannerPayload() {
    const normalizedPantryItems = pantryItems.map(normalizePantryItem);

    const normalizedRecipes = recipes.map((recipe) => {
      const normalizedRecipe = normalizeRecipe(recipe);
      const unitsPerBatch =
        Number(normalizedRecipe.productDirectory?.unitsPerBatch) ||
        Number(normalizedRecipe.ovenCapacityUnits) ||
        1;

      const unitPlan = calculateRecipePlan(normalizedRecipe, 1, env, settings);
      const unitCost = calculatePlanIngredientCost(
        unitPlan,
        normalizedPantryItems,
        matureStarterPullLabel,
        false,
        settings.ingredientBufferPct
      );

      const batchIngredientCost = unitCost.costPerUnit * unitsPerBatch;

      return {
        ...normalizedRecipe,
        productDirectory: {
          ...normalizedRecipe.productDirectory,
          batchIngredientCost,
          costPerUnit: unitCost.costPerUnit,
          matchedIngredientCount: unitCost.matchedRows,
          totalIngredientCount: unitCost.totalRows
        },
        pricingSummary: {
          totalCost: batchIngredientCost,
          costPerUnit: unitCost.costPerUnit,
          matchedIngredientCount: unitCost.matchedRows,
          totalIngredientCount: unitCost.totalRows
        }
      };
    });


    const live=planBakeDay(plans,settings);
    const bakeStart=live.start===null || !productionDate ? null : {
      date:new Date(Date.UTC(...productionDate.split("-").map((n,i)=>i===1?n-1:Number(n)))+Math.floor(live.start/1440)*864e5).toISOString().slice(0,10),
      time:[Math.floor(live.start/60)-Math.floor(live.start/1440)*24,((live.start%60)+60)%60].map(n=>String(n).padStart(2,"0")).join(":")};
    return {bakeStart,recipes:normalizedRecipes,settings,env,productionDate,productionItems,pantryItems:normalizedPantryItems};
  }

  async function persistBake(change) {
    const payload=plannerPayload();
    const apply=history=>change?changeBake(payload.pantryItems,history,change):{};
    if(preview) return apply(productionCompletions);
    if(!user || !hasLoadedCloudData) throw Error("Sign in and reload the planner.");
    const expected=version.current;
    const ref=doc(db,"users",user.uid,"bakingPlanner","main");
    const writeGoods=change?.record?.addedToInventory
      ? await bakeInventoryWriter(user.uid,change.record.items) : null;
    const result=await runTransaction(db,async tx=>{
      const data=(await tx.get(ref)).data() || {};
      if((data.bakeRevision || 0)!==expected)
        throw Error("Your planner changed elsewhere. Reload before saving.");
      const next=apply(data.productionCompletions || []);
      if(writeGoods) await writeGoods(tx);
      tx.set(ref,{...payload,...next,bakeRevision:expected+1,updatedAt:serverTimestamp()},{merge:true});
      return next;
    });
    version.current=expected+1;
    return result;
  }

  async function savePlannerData() {
    if (preview || posting.current) return false;
    const savedTime = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit"
    });

    if (!user || !hasLoadedCloudData) return false;

    setCloudLoading(true);
    setSavingDraft(true);
    setCloudStatus("Saving to cloud...");

    try {
      await persistBake();
      flow.signal("save");
      setLastSavedAt(savedTime);
      setCloudStatus(`Cloud saved at ${savedTime}`);
      // New edits during the request must stay pending.
      setSavedDraft(draft);
    } catch (error) {
      console.error(error);
      setCloudStatus(error.message || "Cloud save failed");
      return false;
    } finally {
      setSavingDraft(false);
      setCloudLoading(false);
    }
  }

  function updateRecipeIngredientMode(mode) {
    markBakingDirty();
    if (!selectedRecipe) return;

    const nextMode = mode === "weight" ? "weight" : "percentage";
    const currentMode = getRecipeIngredientMode(selectedRecipe);

    if (currentMode === nextMode) return;

    const previewPlan = calculateRecipePlan(selectedRecipe, 1, env, settings);
    const fixed = nextMode === "weight";
    const flour = previewPlan.baseFlourG;
    if (!fixed && !flour) {
      window.alert("Add flour before switching to baker’s percentages.");
      return;
    }
    setRecipes(prev => prev.map(recipe => recipe.id !== selectedRecipe.id ? recipe :
      convertIngredientMode(recipe,nextMode,previewPlan)));

  }

  function updateRecipeField(field, value) {
    if (field === "name" && value.trim()) flow.signal("name");
    markBakingDirty();
    if (!selectedRecipe) return;

    setRecipes((prev) =>
      prev.map((r) => {
        if (r.id !== selectedRecipe.id) return r;

        const next = { ...r, [field]: value };
        if (field === "mixingMethod" && value !== "straight" && !Number(r.process?.autolyseMin)) {
          next.process = {...r.process, autolyseMin:30};
        }
        if (field.endsWith("WeightG")) next.explicitAmounts = {...r.explicitAmounts,[field]:true};

        if (field === "preBakeUnitWeight" || field === "bakeLossPct") {
          const preBake =
            field === "preBakeUnitWeight"
              ? Number(value) || 0
              : Number(next.preBakeUnitWeight) || 0;
          const bakeLoss =
            field === "bakeLossPct"
              ? Number(value) || 0
              : Number(next.bakeLossPct) || 0;

          next.finishedUnitWeight = preBake * (1 - bakeLoss / 100);
        }

        if (field === "initialHydrationPct" || field === "bassinagePct") {
          const initial =
            field === "initialHydrationPct"
              ? Number(value) || 0
              : Number(next.initialHydrationPct) || 0;
          const bassinage =
            field === "bassinagePct"
              ? Number(value) || 0
              : Number(next.bassinagePct) || 0;

          next.hydrationPct = initial + bassinage;
        }

        if (field === "hydrationPct") {
          next.initialHydrationPct = Number(value) || 0;
          next.bassinagePct = 0;
          next.useBassinage = false;
        }

        return next;
      })
    );
  }

  function updateRecipeProductDirectoryField(field, value) {
    markBakingDirty();
    if (!selectedRecipe) return;

    setRecipes((prev) =>
      prev.map((recipe) =>
        recipe.id === selectedRecipe.id
          ? {
              ...recipe,
              productDirectory: {
                ...(recipe.productDirectory || {}),
                [field]: value
              }
            }
          : recipe
      )
    );
  }

  function toggleRecipeProductDirectory(value) {
    markBakingDirty();
    if (!selectedRecipe) return;

    setRecipes((prev) =>
      prev.map((recipe) => {
        if (recipe.id !== selectedRecipe.id) return recipe;

        return {
          ...recipe,
          listInProductDirectory: value,
          productDirectory: {
            productName: recipe.productDirectory?.productName || recipe.name || "",
            sellingUnit: recipe.productDirectory?.sellingUnit || recipe.unitsLabel || "unit",
            unitsPerBatch:
              recipe.productDirectory?.unitsPerBatch !== undefined
                ? Number(recipe.productDirectory.unitsPerBatch) || 0
                : Number(recipe.ovenCapacityUnits) || 1,
            laborHoursPerBatch:
              recipe.productDirectory?.laborHoursPerBatch !== undefined
                ? Number(recipe.productDirectory.laborHoursPerBatch) || 0
                : 0,
            notes: recipe.productDirectory?.notes || ""
          }
        };
      })
    );
  }

  function updateRecipeProcess(field, value) {
    markBakingDirty();
    setRecipes((prev) =>
      prev.map((r) =>
        r.id === selectedRecipe.id
          ? {
              ...r,
              ...(!isAdvancedMode && field === "autolyseMin" && Number(value) > 0 && r.mixingMethod === "straight"
                ? { mixingMethod: "autolyse" } : {}),
              process: {
                ...normalizeRecipe(r).process,
                [field]: Number(value) || 0
              }
            }
          : r
      )
    );
  }

  function updateFlourType(index, field, value) {
    markBakingDirty();
    setRecipes((prev) =>
      prev.map((recipe) => {
        if (recipe.id !== selectedRecipe.id) return recipe;

        const flourTypes = recipe.flourTypes.map((item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                ...(field === "name" ? {measure:null} : {}),
                ...(field === "grams" ? {explicitAmounts:{grams:true}} : {}),
                [field]: field === "pct" || field === "grams" ? Number(value) : value
              }
            : item
        );

        return { ...recipe, flourTypes };
      })
    );
  }

  function addFlourType() {
    markBakingDirty();
    setRecipes((prev) =>
      prev.map((recipe) =>
        recipe.id === selectedRecipe.id
          ? {
              ...recipe,
              flourTypes: [...recipe.flourTypes, { name: "New Flour", pct: 0, grams: 0 }]
            }
          : recipe
      )
    );
  }

  function deleteFlourType(index) {
    markBakingDirty();
    setRecipes((prev) =>
      prev.map((recipe) => {
        if (recipe.id !== selectedRecipe.id) return recipe;

        const flourTypes = recipe.flourTypes.filter((_, itemIndex) => itemIndex !== index);

        return {
          ...recipe,
          flourTypes: flourTypes.length
            ? flourTypes
            : [{ name: "Bread Flour", pct: 100, grams: 0 }]
        };
      })
    );
  }

  function updateOtherIngredient(index, field, value) {
    markBakingDirty();
    if (!selectedRecipe) return;

    setRecipes((prev) =>
      prev.map((recipe) => {
        if (recipe.id !== selectedRecipe.id) return recipe;

        const otherIngredients = recipe.otherIngredients.map((item, itemIndex) => {
          if (itemIndex !== index) return item;

          if (field === "pantryItemId") {
            const pantryItem = pantryItems.find((saved) => saved.id === value);

            return {
              ...item,
              pantryItemId: value,
              measure: null,
              name: pantryItem?.name || item.name || ""
            };
          }

          return {
            ...item,
            ...(field === "grams" ? {explicitAmounts:{grams:true}} : {}),
            [field]: field === "pct" || field === "grams" ? Number(value) : value
          };
        });

        return { ...recipe, otherIngredients };
      })
    );
  }

  function addOtherIngredient() {
    markBakingDirty();
    if (!selectedRecipe) return;

    const firstPantryItem = pantryItems[0] || null;

    setRecipes((prev) =>
      prev.map((recipe) =>
        recipe.id === selectedRecipe.id
          ? {
              ...recipe,
              otherIngredients: [
                ...recipe.otherIngredients,
                {
                  pantryItemId: firstPantryItem?.id || "",
                  name: firstPantryItem?.name || "",
                  pct: 1,
                  grams: 0
                }
              ]
            }
          : recipe
      )
    );
  }

  function updateQuickRecipeIngredient(field, value) {
    setQuickRecipeIngredient((previous) => ({
      ...previous,
      [field]: value
    }));
  }

  function quickAddRecipeIngredient() {
    const cleanName = String(quickRecipeIngredient.name || "").trim();

    if (!cleanName || !selectedRecipe) return;

    markBakingDirty();

    const item = normalizePantryItem({
      ...quickRecipeIngredient,
      id: makeId("pantry"),
      name: cleanName,
      source: String(quickRecipeIngredient.source || "").trim(),
      notes: String(quickRecipeIngredient.notes || "").trim()
    });

    setPantryItems((previous) =>
      [...previous, item].sort((a, b) => a.name.localeCompare(b.name))
    );

    setRecipes((prev) =>
      prev.map((recipe) =>
        recipe.id === selectedRecipe.id
          ? {
              ...recipe,
              otherIngredients: [
                ...recipe.otherIngredients,
                {
                  pantryItemId: item.id,
                  name: item.name,
                  pct: 1,
                  grams: 0
                }
              ]
            }
          : recipe
      )
    );

    setQuickRecipeIngredient(blankPantryItem);
    setShowQuickRecipeIngredient(false);
  }

  function deleteOtherIngredient(index) {
    markBakingDirty();
    setRecipes((prev) =>
      prev.map((recipe) =>
        recipe.id === selectedRecipe.id
          ? {
              ...recipe,
              otherIngredients: recipe.otherIngredients.filter(
                (_, itemIndex) => itemIndex !== index
              )
            }
          : recipe
      )
    );
  }

  function addRecipeToCycle(recipeId) {
    if (!recipeId) return;
    markBakingDirty();

    setProductionItems((prev) => {
      if (prev.some((item) => item.recipeId === recipeId)) return prev;
      return [...prev, { recipeId, quantity: recipes.find(r=>r.id===recipeId)?.yieldCount || 0 }];
    });
  }

  function updateCycleQuantity(recipeId, quantity) {
    if (Number(quantity) > 0) flow.signal("scale");
    markBakingDirty();
    setProductionItems((prev) =>
      prev.map((item) =>
        item.recipeId === recipeId
          ? { ...item, quantity: Math.max(0, Number(quantity) || 0) }
          : item
      )
    );
  }

  function removeRecipeFromCycle(recipeId) {
    markBakingDirty();
    setProductionItems((prev) => prev.filter((item) => item.recipeId !== recipeId));
  }

  function clearCycle() {
    if (!productionItems.length || !window.confirm("Clear all products and the date from this bake plan? Saved recipes will stay in your library.")) return;
    setProductionDate("");
    markBakingDirty();
    setProductionItems([]);
  }

  const templates=settings.customTemplates || [];
  function addCustom(template) {
    const recipe=normalizeRecipe(newCustom(template));
    markBakingDirty();
    setRecipes(prev=>[...prev,recipe]);
    setSelectedRecipeId(recipe.id);
    setRecipeSearch("");
    setActiveTab("recipes");
    requestAnimationFrame(()=>document.querySelector(".bakingPlanner .customRecipe .customBasics input")?.focus());
  }

  function changeCustom(changes) {
    markBakingDirty();
    setRecipes(prev=>prev.map(r=>r.id===selectedRecipeId?normalizeRecipe({...r,...changes}):r));
  }

  function addRecipe() {
    setRecipeSearch("");
    markBakingDirty();
    const id = `recipe-${Date.now()}`;

    const base = normalizeRecipe({
      id,
      name: "New Recipe",
      category: "Custom",
      unitsLabel: "units",
      vesselType: "Tray / Pan",
      preBakeUnitWeight: 560,
      finishedUnitWeight: 504,
      bakeLossPct: 10,
      mixingMethod: "straight",
      useBassinage: false,
      initialHydrationPct: 70,
      bassinagePct: 0,
      batchMaxDoughG: settings.mixerCapacityG || 7000,
      ovenCapacityUnits: 12,
      flourTypes: [{ name: "Bread Flour", pct: 100, grams: 0 }],
      hydrationPct: 70,
      hydrationWeightG: 0,
      initialHydrationWeightG: 0,
      bassinageWeightG: 0,
      starterPct: 20,
      starterWeightG: 0,
      starterHydrationPct: settings.starterHydrationPct || 100,
      ingredientMode: "percentage",
      saltPct: 2,
      saltWeightG: 0,
      otherIngredients: [],
      process: {
        autolyseMin: 0,
        mixMin: 10,
        bulkMin: 240,
        foldCount: 2,
        foldIntervalMin: 30,
        foldDurationMin: 5,
        divideAndPreshapeMin: 10,
        benchRestMin: 20,
        finalShapeMin: 10,
        finalProofMin: 90,
        bakeTempF: 425,
        bakeMin: 30,
        coolMin: 60
      }
    });

    flow.signal("library");
    setRecipes((prev) => [...prev, base]);
    setSelectedRecipeId(id);
    setActiveTab("recipes");
  }

  function duplicateRecipe() {
    setRecipeSearch("");
    markBakingDirty();
    const id = `${selectedRecipe.id}-copy-${Date.now()}`;
    setRecipes((prev) => [
      ...prev,
      normalizeRecipe({ ...selectedRecipe, id, name: `${selectedRecipe.name} Copy` })
    ]);
    setSelectedRecipeId(id);
  }

  function deleteRecipe(id) {
    if (!window.confirm("Delete this recipe from the library and the current bake plan?")) return;
    markBakingDirty();
    const remainingRecipes = recipes.filter((r) => r.id !== id);

    setRecipes(remainingRecipes);
    setProductionItems((prev) => prev.filter((item) => item.recipeId !== id));
    setSelectedRecipeId(remainingRecipes[0]?.id || "");
  }

  function updatePantryDraft(field, value) {
    setPantryDraft((previous) => ({
      ...previous,
      [field]: value
    }));
  }

  function addPantryItem() {
    const cleanName = String(pantryDraft.name || "").trim();

    if (!cleanName) return;

    markBakingDirty();

    const item = normalizePantryItem({
      ...pantryDraft,
      id: makeId("pantry"),
      name: cleanName,
      source: String(pantryDraft.source || "").trim(),
      notes: String(pantryDraft.notes || "").trim()
    });

    setPantryItems((previous) =>
      [...previous, item].sort((a, b) => a.name.localeCompare(b.name))
    );
    flow.signal("pantry", cleanName + (preview ? " added to the sample." : " added. Use Save Changes to keep this draft."));
    setPantryDraft(blankPantryItem);
  }

  function updatePantryItem(itemId, field, value) {
    markBakingDirty();

    setPantryItems((previous) =>
      previous.map((item) =>
        item.id === itemId
          ? normalizePantryItem(editPantryField(item,field,value))
          : item
      )
    );
  }

  function deletePantryItem(itemId) {
    markBakingDirty();
    setPantryItems((previous) => previous.filter((item) => item.id !== itemId));

    if (activePantryEditId === itemId) {
      setActivePantryEditId("");
    }
  }

  const usage=useMemo(()=>usageForBake(productionCompletionRows,recipes,pantryItems,env,settings,usageEdits),
    [productionCompletionRows,recipes,pantryItems,env,settings,usageEdits]);
  const cycle=JSON.stringify([productionDate || getTodayISODate(),
    productionCompletionRows.map(row=>[row.recipeId,row.plannedUnits]).sort()]);
  const duplicated=productionCompletions.some(entry=>entry.cycle===cycle);
  const blocked=savingProductionCompletion || savingDraft || usage.lines.some(l=>l.invalid)
    || (duplicated && !repeat) || !productionCompletionRows.some(row=>row.actualUnits>0);

  async function postStock(change) {
    if(posting.current || savingDraft) return;
    posting.current=true;
    setSavingProductionCompletion(true);
    setStockError("");
    try {
      const result=await persistBake(change);
      setStockNotice(change.undo?"Pantry restored.":"Bake recorded. "+(change.record.usage.length?
        "Deducted "+change.record.usage.map(l=>formatNumber(l.grams,3)+" g "+l.name).join(", ")+".":"No ingredients deducted."));
      setPantryItems(result.pantryItems);
      setProductionCompletions(result.productionCompletions);
      setShowProductionCompletionModal(false);
      setProductionCompletionRows([]);
      setProductionCompletionNotes("");
      if(!preview) {
        setSavedDraft(JSON.stringify([settings,recipes,env,result.pantryItems,productionItems,productionDate]));
        setCloudStatus(change.undo?"Pantry stock restored":"Production saved");
      }
      if(!change.undo) flow.signal("finish","Production recorded.");
    } catch(error) {
      setStockError(error.message || "Could not save the pantry update.");
    } finally {
      posting.current=false;
      setSavingProductionCompletion(false);
    }
  }

  function openProductionCompletionModal() {
    setStockNotice("");
    setUsageEdits({});
    setStockError("");
    setRepeat(false);
    const rows = planCostRows.map(({ plan, cost }) => {
      const recipe = plan.recipe;
      const productName = getBakingProductName(recipe);
      const unitLabel = getBakingProductUnit(recipe);
      const plannedUnits = Number(plan.quantity) || 0;

      return {
        id: recipe.id,
        recipeId: recipe.id,
        recipeName: recipe.name || productName,
        productId: getBakingProductId(recipe),
        productName,
        category: getBakingProductCategory(recipe),
        unitLabel,
        plannedUnits,
        actualUnits: plannedUnits,
        costPerUnit: cost.costPerUnit || recipe.pricingSummary?.costPerUnit || recipe.productDirectory?.costPerUnit || 0,
        totalIngredientCost: cost.totalCost || 0,
        matchedIngredientCount: cost.matchedRows || 0,
        totalIngredientCount: cost.totalRows || 0
      };
    });

    setProductionCompletionRows(rows);
    setProductionCompletionNotes("");
    setShowProductionCompletionModal(true);
  }

  function updateProductionCompletionRow(recipeId, field, value) {
    setUsageEdits({});
    setProductionCompletionRows((previous) =>
      previous.map((row) =>
        row.recipeId === recipeId
          ? {
              ...row,
              [field]: field === "actualUnits" ? Math.max(0, Number(value) || 0) : value
            }
          : row
      )
    );
  }

  async function saveProductionCompletion({ addToInventory = false } = {}) {
    if(blocked) return;
    const completedAt = new Date();
    const completionRecord = {
      id: makeId("production-completion"),cycle,
      usage:usage.lines.filter(l=>l.grams>0).map(({id,name,grams})=>({id,name,grams})),
      productionDate: productionDate || getTodayISODate(),
      completedAt: completedAt.toISOString(),
      notes: productionCompletionNotes.trim(),
      addedToInventory: Boolean(addToInventory),
      items: productionCompletionRows.map((row) => ({
        recipeId: row.recipeId,
        recipeName: row.recipeName,
        productId: row.productId,
        productName: row.productName,
        category: row.category,
        unitLabel: row.unitLabel,
        plannedUnits: Number(row.plannedUnits) || 0,
        actualUnits: Number(row.actualUnits) || 0,
        costPerUnit: Number(row.costPerUnit) || 0,
        totalIngredientCost: Number(row.costPerUnit) * Number(row.actualUnits) || 0,
        matchedIngredientCount: Number(row.matchedIngredientCount) || 0,
        totalIngredientCount: Number(row.totalIngredientCount) || 0
      }))
    };

    await postStock({record:completionRecord,repeat});
  }

  function openPantryEditorFromPull(row) {
    if (row?.pantryItem?.id) {
      setActivePantryEditId(row.pantryItem.id);
      return;
    }

    if (!row?.isNonCosted) {
      switchTab("pantry");
      setPantryDraft((previous) => ({
        ...previous,
        name: row?.name || ""
      }));
    }
  }

  function closeBakingGuide() {

    if (!settings.bakingPlannerMode) {
      flow.setMenu("home");
      setBakingPlannerModePreference(guideSelectedMode || "basic");
    }


  }

  const visibleRecipes = recipes.filter(recipe =>
    [recipe.name, recipe.category].some(text =>
      String(text || "").toLowerCase().includes(recipeSearch.trim().toLowerCase())
    )
  );

  if (!hasLoadedCloudData) return (
    <section className="workspacePanel" role="status">
      {cloudStatus === "Cloud load failed" ? <>
        <p>Could not load Baking Planner. Your Firebase data has not been changed.</p>
        <button className="primaryButton" onClick={() => window.location.reload()}>Retry</button>
      </> : "Loading Baking Planner…"}
    </section>
  );

  return (
    <div ref={plannerRoot} className="modulePage bakingPlanner bakingPlannerShared">
      {hasLoadedCloudData && !cloudLoading && !settings.bakingPlannerMode ? (
        <ModuleGuideModal
          isOpen={!settings.bakingPlannerMode}
          moduleKey="bakingPlanner"
          title="Choose your baking workflow"
          onClose={closeBakingGuide}
        >
          <p>Pick a mode, then choose Got It to open the guide. You can change modes later in Settings.</p>
          <BakingPlannerGuideContent modeOnly
            selectedMode={guideSelectedMode}
            onSelectMode={setGuideSelectedMode}
          />
        </ModuleGuideModal>
      ) : null}

      {settings.bakingPlannerMode && <Walkthrough
        setup={<fieldset className="walkMode">
          <legend>Choose your baking mode</legend>
          {["basic", "advanced"].map(mode => (
            <button key={mode} type="button" aria-pressed={settings.bakingPlannerMode === mode}
              onClick={() => { if (mode !== settings.bakingPlannerMode) setBakingPlannerMode(mode); }}>
              {mode === "basic" ? "Basic" : "Advanced"}
            </button>
          ))}
          <small>{isAdvancedMode ? "Includes mixing methods and split water additions (bassinage)." : "Covers recipes, folds, rests and bake times with fewer settings."}
            {!preview && " Save Changes keeps your mode."}</small>
        </fieldset>}
        flow={flow} root={plannerRoot} view={activeTab} changeView={setActiveTab}
        dirty={hasUnsavedChanges} suspended={showProductionCompletionModal || !!activePantryEditItem}
        reference={<BakingPlannerGuideContent />}
        step={flow.id && bakingStep(flow.id, {
          advanced: isAdvancedMode, recipe: selectedRecipe, hasRecipes: recipes.length > 0, hasUnits: totals.units > 0,
          weights: getRecipeIngredientMode(selectedRecipe) === "weight", preview,
          unmatched: selectedRecipeCostPreview?.unmatchedRows?.map(row => row.name) || []
        })}
      />}

      {activePantryEditItem ? (
        <div className="pantryEditOverlay" role="dialog" aria-modal="true">
          <div className="pantryEditModal">
            <div className="section-head">
              <div>
                <p className="eyebrow">Pantry Item</p>
                <h2>Edit {activePantryEditItem.name}</h2>
                <p className="muted small">
                  Changes here update the Pantry and the Ingredient Pull List.
                </p>
              </div>
              <button
                className="iconButton"
                type="button"
                onClick={() => setActivePantryEditId("")}
                aria-label="Close pantry editor"
              >
                ×
              </button>
            </div>

            <div className="grid two">
              <TextInput
                label="Ingredient Name"
                value={activePantryEditItem.name}
                onChange={(value) =>
                  updatePantryItem(activePantryEditItem.id, "name", value)
                }
              />

              <label className="field">
                <span>Category</span>
                <select
                  className="text-field"
                  value={activePantryEditItem.category}
                  onChange={(event) =>
                    updatePantryItem(activePantryEditItem.id, "category", event.target.value)
                  }
                >
                  {pantryCategories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <TextInput
                label="Source / Vendor"
                value={activePantryEditItem.source}
                onChange={(value) =>
                  updatePantryItem(activePantryEditItem.id, "source", value)
                }
                placeholder="Restaurant Depot, Azure, Costco"
              />

              <NumberInput
                label="Package Size"
                measure={pantryMeasure(activePantryEditItem,"packageSize",(field,value) => updatePantryItem(activePantryEditItem.id,field,value))}
                value={activePantryEditItem.packageSize}
                onChange={(value) =>
                  updatePantryItem(activePantryEditItem.id, "packageSize", Number(value))
                }
                min={0}
              />

              <NumberInput
                label="Package Cost"
                value={activePantryEditItem.packageCost}
                onChange={(value) =>
                  updatePantryItem(activePantryEditItem.id, "packageCost", Number(value))
                }
                min={0}
                step="0.01"
                suffix="$"
              />

              <label className="field">
                <span>Track Inventory</span>
                <select
                  className="text-field"
                  value={activePantryEditItem.trackInventory ? "yes" : "no"}
                  onChange={(event) =>
                    updatePantryItem(
                      activePantryEditItem.id,
                      "trackInventory",
                      event.target.value === "yes"
                    )
                  }
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </label>

              <NumberInput
                label="Quantity On Hand"
                measure={pantryMeasure(activePantryEditItem,"quantityOnHand",(field,value) => updatePantryItem(activePantryEditItem.id,field,value))}
                value={activePantryEditItem.quantityOnHand}
                onChange={(value) =>
                  updatePantryItem(activePantryEditItem.id, "quantityOnHand", Number(value))
                }
                min={0}
              />

              <label className="field">
                <span>Low Stock Alert Mode</span>
                <select
                  className="text-field"
                  value={activePantryEditItem.lowStockAlertMode || "weight"}
                  onChange={(event) =>
                    updatePantryItem(activePantryEditItem.id, "lowStockAlertMode", event.target.value)
                  }
                >
                  <option value="weight">By remaining weight</option>
                  <option value="package">By remaining package count</option>
                </select>
              </label>

              {activePantryEditItem.lowStockAlertMode === "package" ? (
                <NumberInput
                  label="Alert Below Packages"
                  value={activePantryEditItem.lowStockPackageThreshold}
                  onChange={(value) =>
                    updatePantryItem(activePantryEditItem.id, "lowStockPackageThreshold", Number(value))
                  }
                  min={0}
                  step="0.25"
                />
              ) : (
                <NumberInput
                  label="Low Stock Alert"
                  measure={pantryMeasure(activePantryEditItem,"lowStockThreshold",(field,value) => updatePantryItem(activePantryEditItem.id,field,value))}
                  value={activePantryEditItem.lowStockThreshold}
                  onChange={(value) =>
                    updatePantryItem(activePantryEditItem.id, "lowStockThreshold", Number(value))
                  }
                  min={0}
                />
              )}

              <PantryAllergens item={activePantryEditItem} change={value=>updatePantryItem(activePantryEditItem.id,"allergens",value)}/>
              <label className="field span-two">
                <span>Notes</span>
                <textarea
                  className="text-field"
                  value={activePantryEditItem.notes}
                  onChange={(event) =>
                    updatePantryItem(activePantryEditItem.id, "notes", event.target.value)
                  }
                />
              </label>
            </div>

            <div className="button-row pantryEditActions">
              <Button variant="outline" onClick={() => setActivePantryEditId("")}>
                Close
              </Button>
              <Button
                className={hasUnsavedChanges ? "dirtySaveButton" : ""}
                onClick={savePlannerData}
                disabled={preview || cloudLoading}
              >
                <Save size={16} /> {cloudLoading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {showProductionCompletionModal ? (
        <div className="productionCompletionOverlay" aria-label="Finish bake cycle" role="dialog" aria-modal="true">
          <div className="productionCompletionModal">
            <div className="section-head">
              <div>
                <p className="eyebrow">Production Complete</p>
                <h2>Finish Bake Cycle</h2>
                <p className="muted small">
                  Check finished quantities and pantry usage below. You can also add the finished goods to Inventory.
                </p>
              </div>
              <button
                className="iconButton"
                type="button"
                onClick={() => setShowProductionCompletionModal(false)}
                disabled={savingProductionCompletion} aria-label="Close production completion"
              >
                ×
              </button>
            </div>

            {productionCompletionRows.length ? (
              <div className="productionCompletionRows">
                {productionCompletionRows.map((row) => (
                  <div className="productionCompletionRow" key={row.recipeId}>
                    <div>
                      <strong>{row.productName}</strong>
                      <p className="muted tiny">
                        Planned {formatNumber(row.plannedUnits, 2)} {row.unitLabel || "units"}
                        {row.costPerUnit
                          ? ` • ${formatMoney(row.costPerUnit, 2)} ingredient cost / ${row.unitLabel || "unit"}`
                          : " • No ingredient cost saved"}
                      </p>
                    </div>

                    <NumberInput
                      label={`Actual Finished (${row.unitLabel || "units"})`}
                      value={row.actualUnits}
                      onChange={(value) =>
                        updateProductionCompletionRow(row.recipeId, "actualUnits", value)
                      }
                      min={0}
                      step="1"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="notice warning-box">
                Add products to the bake plan before completing production.
              </p>
            )}

            <section className="soft-panel stockReview">
              <h3>Pantry deductions</h3>
              <p>Usage follows actual finished quantities, without planning buffers. Set an amount to zero to skip it. Changing finished quantities resets edits.</p>
              {usage.lines.map(line=><div className="productionCompletionRow" key={line.id}>
                <div><strong>{line.name}</strong>
                  <p>{formatNumber(line.available,3)} g on hand · {formatNumber(line.planned,3)} g expected</p>
                  {line.invalid?<strong role="alert">Enter a valid amount within available stock.</strong>:
                    <small>{formatNumber(Math.max(0,line.available-line.grams),3)} g remaining</small>}
                </div>
                <label className="field">Actual used (g)
                  <input type="text" aria-label={line.name+" used in grams"} disabled={savingProductionCompletion}
                    value={usageEdits[line.id] ?? Number(line.planned.toPrecision(10))}
                    onChange={e=>setUsageEdits({...usageEdits,[line.id]:e.target.value})}/>
                </label>
              </div>)}
              {!usage.lines.length && <p>No tracked ingredients matched.</p>}
              {!!usage.skipped.length && <p>Untracked or unmatched ingredients skipped · {usage.skipped.join(", ")}</p>}
              {duplicated && <label><input type="checkbox" checked={repeat} onChange={e=>setRepeat(e.target.checked)}/> This plan was already recorded. Confirm this is another bake.</label>}
              <p>{preview?"Sample only. Reset demo to discard changes.":"Confirming also saves your current planner changes."}</p>
              {stockError && <p role="alert">{stockError}</p>}
            </section>
            <label className="field productionCompletionNotes">
              <span>Production Notes</span>
              <textarea
                className="text-field"
                value={productionCompletionNotes}
                onChange={(event) => setProductionCompletionNotes(event.target.value)}
                placeholder="Optional notes, e.g. needed more starter because of humidity, one loaf dropped, proof ran long..."
              />
            </label>

            <div className="button-row productionCompletionActions">
              <Button
                variant="outline"
                onClick={() => setShowProductionCompletionModal(false)}
                disabled={savingProductionCompletion}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={() => saveProductionCompletion({ addToInventory: false })}
                disabled={blocked}
              >
                <Save size={16} /> {savingProductionCompletion ? "Saving..." : "Save & deduct pantry"}
              </Button>
              <Button
                onClick={() => saveProductionCompletion({ addToInventory: true })}
                disabled={blocked || preview}
              >
                <Package size={16} /> {savingProductionCompletion ? "Saving..." : "Deduct pantry & add finished goods"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="page">
        <ModuleHero
          eyebrow="Production"
          accent="sourdough"
          icon={Wheat}
          title="Baking Planner"
          description="Scale recipes, plan your bake and print a production sheet."
          actions={[
            { label: "Guide", icon: CircleHelp, variant: "secondary", onClick: () => { flow.pause(); flow.setMenu("home"); } },
            { label: "Production Sheet", icon: Printer, onClick: () => switchTab("sheet") }
          ]}
        />
        <ModuleShortcuts label="Baking planner sections" items={[
          ["pantry", "Pantry", Package], ["recipes", "Recipes", BookOpen],
          ["starter", "Starter", FlaskConical], ["planner", "Bake Plan", ClipboardList],
          ["day", "Bake Day", Clock]
        ].map(([id, label, icon]) => ({
          label, icon, pressed: activeTab === id, onClick: () => switchTab(id)
        }))} />

        <section className="hubStatGrid catalogStats" aria-label="Baking overview">
          <StatCard icon={BookOpen} label="Recipes" value={recipes.length} sub="in library" accent="sourdough" />
          <StatCard icon={Package} label="Pantry" value={pantryItems.length} sub="ingredients" accent="market" />
          <StatCard icon={ChefHat} label="Bake Plan" value={totals.units} sub="units planned" accent="pricing" />
          <StatCard icon={Clock} label="Start baking" value={bakeDay.start === null ? "Not set" : minutesToClock(bakeDay.start).replace(" ", "\u00a0")}
            sub={bakeDay.start === null ? "add to Bake Plan" : dayLabel(bakeDate, bakeDay.start).replace(/^(\w{3})\w*/, "$1")} accent="grant" />
        </section>

        <div className="bakeTools">
          <span role="status"><Cloud size={15} />{preview ? "Sample bake · Changes reset when you leave" : cloudStatus}{hasUnsavedChanges && " · Unsaved changes"}</span>
          <button type="button" className="secondaryButton compactButton" aria-pressed={activeTab === "settings"} onClick={() => switchTab("settings")}>
            <Settings size={15}/> Settings
          </button>
          <button type="button"
            data-walk="save" className={`primaryButton compactPrimary bakeSave${hasUnsavedChanges ? " dirtySaveButton" : ""}`}
            disabled={preview || cloudLoading || savingProductionCompletion || !hasLoadedCloudData}
            onClick={savePlannerData}>
            <Save size={15} /> {savingDraft ? "Saving…" : hasUnsavedChanges ? "Save Changes" : "Save"}
          </button>
        </div>

        {["pantry","sheet"].includes(activeTab) && <>
          {stockNotice && <p role="status" className="notice">{stockNotice}</p>}
          {stockError && !showProductionCompletionModal && <p role="alert">{stockError}</p>}
          {productionCompletions.length>0 && <details className="soft-panel bakeStockHistory">
            <summary>Production &amp; pantry history ({productionCompletions.length})</summary>
            {productionCompletions.map(entry=><div key={entry.id} className="productionCompletionRow">
              <div><strong>{new Date(entry.completedAt).toLocaleString()}</strong>
                <p>{entry.items?.map(i=>i.actualUnits+" × "+i.productName).join(", ")}</p>
                <p>{entry.usage?.map(l=>l.name+" · "+formatNumber(l.grams,3)+" g").join(", ") || "No pantry deduction"}</p>
                {entry.restoredAt && <small>Restored {new Date(entry.restoredAt).toLocaleString()}</small>}
              </div>
              {!!entry.usage?.length && !entry.restoredAt && <Button disabled={savingProductionCompletion || savingDraft} variant="outline"
                onClick={()=>{if(window.confirm("Restore these ingredients and save current planner edits? Finished goods and the production log will stay unchanged.")) postStock({undo:entry.id,at:new Date().toISOString()});}}>
                Restore pantry
              </Button>}
            </div>)}
          </details>}
        </>}
        {activeTab === "planner" && (
          <div className="layout two-col">
            <div className="stack">
              <Card>
                <CardContent walk="scale" className="panel">
                  <div className="section-head">
                    <div>
                      <h2>Production Quantities</h2>
                      <p>
                        Add only the recipes you want for this specific bake
                        cycle. This does not change your saved Recipe Library.
                      </p>
                    </div>
                    <div className="button-row">
                      <Button disabled={!availableRecipesForCycle.length} onClick={() => { recipePicker.current?.focus(); if (window.self === window.top) recipePicker.current?.showPicker?.(); }}>
                        <Plus size={16} /> Add Product
                      </Button>
                      <Button variant="outline" disabled={!productionItems.length} onClick={clearCycle}>
                        <Trash2 size={16} /> Clear Cycle
                      </Button>
                    </div>
                  </div>

                  <div className="soft-panel">
                    <div className="grid two">
                      <label className="field">
                        <span>Add Recipe to This Bake Cycle</span>
                        <select ref={recipePicker}
                          className="text-field"
                          value=""
                          onChange={(e) => addRecipeToCycle(e.target.value)}
                        >
                          <option value="">Select a recipe...</option>
                          {availableRecipesForCycle.map((recipe) => (
                            <option key={recipe.id} value={recipe.id}>
                              {recipe.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="field">
                        <span>Production Date</span>
                        <input className="text-field" type="date" value={productionDate}
                          onChange={e => { markBakingDirty(); setProductionDate(e.target.value); }} />
                      </label>
                    </div>
                  </div>

                  <div className="stack">
                    {productionItems.length === 0 && (
                      <div className="soft-panel">
                        <h3>No Products Added Yet</h3>
                        <p className="muted small">
                          Use the dropdown above to add recipes from your Recipe
                          Library into this specific bake cycle.
                        </p>
                      </div>
                    )}

                    {productionItems.map((item) => {
                      const recipe = recipes.find((r) => r.id === item.recipeId);
                      if (!recipe) return null;

                      return (
                        <div data-walk-anchor="" key={item.recipeId} className="recipe-row editable-row">
                          <div>
                            <p className="recipe-title">{recipe.name}</p>
                            <p className="muted small">
                              {recipe.builder==="custom"?`Custom · Makes ${recipe.yieldCount} ${recipe.unitsLabel} per batch`:<>
                              {formatNumber(recipe.preBakeUnitWeight, 2)}g dough weight •{" "}
                              {recipe.hydrationPct}% final hydration •{" "}
                              {recipe.starterPct}% {shouldUseStarterName ? trimmedStarterName : "starter"} • {recipe.vesselType}</>}
                            </p>
                          </div>

                          <NumberInput
                            label={`Qty (${recipe.unitsLabel})`}
                            value={item.quantity}
                            onChange={(v) => updateCycleQuantity(recipe.id, v)}
                          />

                          <Button
                            variant="outline"
                            onClick={() => removeRecipeFromCycle(recipe.id)}
                          >
                            <Trash2 size={16} /> Remove
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="panel">
                  <h2>Current Bake Conditions</h2>
                  <div className="grid two">
                    <NumberInput
                      label="Room Temperature"
                      value={env.tempF}
                      onChange={(v) => {
                        markBakingDirty();
                        setEnv((p) => ({ ...p, tempF: Number(v) }));
                      }}
                      measure={{unit:"°F",base:"°F",...settings.roomMeasure,save:next=>updateSettingField("roomMeasure",next)}}
                    />
                    <NumberInput
                      label="Room Humidity"
                      value={env.humidityPct}
                      onChange={(v) => {
                        markBakingDirty();
                        setEnv((p) => ({ ...p, humidityPct: Number(v) }));
                      }}
                      suffix="%"
                    />
                  </div>

                  <div className="grid three">
                    <ProgressBar
                      label="Fermentation Speed"
                      value={round(100 / (plans[0]?.fermentationFactor || 1))}
                      max={160}
                      suffix="%"
                      warningAt={120}
                    />
                    <ProgressBar
                      label="Proofing Capacity"
                      value={bakeDay.peak}
                      max={settings.proofingCapacityUnits}
                      suffix=" units"
                      warningAt={90}
                    />
                    <ProgressBar
                      label="Mixer Load"
                      value={Math.max(
                        ...plans.map((p) =>
                          Math.min(p.doughWeight, settings.mixerCapacityG)
                        ),
                        0
                      )}
                      max={settings.mixerCapacityG}
                      suffix="g"
                      warningAt={90}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            <aside className="stack">

              <StatCard
                icon={Wheat}
                label={starterNeededLabel}
                value={formatWeight(totals.bufferedStarterG)}
                sub={starterBufferSub}
                accent="market"
              />
              <StatCard
                icon={Clock}
                label="Start baking"
                value={bakeDay.start === null ? "Add products" : minutesToClock(bakeDay.start)}
                sub={bakeDay.start === null ? "to plan your day" : dayLabel(bakeDate, bakeDay.start)}
                accent="pricing"
              />
              <StatCard
                icon={Mountain}
                label="Altitude Setting"
                value={`${settings.altitudeFt} ft`}
                sub="saved as a permanent variable"
                accent="grant"
              />

              <Card>
                <CardContent className="panel">
                  <div className="inline-head">
                    {warnings.length ? (
                      <AlertTriangle size={20} className="amber" />
                    ) : (
                      <CheckCircle2 size={20} className="green" />
                    )}
                    <h3>Plan Check</h3>
                  </div>

                  {warnings.length ? (
                    <div className="stack">
                      {warnings.map((w, idx) => (
                        <p key={idx} className="notice warning-box">
                          {w}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="notice good-box">
                      No major production conflicts found.
                    </p>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        )}

        {activeTab === "day" && <BakeDay plans={plans} plan={bakeDay} settings={settings} date={bakeDate}
          onDate={value => { markBakingDirty(); setProductionDate(value); }}
          onSettings={next => { markBakingDirty(); setSettings(previous => ({ ...previous, bakeDay: next })); }}
          onEditItems={() => switchTab("planner")} progress={bakeProgress} onProgress={saveBakeProgress} saveError={bakeProgressError}
          sample={preview} saveStatus={progressStatus}
          onFinish={() => { switchTab("sheet"); openProductionCompletionModal(); }} />}

        {activeTab === "recipes" && (
          <div className="layout recipe-layout">
            <Card>
              <CardContent walk="library" className="panel">
                <div className="recipeLibraryBar">
                  <h2>Recipe Library</h2>
                  <button type="button" className="recipeCreateToggle" aria-expanded={showRecipeChoices}
                    onClick={() => setShowRecipeChoices(open => !open)}>
                    <Plus size={16} aria-hidden="true" /> New recipe
                  </button>
                </div>
                <div className="customStart">
                  {showRecipeChoices && <div className="recipeChoices" role="group" aria-label="Choose a recipe type">
                    <button type="button" onClick={() => { setShowRecipeChoices(false); addCustom(); }}>
                      Custom recipe<small>Use your own amounts and steps. No percentages required.</small>
                    </button>
                    <button type="button" onClick={() => { setShowRecipeChoices(false); addRecipe(); }}>
                      Formula recipe<small>Use fixed weights or baker’s percentages.</small>
                    </button>
                    <button type="button" onClick={() => { setShowRecipeChoices(false); addCustom(spongeTemplate()); }}>
                      Sponge &amp; Dough<small>Start with separate sponge and dough ingredients and editable times.</small>
                    </button>
                  </div>}
                  {templates.length>0 && <details><summary>My templates ({templates.length})</summary>
                    {templates.map(t=><div key={t.id}>
                      <button className="secondaryButton" onClick={()=>addCustom(t)}>Use {t.name}</button>
                      <button className="customAction" aria-label={"Delete template "+t.name} onClick={()=>{
                        if(window.confirm("Delete this template? Existing recipes will stay saved."))
                          updateSettingField("customTemplates",templates.filter(row=>row.id!==t.id));
                      }}><Trash2 size={16}/></button>
                    </div>)}
                  </details>}
                </div>
                <input type="search" className="text-field" aria-label="Search recipes"
                  placeholder="Search recipes or categories" value={recipeSearch}
                  onChange={e => setRecipeSearch(e.target.value)} />
                <div className="stack bakeLibrary">
                  {!visibleRecipes.length && <p>{recipes.length ? "No matching recipes." : "Choose a custom recipe or a formula to get started."}</p>}
                  {visibleRecipes.map((recipe) => (
                    <button
                      key={recipe.id}
                      onClick={() => { setSelectedRecipeId(recipe.id); setRecipeSearch(""); flow.signal("library"); }}
                      className={
                        selectedRecipeId === recipe.id
                          ? "recipe-select active"
                          : "recipe-select"
                      }
                      type="button"
                    >
                      <p>{recipe.name}</p>
                      <span>
                        {recipe.builder==="custom"?"Custom · "+recipe.yieldCount+" "+recipe.unitsLabel:recipe.category}
                        {recipe.listInProductDirectory
                          ? " • Listed in Product Directory"
                          : ""}
                      </span>
                      <RecipeNotices recipe={recipe} env={env} settings={settings}
                        starter={trimmedStarterName || starterRecipeLabel} pantry={pantryItems}/>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="recipeEditorStack">
            {selectedRecipe && <AllergenReview key={selectedRecipe.id} recipe={selectedRecipe}
              plan={selectedRecipePreviewPlan} starter={trimmedStarterName || starterRecipeLabel}
              share={(item,value)=>updatePantryItem(item.id,"allergens",{...value,identity:identity(item)})}
              pantry={pantryItems} reconnect={(location,id)=>{
                const item=pantryItems.find(p=>p.id===id);
                if(!item) return;
                markBakingDirty();
                setRecipes(prev=>prev.map(r=>r.id===selectedRecipe.id ?
                  normalizeRecipe(reconnectBaking(r,location,item)) : r));
              }} change={value=>updateRecipeField("labelReview",value)}/>}
            {selectedRecipe?.builder==="custom" ? (
              <CustomRecipe key={selectedRecipe.id} recipe={selectedRecipe} pantry={pantryItems}
                plan={selectedRecipePreviewPlan} cost={selectedRecipeCostPreview}
                change={changeCustom} duplicate={duplicateRecipe} remove={()=>deleteRecipe(selectedRecipe.id)}
                saveTemplate={name=>updateSettingField("customTemplates",[...templates,templateOf(selectedRecipe,name)])}/>
            ) : selectedRecipe ? (
              <Card>
                <CardContent className="panel">
                  <div className="section-head">
                    <div>
                      <h2>Edit recipe formula</h2>
                    <p>Fixed weights and percentages both use the full formula. Want only your own ingredients and steps?</p>
                    <Button variant="outline" onClick={()=>addCustom()}>Start a separate custom recipe</Button>
                    {lastSavedAt && (
                      <p className="saved-status">Saved at {lastSavedAt}</p>
                    )}
                  </div>
                  <div className="button-row">
                    <label className="bakingModeSwitch">
                      <span>Fixed Weights</span>
                      <button
                        type="button"
                        className={
                          getRecipeIngredientMode(selectedRecipe) === "weight"
                            ? "bakingToggleSwitch active"
                            : "bakingToggleSwitch"
                        }
                        onClick={() =>
                          updateRecipeIngredientMode(
                            getRecipeIngredientMode(selectedRecipe) === "weight"
                              ? "percentage"
                              : "weight"
                          )
                        }
                        aria-pressed={getRecipeIngredientMode(selectedRecipe) === "weight"}
                      >
                        <span />
                      </button>
                      <span>Percentages</span>
                    </label>

                    <Button variant="outline" onClick={duplicateRecipe}>
                      <Copy size={16} /> Duplicate
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => deleteRecipe(selectedRecipe.id)}
                    >
                      <Trash2 size={16} /> Delete
                    </Button>
                  </div>
                </div>

                <p className="muted small">In Fixed Weights, choose a unit beside each amount. Enter decimals or fractions like 1 1/2. Cups and spoons use US measures.</p>
                <div data-walk="name" className="grid two">
                  <label className="field span-two">
                    <span>Product Name</span>
                    <input
                      className="text-field"
                      value={selectedRecipe.name}
                      onChange={(e) =>
                        updateRecipeField("name", e.target.value)
                      }
                    />
                  </label>

                  <TextInput
                    label="Category"
                    value={selectedRecipe.category}
                    onChange={(v) => updateRecipeField("category", v)}
                    placeholder="Loaf, Cookie, Muffin, Pastry, etc."
                  />

                  <TextInput
                    label="Unit Label"
                    value={selectedRecipe.unitsLabel}
                    onChange={(v) => updateRecipeField("unitsLabel", v)}
                    placeholder="loaves, cookies, pieces, trays"
                  />

                  <TextInput
                    label="Dish / Vessel Type"
                    value={selectedRecipe.vesselType || ""}
                    onChange={(v) => updateRecipeField("vesselType", v)}
                    placeholder="Loaf pan, sheet pan, banneton, muffin tin"
                  />

                  <NumberInput
                    label="Pre-Baked Unit Dough Weight"
                    value={selectedRecipe.preBakeUnitWeight}
                    onChange={(v) =>
                      updateRecipeField("preBakeUnitWeight", Number(v))
                    }
                    measure={recipeMeasure("preBakeUnitWeight")}
                    suffix="g"
                  />

                  {fixedRecipe ? (
                    <details>
                      <summary>Adjust bake loss (optional)</summary>
                      <NumberInput label="Bake Loss" value={selectedRecipe.bakeLossPct}
                        onChange={v=>updateRecipeField("bakeLossPct",Number(v))} suffix="%"/>
                    </details>
                  ) : (
                    <NumberInput label="Bake Loss" value={selectedRecipe.bakeLossPct}
                      onChange={v=>updateRecipeField("bakeLossPct",Number(v))} suffix="%"/>
                  )}

                  <NumberInput
                    label="Estimated Finished Unit Weight"
                    value={selectedRecipe.finishedUnitWeight}
                    measure={recipeMeasure("finishedUnitWeight")}
                  />


                  <NumberInput walk="formula"
                    label={fixedRecipe ? "Base Water" : "Base Hydration" + (selectedRecipePreviewPlan?.waterG != null
                      ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.waterG, "percentage") + ")" : "")}
                    value={
                      getRecipeIngredientMode(selectedRecipe) === "weight"
                        ? selectedRecipe.hydrationWeightG || 0
                        : selectedRecipe.hydrationPct
                    }
                    onChange={(v) =>
                      updateRecipeField(
                        getRecipeIngredientMode(selectedRecipe) === "weight"
                          ? "hydrationWeightG"
                          : "hydrationPct",
                        Number(v)
                      )
                    }
                    measure={recipeMeasure("hydrationWeightG")}
                    suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                  />

                  <NumberInput
                    label={fixedRecipe ? starterRecipeLabel : starterRecipeLabel + (selectedRecipePreviewPlan?.starterG != null
                      ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.starterG, "percentage") + ")" : "")}
                    value={
                      getRecipeIngredientMode(selectedRecipe) === "weight"
                        ? selectedRecipe.starterWeightG || 0
                        : selectedRecipe.starterPct
                    }
                    onChange={(v) =>
                      updateRecipeField(
                        getRecipeIngredientMode(selectedRecipe) === "weight"
                          ? "starterWeightG"
                          : "starterPct",
                        Number(v)
                      )
                    }
                    measure={recipeMeasure("starterWeightG")}
                    suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                  />

                  <NumberInput
                    label={fixedRecipe ? "Salt" : "Salt" + (selectedRecipePreviewPlan?.saltG != null
                      ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.saltG, "percentage") + ")" : "")}
                    value={
                      getRecipeIngredientMode(selectedRecipe) === "weight"
                        ? selectedRecipe.saltWeightG || 0
                        : selectedRecipe.saltPct
                    }
                    onChange={(v) =>
                      updateRecipeField(
                        getRecipeIngredientMode(selectedRecipe) === "weight"
                          ? "saltWeightG"
                          : "saltPct",
                        Number(v)
                      )
                    }
                    measure={recipeMeasure("saltWeightG")}
                    suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                  />

                  {isAdvancedMode ? (
                    <>
                      <label data-walk="method" className="field">
                        <span>Mixing Method</span>
                        <select
                          className="text-field"
                          value={selectedRecipe.mixingMethod || "straight"}
                          onChange={(e) =>
                            updateRecipeField("mixingMethod", e.target.value)
                          }
                        >
                          {Object.entries(methods).map(([key,name])=><option key={key} value={key}>{name}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        <span>Preferment Type</span>
                        <select className="text-field" value={selectedRecipe.prefermentType||"none"}
                          onChange={e=>updateRecipeField("prefermentType",e.target.value)}>
                          {Object.entries(preferments).map(([key,name])=><option key={key} value={key}>{name}</option>)}
                        </select>
                      </label>

                      <label data-walk="split" className="field">
                        <span>Use Bassinage</span>
                        <select
                          className="text-field"
                          value={selectedRecipe.useBassinage ? "yes" : "no"}
                          onChange={(e) =>
                            updateRecipeField("useBassinage", e.target.value === "yes")
                          }
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </label>

                      {selectedRecipe.useBassinage ? (
                        <>
                          <NumberInput
                            label={fixedRecipe ? "Initial Water" : "Initial Hydration" + (selectedRecipePreviewPlan?.initialWaterG != null
                              ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.initialWaterG, "percentage") + ")" : "")}
                            value={
                              getRecipeIngredientMode(selectedRecipe) === "weight"
                                ? selectedRecipe.initialHydrationWeightG || 0
                                : selectedRecipe.initialHydrationPct
                            }
                            onChange={(v) =>
                              updateRecipeField(
                                getRecipeIngredientMode(selectedRecipe) === "weight"
                                  ? "initialHydrationWeightG"
                                  : "initialHydrationPct",
                                Number(v)
                              )
                            }
                            measure={recipeMeasure("initialHydrationWeightG")}
                            suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                          />

                          <NumberInput
                            label={fixedRecipe ? "Bassinage Water" : "Bassinage Water" + (selectedRecipePreviewPlan?.bassinageWaterG != null
                              ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.bassinageWaterG, "percentage") + ")" : "")}
                            value={
                              getRecipeIngredientMode(selectedRecipe) === "weight"
                                ? selectedRecipe.bassinageWeightG || 0
                                : selectedRecipe.bassinagePct
                            }
                            onChange={(v) =>
                              updateRecipeField(
                                getRecipeIngredientMode(selectedRecipe) === "weight"
                                  ? "bassinageWeightG"
                                  : "bassinagePct",
                                Number(v)
                              )
                            }
                            measure={recipeMeasure("bassinageWeightG")}
                            suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                          />
                        </>
                      ) : null}
                    </>
                  ) : null}

                  <NumberInput
                    label="Max Dough Per Mixer Batch"
                    value={selectedRecipe.batchMaxDoughG}
                    onChange={(v) =>
                      updateRecipeField("batchMaxDoughG", Number(v))
                    }
                    measure={recipeMeasure("batchMaxDoughG")}
                    suffix="g"
                  />

                  <NumberInput
                    label="Oven Capacity Per Load"
                    value={selectedRecipe.ovenCapacityUnits}
                    onChange={(v) =>
                      updateRecipeField("ovenCapacityUnits", Number(v))
                    }
                    suffix={selectedRecipe.unitsLabel}
                  />
                </div>

                <div data-walk="cost" className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Recipe Cost Preview</h3>
                      <p className="muted small">
                        Ingredient-only estimate for one {selectedRecipe.unitsLabel || "unit"} using Pantry matches.
                      </p>
                    </div>
                    <span className="pill">
                      {selectedRecipeCostPreview
                        ? `${formatMoney(selectedRecipeCostPreview.totalCost, 2)} / ${selectedRecipe.unitsLabel || "unit"}`
                        : "Add pantry items to estimate cost"}
                    </span>
                  </div>

                  {selectedRecipeCostPreview ? (
                    <div className="grid three">
                      <div className="pill">
                        <strong>{formatMoney(selectedRecipeCostPreview.totalCost, 2)}</strong>
                        <br />
                        <span className="muted tiny">Estimated ingredient cost per unit</span>
                      </div>
                      <div className="pill">
                        <strong>
                          {selectedRecipeCostPreview.matchedRows} / {selectedRecipeCostPreview.totalRows}
                        </strong>
                        <br />
                        <span className="muted tiny">Ingredients matched to Pantry</span>
                      </div>
                      <div className="pill">
                        <strong>
                          {selectedRecipeCostPreview.unmatchedRows.length
                            ? selectedRecipeCostPreview.unmatchedRows.map((row) => row.name).join(", ")
                            : "All matched"}
                        </strong>
                        <br />
                        <span className="muted tiny">Missing Pantry matches</span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="soft-panel bakingProductDirectoryPanel">
                  <div className="section-head">
                    <div>
                      <h3>Product Directory</h3>
                      <p className="muted small">
                        List this saved recipe in Products & Pricing when it is ready to sell.
                        Ingredient cost comes from the recipe formula and Pantry matches.
                      </p>
                    </div>

                    <label className="bakingProductDirectoryToggle">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedRecipe.listInProductDirectory)}
                        onChange={(event) =>
                          toggleRecipeProductDirectory(event.target.checked)
                        }
                      />
                      <span>List in Product Directory</span>
                    </label>
                  </div>

                  {selectedRecipe.listInProductDirectory ? (
                    <div className="grid two">
                      <TextInput
                        label="Product Directory Name"
                        value={
                          selectedRecipe.productDirectory?.productName ||
                          selectedRecipe.name ||
                          ""
                        }
                        onChange={(value) =>
                          updateRecipeProductDirectoryField("productName", value)
                        }
                        placeholder="e.g., Country Sourdough Loaf"
                      />

                      <TextInput
                        label="Selling Unit"
                        value={
                          selectedRecipe.productDirectory?.sellingUnit ||
                          selectedRecipe.unitsLabel ||
                          "unit"
                        }
                        onChange={(value) =>
                          updateRecipeProductDirectoryField("sellingUnit", value)
                        }
                        placeholder="loaf, each, dozen, 6-pack"
                      />

                      <NumberInput
                        label="Units Per Batch"
                        value={
                          selectedRecipe.productDirectory?.unitsPerBatch ??
                          selectedRecipe.ovenCapacityUnits ??
                          1
                        }
                        onChange={(value) =>
                          updateRecipeProductDirectoryField(
                            "unitsPerBatch",
                            Number(value)
                          )
                        }
                        min={0}
                      />

                      <NumberInput
                        label="Labor Hours Per Batch"
                        value={selectedRecipe.productDirectory?.laborHoursPerBatch ?? 0}
                        onChange={(value) =>
                          updateRecipeProductDirectoryField(
                            "laborHoursPerBatch",
                            Number(value)
                          )
                        }
                        min={0}
                        step="0.25"
                      />

                      <label className="field span-two">
                        <span>Product Notes</span>
                        <textarea
                          className="text-field"
                          value={selectedRecipe.productDirectory?.notes || ""}
                          onChange={(event) =>
                            updateRecipeProductDirectoryField(
                              "notes",
                              event.target.value
                            )
                          }
                          placeholder="Optional pricing, packaging, or sales notes for this product."
                        />
                      </label>

                      <div className="pill">
                        <strong>
                          {selectedRecipeCostPreview
                            ? formatMoney(selectedRecipeCostPreview.totalCost, 2)
                            : "No pantry cost"}
                        </strong>
                        <br />
                        <span className="muted tiny">Ingredient cost per selling unit</span>
                      </div>

                      <div className="pill">
                        <strong>
                          {selectedRecipe.productDirectory?.unitsPerBatch ||
                            selectedRecipe.ovenCapacityUnits ||
                            1}{" "}
                          {selectedRecipe.productDirectory?.sellingUnit ||
                            selectedRecipe.unitsLabel ||
                            "units"}
                        </strong>
                        <br />
                        <span className="muted tiny">Default batch yield for Products & Pricing</span>
                      </div>
                    </div>
                  ) : (
                    <p className="notice good-box">
                      This recipe stays in the Recipe Library only and will not appear in the Product Directory.
                    </p>
                  )}
                </div>

                <div className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Flour Formula</h3>
                      <p className="muted small">
                        {fixedRecipe ? "Enter each flour amount per finished unit." : "Enter each flour’s share of the total flour."}
                      </p>
                    </div>
                    <Button onClick={addFlourType}>
                      <Plus size={16} /> Add Flour
                    </Button>
                  </div>

                  <div className="stack">
                    {selectedRecipe.flourTypes.map((flour, index) => (
                      <div key={`flour-${index}`} className="recipe-row editable-row">
                        <TextInput
                          label="Flour Name"
                          value={flour.name}
                          onChange={(v) => updateFlourType(index, "name", v)}
                        />
                        <NumberInput
                          label={fixedRecipe ? "Amount" : "Percent" + (selectedRecipePreviewPlan?.flourBreakdown?.[index]?.grams != null
                            ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.flourBreakdown?.[index]?.grams, "percentage") + ")" : "")}
                          value={
                            getRecipeIngredientMode(selectedRecipe) === "weight"
                              ? flour.grams || 0
                              : flour.pct
                          }
                          onChange={(v) =>
                            updateFlourType(
                              index,
                              getRecipeIngredientMode(selectedRecipe) === "weight" ? "grams" : "pct",
                              v
                            )
                          }
                          measure={{factors:pantryItems.find(p=>flour.name && p.name?.trim().toLowerCase()===flour.name.trim().toLowerCase())?.conversions,
                            ...flour.measure, subject:flour.name || "Ingredient",
                            save: next => updateFlourType(index,"measure",next)}}
                          suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                        />
                        <Button
                          variant="outline"
                          onClick={() => deleteFlourType(index)}
                        >
                          <Trash2 size={16} /> Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div data-walk="extras" className="soft-panel bakingRecipeIngredientsPanel">
                  <div className="section-head">
                    <div>
                      <h3>Added Ingredients</h3>
                      <p className="muted small">
                        {fixedRecipe ? "Choose a unit and enter each amount per finished unit." : "Ingredient percentages are based on the total flour weight."}
                      </p>
                    </div>

                    <div className="button-row">
                      <Button onClick={addOtherIngredient} disabled={!pantryItems.length}>
                        <Plus size={16} /> Add Pantry Ingredient
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          setShowQuickRecipeIngredient((current) => !current)
                        }
                      >
                        <Plus size={16} /> Quick Add
                      </Button>
                    </div>
                  </div>

                  {!pantryItems.length ? (
                    <p className="notice warning-box">
                      Add pantry items first, or use Quick Add to create a pantry item while building this recipe.
                    </p>
                  ) : null}

                  {showQuickRecipeIngredient ? (
                    <div className="soft-panel bakingQuickIngredientPanel">
                      <div className="section-head">
                        <div>
                          <h3>Quick Add Pantry Ingredient</h3>
                          <p className="muted small">
                            This creates a Pantry item and immediately adds it to this recipe.
                          </p>
                        </div>
                      </div>

                      <div className="grid three">
                        <TextInput
                          label="Ingredient Name"
                          value={quickRecipeIngredient.name}
                          onChange={(value) =>
                            updateQuickRecipeIngredient("name", value)
                          }
                          placeholder="Chocolate chips, olive oil, sesame seeds"
                        />

                        <label className="field">
                          <span>Category</span>
                          <select
                            className="text-field"
                            value={quickRecipeIngredient.category}
                            onChange={(event) =>
                              updateQuickRecipeIngredient(
                                "category",
                                event.target.value
                              )
                            }
                          >
                            {pantryCategories.map((category) => (
                              <option key={category}>{category}</option>
                            ))}
                          </select>
                        </label>

                        <TextInput
                          label="Source / Vendor"
                          value={quickRecipeIngredient.source}
                          onChange={(value) =>
                            updateQuickRecipeIngredient("source", value)
                          }
                          placeholder="Restaurant Depot, Costco, Azure"
                        />

                        <NumberInput
                          label="Package Size"
                          measure={pantryMeasure(quickRecipeIngredient,"packageSize",updateQuickRecipeIngredient)}
                          value={quickRecipeIngredient.packageSize}
                          onChange={(value) =>
                            updateQuickRecipeIngredient("packageSize", Number(value))
                          }
                          min={0}
                        />

                        <NumberInput
                          label="Package Cost"
                          value={quickRecipeIngredient.packageCost}
                          onChange={(value) =>
                            updateQuickRecipeIngredient("packageCost", Number(value))
                          }
                          min={0}
                          step="0.01"
                          suffix="$"
                        />
                      </div>

                      <PantryAllergens item={quickRecipeIngredient} change={value=>updateQuickRecipeIngredient("allergens",value)}/>
                      <div className="button-row" style={{ marginTop: "14px" }}>
                        <Button onClick={quickAddRecipeIngredient}>
                          <Plus size={16} /> Add to Pantry and Recipe
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setQuickRecipeIngredient(blankPantryItem);
                            setShowQuickRecipeIngredient(false);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="stack">
                    {selectedRecipe.otherIngredients.length === 0 && (
                      <p className="muted small">
                        No added ingredients yet.
                      </p>
                    )}

                    {selectedRecipe.otherIngredients.map((ingredient, index) => (
                      <div
                        data-walk-anchor=""
                        key={`ingredient-${index}`}
                        className="recipe-row editable-row bakingIngredientRow"
                      >
                        <label className="field">
                          <span>Pantry Ingredient</span>
                          <select
                            className="text-field"
                            value={getRecipeIngredientPantryId(ingredient)}
                            onChange={(event) =>
                              updateOtherIngredient(
                                index,
                                "pantryItemId",
                                event.target.value
                              )
                            }
                          >
                            <option value="">Select pantry ingredient...</option>
                            {pantryItems.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                          </select>
                        </label>

                        <NumberInput
                          label={fixedRecipe ? "Amount" : "Percent" + (selectedRecipePreviewPlan?.otherBreakdown?.[index]?.grams != null
                            ? " (" + formatIngredientCompanion(selectedRecipePreviewPlan?.otherBreakdown?.[index]?.grams, "percentage") + ")" : "")}
                          value={
                            getRecipeIngredientMode(selectedRecipe) === "weight"
                              ? ingredient.grams || 0
                              : ingredient.pct
                          }
                          onChange={(v) =>
                            updateOtherIngredient(
                              index,
                              getRecipeIngredientMode(selectedRecipe) === "weight" ? "grams" : "pct",
                              v
                            )
                          }
                          measure={{factors:pantryItems.find(p=>p.id===ingredient.pantryItemId)?.conversions,
                            ...ingredient.measure, subject:ingredient.name || "Ingredient",
                            save: next => updateOtherIngredient(index,"measure",next)}}
                          suffix={getRecipeIngredientMode(selectedRecipe) === "weight" ? "g" : "%"}
                        />

                        <Button
                          variant="outline"
                          onClick={() => deleteOtherIngredient(index)}
                        >
                          <Trash2 size={16} /> Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedRecipePreviewPlan?.preferment && (
                  <div className="soft-panel">
                    <h3>{preferments[selectedRecipe.prefermentType]} ingredients</h3>
                    <p>Enter the full recipe above. Below, set aside grams for the preferment per finished unit. Everything left goes into the final dough. Keep any bassinage water for later.</p>
                    <p>{guidance[selectedRecipe.prefermentType]} Use Added Ingredients for yeast. Check the amounts and times when changing type.</p>
                    <div className="grid two">
                      {selectedRecipePreviewPlan.preferment.rows.map((row,i)=>{
                        const item=row.field==="flour"?selectedRecipe.flourTypes[row.index]:
                          row.field==="other"?selectedRecipe.otherIngredients[row.index]:null;
                        const setAmount=value=>{
                          const grams=Math.max(0,Number(value)||0);
                          if(row.field==="flour") updateFlourType(row.index,"spongeG",grams);
                          else if(row.field==="other") updateOtherIngredient(row.index,"spongeG",grams);
                          else updateRecipeField(row.field,grams);
                        };
                        return <div key={i}>
                          {row.field ? <NumberInput label={row.name+" in "+selectedRecipePreviewPlan.preferment.label} suffix="g"
                            value={(item?item.spongeG:selectedRecipe[row.field])??0} onChange={setAmount}/>
                            : <strong>{row.name}</strong>}
                          <small>{formatNumber(row.total,4)} g total · {formatNumber(row.remaining,4)} g added later</small>
                        </div>;
                      })}
                    </div>
                    <p>Preferment per unit: {formatNumber(selectedRecipePreviewPlan.preferment.weight,4)} g. Mix one preferment by hand, then divide evenly across final mixer batches.</p>
                    {selectedRecipePreviewPlan.preferment.warnings.map((w,i)=><p key={i} role="alert" className="notice warning-box">{w}</p>)}
                  </div>
                )}
                <div data-walk="timing">
                  <h3>Process Timing</h3>
                  <div className="grid four">
                    {selectedRecipePreviewPlan?.preferment && <>
                      <NumberInput label={"Mix "+selectedRecipePreviewPlan.preferment.label+" by hand"} min={1} suffix="min"
                        value={selectedRecipePreviewPlan.preferment.mix}
                        onChange={v=>updateRecipeProcess("spongeMixMin",Math.max(1,Math.ceil(Number(v)||1)))}/>
                      <NumberInput label={"Ferment "+selectedRecipePreviewPlan.preferment.label} min={1} suffix="min"
                        value={selectedRecipePreviewPlan.preferment.ferment}
                        onChange={v=>updateRecipeProcess("spongeFermentMin",Math.max(1,Math.ceil(Number(v)||1)))}/>
                    </>}
                    {(!selectedRecipePreviewPlan?.preferment || selectedRecipe.mixingMethod !== "straight") && <NumberInput
                      label={
                        isAdvancedMode && selectedRecipe.mixingMethod !== "straight"
                          ? "Method Rest"
                          : "Autolyse / Rest"
                      }
                      value={selectedRecipe.process.autolyseMin}
                      onChange={(v) => updateRecipeProcess("autolyseMin", v)}
                      measure={recipeMeasure("autolyseMin","min")}
                    />}
                    <NumberInput
                      label={selectedRecipePreviewPlan?.preferment ? "Mix final dough" : "Mix"}
                      value={selectedRecipe.process.mixMin}
                      onChange={(v) => updateRecipeProcess("mixMin", v)}
                      measure={recipeMeasure("mixMin","min")}
                    />
                    <NumberInput
                      label="Bulk"
                      value={selectedRecipe.process.bulkMin}
                      onChange={(v) => updateRecipeProcess("bulkMin", v)}
                      measure={recipeMeasure("bulkMin","min")}
                    />
                    <NumberInput walk="folds"
                      label="Fold Count"
                      value={selectedRecipe.process.foldCount}
                      onChange={(v) => updateRecipeProcess("foldCount", v)}
                      suffix="folds"
                    />
                    <NumberInput
                      label="Fold Interval"
                      value={selectedRecipe.process.foldIntervalMin}
                      onChange={(v) =>
                        updateRecipeProcess("foldIntervalMin", v)
                      }
                      suffix="min"
                    />
                    <NumberInput
                      label="Fold Duration"
                      value={selectedRecipe.process.foldDurationMin}
                      onChange={(v) =>
                        updateRecipeProcess("foldDurationMin", v)
                      }
                      suffix="min"
                    />
                    <NumberInput walk="proof"
                      label="Divide / Pre-shape"
                      value={selectedRecipe.process.divideAndPreshapeMin}
                      onChange={(v) =>
                        updateRecipeProcess("divideAndPreshapeMin", v)
                      }
                      suffix="min"
                    />
                    <NumberInput
                      label="Bench Rest"
                      value={selectedRecipe.process.benchRestMin}
                      onChange={(v) => updateRecipeProcess("benchRestMin", v)}
                      measure={recipeMeasure("benchRestMin","min")}
                    />
                    <NumberInput
                      label="Final Shape"
                      value={selectedRecipe.process.finalShapeMin}
                      onChange={(v) => updateRecipeProcess("finalShapeMin", v)}
                      measure={recipeMeasure("finalShapeMin","min")}
                    />
                    <NumberInput
                      label="Final Proof"
                      value={selectedRecipe.process.finalProofMin}
                      onChange={(v) => updateRecipeProcess("finalProofMin", v)}
                      measure={recipeMeasure("finalProofMin","min")}
                    />
                    <NumberInput walk="bake"
                      label="Bake Temp"
                      value={selectedRecipe.process.bakeTempF}
                      onChange={(v) => updateRecipeProcess("bakeTempF", v)}
                      measure={recipeMeasure("bakeTempF","°F")}
                    />
                    <NumberInput
                      label="Bake Time"
                      value={selectedRecipe.process.bakeMin}
                      onChange={(v) => updateRecipeProcess("bakeMin", v)}
                      measure={recipeMeasure("bakeMin","min")}
                    />
                    <NumberInput
                      label="Cool Time"
                      value={selectedRecipe.process.coolMin}
                      onChange={(v) => updateRecipeProcess("coolMin", v)}
                      measure={recipeMeasure("coolMin","min")}
                    />
                  </div>
                </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="panel">
                  <h2>No recipes yet</h2>
                  <p className="muted small">
                    Create your first recipe from scratch, or later choose to import sample recipes.
                  </p>

                  <Button onClick={()=>addCustom()}>Start a custom recipe</Button>
                  <Button variant="outline" onClick={()=>addCustom(spongeTemplate())}>Start Sponge &amp; Dough</Button>
                  <Button variant="outline" onClick={addRecipe}>New formula recipe</Button>
                </CardContent>
              </Card>
            )}
            </div>
          </div>
        )}

        {activeTab === "starter" && (
          <div className="layout starterLayout">
            <Card className="starterSettingsCard">
              <CardContent walk="starter" className="panel">
                <h2>{starterBuilderTitle}</h2>
                <p>{starterBuilderDescription}</p>

                <div className="stack">
                  <TextInput
                    label="Starter Name"
                    value={settings.starterName || ""}
                    onChange={(v) =>
                      updateSettingField("starterName", v)
                    }
                    placeholder="Optional, e.g. Doughlene, Bertha, Bready Mercury"
                  />

                  <label className="field">
                    <span>Use Starter Name in Labels</span>
                    <select
                      className="text-field"
                      value={settings.useStarterNameInLabels ? "yes" : "no"}
                      onChange={(e) =>
                        updateSettingField("useStarterNameInLabels", e.target.value === "yes")
                      }
                    >
                      <option value="no">No, keep standard labels</option>
                      <option value="yes">Yes, use the starter name</option>
                    </select>
                  </label>

                  <NumberInput
                    label={starterHydrationLabel}
                    value={settings.starterHydrationPct}
                    onChange={(v) =>
                      updateSettingField("starterHydrationPct", Number(v))
                    }
                    suffix="%"
                  />
                  <NumberInput
                    label={starterBufferLabel}
                    value={settings.levainBufferPct}
                    onChange={(v) =>
                      updateSettingField("levainBufferPct", Number(v))
                    }
                    suffix="%"
                  />

                  <label className="field">
                    <span>Feeding Ratio</span>
                    <select
                      className="text-field"
                      value={settings.starterFeedingPreset || "custom"}
                      onChange={(e) => updateStarterFeedingPreset(e.target.value)}
                    >
                      <option value="1:1:1">1:1:1</option>
                      <option value="1:2:2">1:2:2</option>
                      <option value="1:3:3">1:3:3</option>
                      <option value="1:5:5">1:5:5</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>

                  <div className="grid three">
                    <NumberInput
                      label="Seed Parts"
                      value={settings.starterSeedParts}
                      onChange={(v) => {
                        updateSettingField("starterFeedingPreset", "custom");
                        updateSettingField("starterSeedParts", Number(v));
                      }}
                      min={0}
                    />
                    <NumberInput
                      label="Flour Parts"
                      value={settings.starterFlourParts}
                      onChange={(v) => {
                        updateSettingField("starterFeedingPreset", "custom");
                        updateSettingField("starterFlourParts", Number(v));
                      }}
                      min={0}
                    />
                    <NumberInput
                      label="Water Parts"
                      value={settings.starterWaterParts}
                      onChange={(v) => {
                        updateSettingField("starterFeedingPreset", "custom");
                        updateSettingField("starterWaterParts", Number(v));
                      }}
                      min={0}
                    />
                  </div>

                  <p className="pill">
                    Current feed: <strong>{levain.ratioLabel}</strong> seed : flour : water
                  </p>
                </div>
              </CardContent>
            </Card>

            <div data-walk="feed" className="hubStatGrid starterStatsGrid">
              <StatCard
                icon={FlaskConical}
                label={`Total Mature ${starterDisplayName}`}
                value={formatWeight(levain.totalLevain)}
                sub="including buffer"
                accent="sourdough"
              />
              <StatCard
                icon={Wheat}
                label={starterFlourLabel}
                value={formatWeight(levain.flour)}
                sub={starterFeedRatioLabel}
                accent="market"
              />
              <StatCard
                icon={Droplets}
                label={starterWaterLabel}
                value={formatWeight(levain.water)}
                sub={starterFeedRatioLabel}
                accent="pricing"
              />
              <StatCard
                icon={ChefHat}
                label={starterSeedLabel}
                value={formatWeight(levain.seedStarter)}
                sub={starterFeedRatioLabel}
                accent="grant"
              />
            </div>
          </div>
        )}

        {activeTab === "pantry" && (
          <div className="layout">
            <Card>
              <CardContent className="panel">
                <div className="section-head">
                  <div>
                    <h2>Pantry</h2>
                    <p>
                      Save package sizes, sources and costs for ingredient pulls and batch costing.
                    </p>
                  </div>

                </div>

                <div data-walk="pantry" className="soft-panel">
                  <h3>Add Pantry Item</h3>
                  <div className="grid three">
                    <TextInput
                      label="Ingredient Name"
                      value={pantryDraft.name}
                      onChange={(value) => updatePantryDraft("name", value)}
                      placeholder="Bread Flour"
                    />

                    <label className="field">
                      <span>Category</span>
                      <select
                        className="text-field"
                        value={pantryDraft.category}
                        onChange={(event) =>
                          updatePantryDraft("category", event.target.value)
                        }
                      >
                        {pantryCategories.map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                    </label>

                    <TextInput
                      label="Source / Vendor"
                      value={pantryDraft.source}
                      onChange={(value) => updatePantryDraft("source", value)}
                      placeholder="Restaurant Depot, Azure, Costco"
                    />

                    <NumberInput
                      label="Package Size"
                      measure={pantryMeasure(pantryDraft,"packageSize",updatePantryDraft)}
                      value={pantryDraft.packageSize}
                      onChange={(value) =>
                        updatePantryDraft("packageSize", Number(value))
                      }
                      min={0}
                    />

                    <NumberInput
                      label="Package Cost"
                      value={pantryDraft.packageCost}
                      onChange={(value) =>
                        updatePantryDraft("packageCost", Number(value))
                      }
                      min={0}
                      step="0.01"
                      suffix="$"
                    />

                    <label className="field">
                      <span>Track Inventory</span>
                      <select
                        className="text-field"
                        value={pantryDraft.trackInventory ? "yes" : "no"}
                        onChange={(event) =>
                          updatePantryDraft("trackInventory", event.target.value === "yes")
                        }
                      >
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    </label>

                    <NumberInput
                      label="Quantity On Hand"
                      measure={pantryMeasure(pantryDraft,"quantityOnHand",updatePantryDraft)}
                      value={pantryDraft.quantityOnHand}
                      onChange={(value) =>
                        updatePantryDraft("quantityOnHand", Number(value))
                      }
                      min={0}
                    />

                    <label className="field">
                      <span>Low Stock Alert Mode</span>
                      <select
                        className="text-field"
                        value={pantryDraft.lowStockAlertMode || "weight"}
                        onChange={(event) =>
                          updatePantryDraft("lowStockAlertMode", event.target.value)
                        }
                      >
                        <option value="weight">By remaining weight</option>
                        <option value="package">By remaining package count</option>
                      </select>
                    </label>

                    {pantryDraft.lowStockAlertMode === "package" ? (
                      <NumberInput
                        label="Alert Below Packages"
                        value={pantryDraft.lowStockPackageThreshold}
                        onChange={(value) =>
                          updatePantryDraft("lowStockPackageThreshold", Number(value))
                        }
                        min={0}
                        step="0.25"
                      />
                    ) : (
                      <NumberInput
                        label="Low Stock Alert"
                        measure={pantryMeasure(pantryDraft,"lowStockThreshold",updatePantryDraft)}
                        value={pantryDraft.lowStockThreshold}
                        onChange={(value) =>
                          updatePantryDraft("lowStockThreshold", Number(value))
                        }
                        min={0}
                      />
                    )}

                    <PantryAllergens item={pantryDraft} change={value=>updatePantryDraft("allergens",value)}/>
                    <label className="field span-two">
                      <span>Notes</span>
                      <textarea
                        className="text-field"
                        value={pantryDraft.notes}
                        onChange={(event) =>
                          updatePantryDraft("notes", event.target.value)
                        }
                        placeholder="Optional SKU, brand, protein %, storage note, or preferred use."
                      />
                    </label>

                    <div className="field">
                      <span>Calculated Cost</span>
                      <div className="pill">
                        {(() => {
                          const preview = normalizePantryItem(pantryDraft);
                          return preview.costPerGram
                            ? `${formatMoney(preview.costPerPound, 2)} / lb`
                            : "Enter size and cost";
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="button-row" style={{ marginTop: "16px" }}>
                    <Button onClick={addPantryItem}>
                      <Plus size={16} /> Add to Pantry
                    </Button>
                  </div>
                </div>

                <div className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Saved Pantry Items</h3>
                      <p className="muted small">
                        Edit package sizes, units, source, and costs here. Cost
                        per ounce and pound updates automatically.
                      </p>
                    </div>
                    <span className="pill">
                      {pantryItems.length} item{pantryItems.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {pantryItems.length ? (
                    <div className="bakingPantryCards" aria-label="Saved pantry items">
                      {pantryItems.map((item) => {
                        const packageLabel = item.packageSize
                          ? formatPackageSize(item)
                          : "No package size";
                        const packageCostLabel = Number(item.packageCost)
                          ? formatMoney(item.packageCost, 2)
                          : "No cost saved";
                        const inventoryLabel = item.trackInventory
                          ? pantryAmount(item,"quantityOnHand",item.quantityOnHandGrams)
                          : "Not tracked";
                        const lowAlertLabel = formatLowStockAlert(item);
                        const packageCountLabel =
                          item.trackInventory && Number(item.packageGrams) > 0
                            ? `${formatNumber(getRemainingPackageCount(item), 2)} package${getRemainingPackageCount(item) === 1 ? "" : "s"}`
                            : "N/A";
                        const sourceLabel = item.source || "No source saved";

                        return (
                          <article className="bakingPantryCard" key={item.id}>
                            <div className="bakingPantryCardTop">
                              <div className="bakingPantryCardTitle">
                                <p className="eyebrow">{item.category || "Other"}</p>
                                <h3>{item.name || "Unnamed Ingredient"}</h3>
                                <p className="muted small">{sourceLabel}</p>
                              </div>

                              <div className="bakingPantryCardActions">
                                <Button
                                  variant="outline"
                                  onClick={() => setActivePantryEditId(item.id)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="outline"
                                  onClick={() => deletePantryItem(item.id)}
                                >
                                  <Trash2 size={16} /> Delete
                                </Button>
                              </div>
                            </div>

                            <div className="bakingPantrySummaryGrid">
                              <div className="pill">
                                <strong>{packageLabel}</strong>
                                <br />
                                <span className="muted tiny">Package size</span>
                              </div>

                              <div className="pill">
                                <strong>{packageCostLabel}</strong>
                                <br />
                                <span className="muted tiny">Package cost</span>
                              </div>

                              <div className="pill">
                                <strong>{formatMoney(item.costPerPound, 2)}</strong>
                                <br />
                                <span className="muted tiny">Cost / lb</span>
                              </div>

                              <div className="pill">
                                <strong>{formatMoney(item.costPerOunce, 4)}</strong>
                                <br />
                                <span className="muted tiny">Cost / oz</span>
                              </div>


                              <div className="pill weightPill">
                                <strong>{inventoryLabel}</strong>
                                <br />
                                <span className="muted tiny">Current Inventory</span>
                              </div>

                              <div className="pill">
                                <strong>{packageCountLabel}</strong>
                                <br />
                                <span className="muted tiny">Remaining Packages</span>
                              </div>

                              <div className="pill">
                                <strong>{lowAlertLabel}</strong>
                                <br />
                                <span className="muted tiny">Low alert</span>
                              </div>

                              <div className="pill">
                                <strong>{item.trackInventory ? "Tracked" : "Not tracked"}</strong>
                                <br />
                                <span className="muted tiny">Status</span>
                              </div>
                            </div>

                            {item.notes ? (
                              <div className="bakingPantryNotes">
                                <span className="muted tiny">Notes</span>
                                <p className="muted small">{item.notes}</p>
                              </div>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>                  ) : (
                    <p className="notice good-box">
                      No pantry items yet. Add flour, salt, sugar, butter, seeds,
                      packaging, or other recurring baking supplies above.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "sheet" && (
          <div className="layout bakePrintSheet">
            <Card>
              <CardContent walk="sheet" className="panel">
                <div className="section-head production-sheet-head">
                  <div>
                    <h2>Bake Day Production Sheet</h2>
                    <p className="production-date-display">
                      {formatDisplayDate(productionDate)}
                    </p>
                    <p>
                      Generated from current recipes, quantities, conditions, and
                      settings.
                    </p>
                  </div>

                  <div className="production-actions">
                    <label className="field production-date-field">
                      <span>Production Date</span>
                      <input
                        className="text-field"
                        type="date"
                        value={productionDate}
                        onChange={(e) => {
                          markBakingDirty();
                          setProductionDate(e.target.value);
                        }}
                      />
                    </label>

                    <Button
                      walk="finish" className="completeProductionButton"
                      onClick={openProductionCompletionModal}
                      disabled={savingDraft || savingProductionCompletion || !planCostRows.length}
                    >
                      <CheckCircle2 size={16} /> Complete Production
                    </Button>

                    <Button disabled={preview} onClick={() => window.print()}>
                      <Printer size={16} /> Print
                    </Button>
                  </div>
                </div>

                <div className="hubStatGrid production-stats-grid">
                  <StatCard
                    icon={Scale}
                    label="Total Dough"
                    value={`${round(totals.doughWeight / 1000, 2)} kg`}
                    accent="sourdough"
                  />
                  <StatCard
                    icon={ChefHat}
                    label="Finished Units"
                    value={round(totals.units)}
                    accent="market"
                  />
                  <StatCard
                    icon={Thermometer}
                    label="Room Temp"
                    value={`${env.tempF}°F`}
                    accent="spice"
                  />
                  <StatCard
                    icon={Droplets}
                    label="Humidity"
                    value={`${env.humidityPct}%`}
                    accent="pricing"
                  />
                  <StatCard
                    icon={Package}
                    label="Bake Cycle Cost"
                    value={formatMoney(bakeCycleIngredientCost, 2)}
                    sub="ingredient cost only"
                    accent="grant"
                  />
                  <StatCard
                    icon={Scale}
                    label="Average Cost / Unit"
                    value={formatMoney(averageIngredientCostPerUnit, 2)}
                    sub={`${bakeCycleMatchedIngredientCount}/${bakeCycleIngredientCount} ingredients matched`}
                    accent="market"
                  />
                </div>

                <div className="grid two">
                  <div className="soft-panel">
                    <div className="section-head">
                      <div>
                        <h3>Ingredient Pull List</h3>
                        <p className="muted small">
                          Pantry matches add package pull estimates and ingredient cost.
                        </p>
                      </div>
                      <span className="pill">
                        Estimated cost: {formatMoney(ingredientPullTotalCost, 2)}
                      </span>
                    </div>

                    {ingredientPullRows.length ? (
                      <div className="table-wrap pullListWrap">
                        <table className="pullListTable">
                          <thead>
                            <tr>
                              <th>Ingredient</th>
                              <th>Amount</th>
                              <th>Pantry Match</th>
                              <th>Package Pull</th>
                              <th>Current Inventory</th>
                              <th>Cost</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ingredientPullRows.map((row, index) => {
                              const inventory = row.pantryItem
                                ? getInventoryStatus(row)
                                : null;

                              return (
                                <tr key={row.pantryItem?.id || row.name} className={index % 2 ? "" : "alt"}>
                                  <td>
                                    <button
                                      className={row.pantryItem || !row.isNonCosted ? "pullIngredientButton" : "pullIngredientButton disabled"}
                                      type="button"
                                      onClick={() => openPantryEditorFromPull(row)}
                                      disabled={row.isNonCosted && !row.pantryItem}
                                      title={
                                        row.pantryItem
                                          ? "Edit this pantry item"
                                          : row.isNonCosted
                                            ? "No pantry item needed"
                                            : "Create or match a pantry item"
                                      }
                                    >
                                      {row.name}
                                    </button>
                                  </td>
                                  <td className="pullAmountCell">{formatPullWeight(row.grams)}</td>
                                  <td>
                                    {row.pantryItem ? (
                                      <>
                                        <strong>{row.pantryItem.name}</strong>
                                        <br />
                                        <span className="muted tiny">
                                          {row.pantryItem.source || "No source"}
                                          {row.pantryItem.packageSize
                                            ? ` • ${formatPackageSize(row.pantryItem)}`
                                            : ""}
                                        </span>
                                      </>
                                    ) : row.isNonCosted ? (
                                      <span className="muted tiny">No pantry item needed</span>
                                    ) : (
                                      <span className="warning-text tiny">Missing pantry match</span>
                                    )}
                                  </td>
                                  <td className="pullPackageCell">{formatCompactPackagePull(row)}</td>
                                  <td>
                                    {row.pantryItem?.trackInventory ? (
                                      <span className={inventory.className}>{inventory.label}</span>
                                    ) : row.pantryItem ? (
                                      <span className="muted tiny">Not tracked</span>
                                    ) : (
                                      <span className="muted tiny">N/A</span>
                                    )}
                                  </td>
                                  <td>
                                    {row.isNonCosted
                                      ? "Not costed"
                                      : row.estimatedCost
                                        ? formatMoney(row.estimatedCost, 2)
                                        : "No cost"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="notice good-box">
                        Add products to the bake plan to generate an ingredient pull list.
                      </p>
                    )}
                  </div>

                  <div className="soft-panel">
                    <h3>Environmental Adjustments</h3>
                    <p className="pill">
                      Fermentation timing factor:{" "}
                      <strong>
                        {round((plans[0]?.fermentationFactor || 1) * 100)}%
                      </strong>{" "}
                      of baseline.
                    </p>
                    <p className="pill">
                      Humidity hydration adjustment:{" "}
                      <strong>
                        {plans[0]?.humidityAdj > 0 ? "+" : ""}
                        {round(plans[0]?.humidityAdj || 0, 1)}%
                      </strong>
                      .
                    </p>
                    <p className="pill">
                      Altitude adjustment:{" "}
                      <strong>+{plans[0]?.altitudeAdj.tempF || 0}°F bake temp</strong>
                      ,{" "}
                      <strong>+{plans[0]?.altitudeAdj.timePct || 0}% bake time</strong>
                      .
                    </p>
                  </div>
                </div>

                <div className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Bake Cycle Costing</h3>
                      <p className="muted small">
                        These are ingredient-only estimates from Pantry. Labor, packaging, overhead, and market fees can be added in a later pricing phase.
                      </p>
                    </div>
                    <span className="pill">
                      Total formula cost: {formatMoney(bakeCycleIngredientCost, 2)}
                    </span>
                  </div>

                  <div className="grid three">
                    <div className="pill">
                      <strong>{formatMoney(bakeCycleIngredientCost, 2)}</strong>
                      <br />
                      <span className="muted tiny">Total ingredient cost</span>
                    </div>
                    <div className="pill">
                      <strong>{formatMoney(averageIngredientCostPerUnit, 2)}</strong>
                      <br />
                      <span className="muted tiny">Average ingredient cost per unit</span>
                    </div>
                    <div className="pill">
                      <strong>
                        {bakeCycleMatchedIngredientCount} / {bakeCycleIngredientCount}
                      </strong>
                      <br />
                      <span className="muted tiny">Ingredient rows matched to Pantry</span>
                    </div>
                  </div>
                </div>

                <div className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Inventory Alerts</h3>
                      <p className="muted small">
                        Pantry items marked as tracked will warn you when this bake cycle exceeds what is on hand or drops below the low-stock alert.
                      </p>
                    </div>
                    <span className="pill">
                      {inventoryAlerts.length + lowStockPantryItems.length} alert{inventoryAlerts.length + lowStockPantryItems.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {inventoryAlerts.length || lowStockPantryItems.length ? (
                    <div className="stack">
                      {inventoryAlerts.map(({ row, inventory }) => (
                        <p key={`pull-${row.name}`} className="notice warning-box">
                          <strong>{row.pantryItem.name}</strong>: {inventory.label}. Needed for this bake cycle: {formatSmartWeight(row.grams)}.
                        </p>
                      ))}

                      {lowStockPantryItems.map((item) => (
                        <p key={`low-${item.id}`} className="notice warning-box">
                          <strong>{item.name}</strong> is at or below its low-stock alert. Current amount: {pantryAmount(item,"quantityOnHand",item.quantityOnHandGrams)}{item.lowStockAlertMode === "package" && Number(item.packageGrams) > 0 ? ` (${formatNumber(getRemainingPackageCount(item), 2)} packages)` : ""}.
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="notice good-box">
                      No inventory shortages or low-stock alerts found for tracked pantry items.
                    </p>
                  )}
                </div>

                <div className="soft-panel">
                  <div className="section-head"><div>
                    <h3>Bake Day Steps</h3>
                    {bakeDay.start !== null && <p className="muted small">
                      Start {dayLabel(bakeDate,bakeDay.start)} at {minutesToClock(bakeDay.start)}. Ready {dayLabel(bakeDate,bakeDay.ready)} at {minutesToClock(bakeDay.ready)}.
                    </p>}
                  </div>
                  <Button variant="outline" onClick={()=>switchTab("day")}><Clock size={16}/> Open Bake Day</Button></div>
                  {bakeDay.warnings.map(text=><p key={text} className="notice warning-box">{text}</p>)}
                  <BakeSteps tasks={bakeDay.tasks} preheats={bakeDay.preheats} date={bakeDate}/>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Total Dough</th>
                        <th>Ingredient Cost</th>
                        <th>Cost / Unit</th>
                        <th>Mixer Batches</th>
                        <th>Dish / Vessel</th>
                        <th>Oven Capacity</th>
                        <th>Oven Loads</th>
                        <th>Bulk</th>
                        <th>Proof</th>
                        <th>Bake</th>
                      </tr>
                    </thead>
                    <tbody>
                      {planCostRows.map(({ plan, cost }, idx) => (
                        <tr key={plan.recipe.id} className={idx % 2 ? "" : "alt"}>
                          <td>
                            <strong>{plan.recipe.name}</strong>
                          </td>
                          <td>{plan.quantity}</td>
                          <td>{formatWeight(plan.doughWeight)}</td>
                          <td>
                            {cost.totalCost
                              ? formatMoney(cost.totalCost, 2)
                              : "No pantry cost"}
                          </td>
                          <td>
                            {cost.costPerUnit
                              ? formatMoney(cost.costPerUnit, 2)
                              : "No pantry cost"}
                          </td>
                          <td>{plan.batchesByMixer}</td>
                          <td>{plan.recipe.vesselType || ""}</td>
                          <td>
                            {plan.tasks && !plan.ovenLoads ? "—" : plan.recipeOvenCapacity+" "+plan.recipe.unitsLabel}
                          </td>
                          <td>{plan.ovenLoads}</td>
                          <td>{minutesToLabel(plan.bulkMin)}</td>
                          <td>{minutesToLabel(plan.finalProofMin)}</td>
                          <td>
                            {plan.tasks ? plan.tasks.filter(t=>t.resource==="oven").map(t=>t.note.split(" · ")[0]+" / "+minutesToLabel(t.duration)).join(", ") || "—" :
                              <>{round(plan.bakeTempF)}°F / {minutesToLabel(plan.bakeMin)}</>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="layout">
            <Card>
              <CardContent className="panel">
                <div>
                  <h2>Permanent Settings</h2>
                  <p>
                    These stay saved as assumptions for your regular bake location
                    and equipment. Recipe-specific oven capacity and dish type
                    are handled inside each recipe.
                  </p>
                </div>

                <div className="soft-panel">
                  <div className="section-head">
                    <div>
                      <h3>Baking Planner Mode</h3>
                      <p className="muted small">
                        Basic keeps the module simple. Advanced unlocks professional
                        mixing methods and bassinage fields.
                      </p>
                    </div>
                  </div>

                  <div className="grid two">
                    <label className="field">
                      <span>Mode</span>
                      <select
                        className="text-field"
                        value={settings.bakingPlannerMode || "basic"}
                        onChange={(e) => setBakingPlannerMode(e.target.value)}
                      >
                        <option value="basic">Basic</option>
                        <option value="advanced">Advanced / Professional</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="grid settingsGrid">
                  <NumberInput
                    label="Altitude"
                    value={settings.altitudeFt}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({ ...p, altitudeFt: Number(v) }));
                    }}
                    measure={{unit:"ft",base:"ft",...settings.altitudeMeasure,save:next=>updateSettingField("altitudeMeasure",next)}}
                  />
                  <NumberInput
                    label="Baseline Temperature"
                    value={settings.baselineTempF}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({ ...p, baselineTempF: Number(v) }));
                    }}
                    measure={{unit:"°F",base:"°F",...settings.tempMeasure,save:next=>updateSettingField("tempMeasure",next)}}
                  />
                  <NumberInput
                    label="Baseline Humidity"
                    value={settings.baselineHumidityPct}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({
                        ...p,
                        baselineHumidityPct: Number(v)
                      }));
                    }}
                    suffix="%"
                  />
                  <NumberInput
                    label="Mixer Capacity"
                    value={settings.mixerCapacityG}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({ ...p, mixerCapacityG: Number(v) }));
                    }}
                    measure={{...settings.mixerMeasure, save: next => updateSettingField("mixerMeasure",next)}}
                  />
                  <NumberInput
                    label="Proofing Capacity"
                    value={settings.proofingCapacityUnits}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({
                        ...p,
                        proofingCapacityUnits: Number(v)
                      }));
                    }}
                    suffix="units"
                  />
                  <NumberInput
                    label="Ingredient Buffer"
                    value={settings.ingredientBufferPct}
                    onChange={(v) => {
                      markBakingDirty();
                      setSettings((p) => ({
                        ...p,
                        ingredientBufferPct: Number(v)
                      }));
                    }}
                    suffix="%"
                  />
                </div>

                <div className="soft-panel">
                  <div className="inline-head">
                    <Save size={16} />
                    <strong>{preview ? "Sample workspace" : "Cloud Sync Active"}</strong>
                  </div>
                  {preview ? "Changes here only affect this demo and reset when you leave." : user
                    ? "Signed in data can now be saved to Firestore and opened from another device after signing into the same Google account."
                    : "Sign in with Google to save recipes, settings, and bake cycles to the cloud."}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
