import {customInputs,customPlan} from "./customRecipe.mjs";
import { weights, displayAmount } from "./measurements.mjs";

export const defaultSettings = {
  altitudeFt: 980,
  baselineTempF: 72,
  baselineHumidityPct: 55,
  starterHydrationPct: 100,
  levainBufferPct: 10,
  ingredientBufferPct: 3,
  mixerCapacityG: 7000,
  proofingCapacityUnits: 24,
  defaultStartTime: "06:00",
  bakingPlannerMode: "",
  starterName: "",
  useStarterNameInLabels: false,
  starterFeedingPreset: "1:2:2",
  starterSeedParts: 1,
  starterFlourParts: 2,
  starterWaterParts: 2
};

export const starterFeedingPresets = {
  "1:1:1": { seed: 1, flour: 1, water: 1 },
  "1:2:2": { seed: 1, flour: 2, water: 2 },
  "1:3:3": { seed: 1, flour: 3, water: 3 },
  "1:5:5": { seed: 1, flour: 5, water: 5 }
};

export const pantryCategories = [
  "Flour",
  "Grain",
  "Starter",
  "Sweetener",
  "Fat",
  "Salt",
  "Dairy",
  "Add-In",
  "Seed",
  "Spice",
  "Packaging",
  "Other"
];

const pantryUnits = ["g", "kg", "oz", "lb"];

export const blankPantryItem = {
  id: "",
  name: "",
  category: "Flour",
  source: "",
  packageSize: "",
  packageUnit: "lb",
  packageCost: "",
  trackInventory: false,
  quantityOnHand: "",
  onHandUnit: "lb",
  lowStockThreshold: "",
  lowStockAlertMode: "weight",
  lowStockPackageThreshold: "",
  notes: ""
};



export function makeId(prefix = "item") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function convertToGrams(size, unit) {
  return (Number(size) || 0) * (weights[unit] || 1);
}

export function pantryAmount(item,field,grams) {
  const m=item.measures?.[field];
  if (!m) return formatSmartWeight(grams);
  return displayAmount(grams,m)+" "+(m.unit==="custom"?m.custom:m.unit);
}

export function formatPackageSize(item) {
  const m = item.measures?.packageSize;
  if (!m) return formatNumber(item.packageSize,2)+" "+item.packageUnit;
  return displayAmount(convertToGrams(item.packageSize,item.packageUnit),m)+" "+(m.unit==="custom"?m.custom:m.unit);
}

export function formatMoney(value, digits = 4) {
  const number = Number(value) || 0;

  return number.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: number > 0 && number < 1 ? digits : 2,
    maximumFractionDigits: number > 0 && number < 1 ? digits : 2
  });
}

export function normalizePantryItem(item = {}) {
  const packageSize = item.packageSize === "" ? "" : Number(item.packageSize) || 0;
  const packageCost = item.packageCost === "" ? "" : Number(item.packageCost) || 0;
  const packageUnit = pantryUnits.includes(item.packageUnit) ? item.packageUnit : "lb";
  const onHandUnit = pantryUnits.includes(item.onHandUnit) ? item.onHandUnit : packageUnit;
  const quantityOnHand =
    item.quantityOnHand === "" ? "" : Number(item.quantityOnHand) || 0;
  const lowStockThreshold =
    item.lowStockThreshold === "" ? "" : Number(item.lowStockThreshold) || 0;
  const lowStockAlertMode = item.lowStockAlertMode === "package" ? "package" : "weight";
  const lowStockPackageThreshold =
    item.lowStockPackageThreshold === "" ? "" : Number(item.lowStockPackageThreshold) || 0;
  const packageGrams = convertToGrams(packageSize, packageUnit);
  const quantityOnHandGrams = convertToGrams(quantityOnHand, onHandUnit);
  const lowStockThresholdGrams =
    lowStockAlertMode === "package"
      ? packageGrams * (Number(lowStockPackageThreshold) || 0)
      : convertToGrams(lowStockThreshold, onHandUnit);
  const costPerGram =
    packageGrams > 0 && Number(packageCost) > 0
      ? Number(packageCost) / packageGrams
      : 0;

  return {
    ...blankPantryItem,
    ...item,
    id: item.id || makeId("pantry"),
    packageSize,
    packageUnit,
    packageCost,
    trackInventory: Boolean(item.trackInventory),
    quantityOnHand,
    onHandUnit,
    lowStockThreshold,
    lowStockAlertMode,
    lowStockPackageThreshold,
    packageGrams,
    quantityOnHandGrams,
    lowStockThresholdGrams,
    costPerGram,
    costPerOunce: costPerGram * 28.349523125,
    costPerPound: costPerGram * 453.59237
  };
}

export function formatLowStockAlert(item) {
  if (!item?.trackInventory) return "None";

  if (item.lowStockAlertMode === "package") {
    const threshold = Number(item.lowStockPackageThreshold) || 0;
    if (threshold <= 0) return "None";
    const label = threshold === 1 ? "package" : "packages";
    return `Below ${formatNumber(threshold, 2)} ${label}`;
  }

  return Number(item.lowStockThresholdGrams) > 0
    ? pantryAmount(item,"lowStockThreshold",item.lowStockThresholdGrams)
    : "None";
}

export function getRemainingPackageCount(item) {
  const packageGrams = Number(item?.packageGrams) || 0;
  const onHand = Number(item?.quantityOnHandGrams) || 0;

  return packageGrams > 0 ? onHand / packageGrams : 0;
}

function normalizeIngredientName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findPantryMatch(ingredientName, pantryItems) {
  const target = normalizeIngredientName(ingredientName);
  if (!target) return null;

  const normalizedPantry = pantryItems.map((item) => ({
    item,
    name: normalizeIngredientName(item.name)
  }));

  const exactMatch = normalizedPantry.find(({ name }) => name === target);
  if (exactMatch) return exactMatch.item;

  const containedMatch = normalizedPantry.find(({ name }) => {
    if (!name) return false;
    return name.includes(target) || target.includes(name);
  });

  return containedMatch?.item || null;
}

export function getInventoryStatus(row) {
  const item = row?.pantryItem;

  if (!item?.trackInventory) {
    return {
      status: "not-tracked",
      label: "Current inventory not tracked",
      className: "muted tiny"
    };
  }

  const onHand = Number(item.quantityOnHandGrams) || 0;
  const needed = Number(row.grams) || 0;
  const lowThreshold = Number(item.lowStockThresholdGrams) || 0;
  const lowPackageThreshold = Number(item.lowStockPackageThreshold) || 0;
  const remainingAfterPull = onHand - needed;
  const remainingPackagesAfterPull =
    Number(item.packageGrams) > 0 ? remainingAfterPull / Number(item.packageGrams) : 0;

  if (needed > onHand) {
    return {
      status: "short",
      label: `Short ${formatSmartWeight(needed - onHand)}`,
      className: "warning-text tiny"
    };
  }

  if (
    item.lowStockAlertMode === "package" &&
    lowPackageThreshold > 0 &&
    remainingPackagesAfterPull <= lowPackageThreshold
  ) {
    return {
      status: "low",
      label: `Low after pull, ${formatNumber(remainingPackagesAfterPull, 2)} package${remainingPackagesAfterPull === 1 ? "" : "s"} left`,
      className: "warning-text tiny"
    };
  }

  if (item.lowStockAlertMode !== "package" && lowThreshold > 0 && remainingAfterPull <= lowThreshold) {
    return {
      status: "low",
      label: `Low after pull, ${formatSmartWeight(remainingAfterPull)} left`,
      className: "warning-text tiny"
    };
  }

  return {
    status: "ok",
    label: `${formatSmartWeight(remainingAfterPull)} left after pull`,
    className: "muted tiny"
  };
}


export function formatSmartWeight(value, label = "") {
  const grams = Number(value) || 0;
  let base = formatGrams(grams);

  if (grams >= 453.59237) {
    base = `${(grams / 453.59237).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} lb (${formatGrams(grams)})`;
  } else if (grams > GRAMS_PER_OUNCE) {
    base = `${formatOunces(grams)} oz (${formatGrams(grams)})`;
  }

  return label ? `${base} ${label}` : base;
}


export function formatPullWeight(value) {
  const grams = Number(value) || 0;
  const roundedGrams = Math.round(grams).toLocaleString("en-US");

  if (grams >= 453.59237) {
    const pounds = (grams / 453.59237).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    return `${pounds} lb (${roundedGrams} g)`;
  }

  if (grams >= GRAMS_PER_OUNCE) {
    const ounces = (grams / GRAMS_PER_OUNCE).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    return `${ounces} oz (${roundedGrams} g)`;
  }

  return `${roundedGrams} g`;
}

export function formatCompactPackagePull(row) {
  if (row?.isNonCosted) return "N/A";
  if (!row?.pantryItem?.packageGrams || !row.packageCount) return "No match";

  const item = row.pantryItem;

  const packageCount = row.packageCount.toLocaleString("en-US", {
    minimumFractionDigits: row.packageCount < 1 ? 2 : 1,
    maximumFractionDigits: 2
  });

  return `${packageCount} × ${formatPackageSize(item)}`;
}

export function buildIngredientPullRow(name, grams, pantryItems, options = {}) {
  const isNonCosted = Boolean(options.isNonCosted);
  const key=value=>String(value||"").trim().toLowerCase().replace(/\s+/g," ");
  const matches=options.exactOnly && !options.pantryItemId && key(name)
    ? pantryItems.filter(p=>key(p.name)===key(name)) : [];
  const pantryItem = isNonCosted ? null : options.pantryItemId
    ? pantryItems.find(p=>p.id===options.pantryItemId) || null : options.exactOnly ? (matches.length===1?matches[0]:null) : findPantryMatch(name, pantryItems);
  const amount = Number(grams) || 0;
  const estimatedCost = pantryItem?.costPerGram ? amount * pantryItem.costPerGram : 0;
  const packageCount = pantryItem?.packageGrams ? amount / pantryItem.packageGrams : 0;

  return {
    name,
    grams: amount,
    pantryItem,
    estimatedCost,
    packageCount,
    isNonCosted
  };
}

function formatPackagePull(row) {
  if (!row?.pantryItem?.packageGrams || !row.packageCount) return "";

  const item = row.pantryItem;

  const packageCount = row.packageCount.toLocaleString("en-US", {
    minimumFractionDigits: row.packageCount < 1 ? 2 : 1,
    maximumFractionDigits: 2
  });

  return `Pull ${packageCount} × ${formatPackageSize(item)} package${row.packageCount === 1 ? "" : "s"}`;
}


export function buildPlanCostRows(plan, pantryItems, starterLabel, includeBuffer = false, ingredientBufferPct = 0) {
  if (!plan) return [];

  const multiplier = includeBuffer ? 1 + (Number(ingredientBufferPct) || 0) / 100 : 1;
  const rows = [];

  plan.flourBreakdown.forEach((flour) => {
    rows.push(buildIngredientPullRow(flour.name, flour.grams * multiplier, pantryItems));
  });

  rows.push(
    buildIngredientPullRow("Water", plan.initialWaterG * multiplier, pantryItems, {
      isNonCosted: true
    })
  );

  if (plan.bassinageWaterG > 0) {
    rows.push(
      buildIngredientPullRow(
        "Bassinage Water",
        plan.bassinageWaterG * multiplier,
        pantryItems,
        { isNonCosted: true }
      )
    );
  }

  rows.push(
    buildIngredientPullRow(starterLabel, plan.starterG * multiplier, pantryItems, {
      isNonCosted: true
    })
  );
  rows.push(buildIngredientPullRow("Salt", plan.saltG * multiplier, pantryItems));

  plan.otherBreakdown.forEach((ingredient,index) => {
    rows.push(buildIngredientPullRow(ingredient.name, ingredient.grams * multiplier, pantryItems,
      {pantryItemId:plan.recipe.otherIngredients[index].pantryItemId,exactOnly:plan.recipe.builder==="custom"}));
  });

  return rows.filter((row) => row.grams > 0);
}

export function calculatePlanIngredientCost(plan, pantryItems, starterLabel, includeBuffer = false, ingredientBufferPct = 0) {
  const rows = buildPlanCostRows(
    plan,
    pantryItems,
    starterLabel,
    includeBuffer,
    ingredientBufferPct
  );

  const totalCost = rows.reduce((sum, row) => sum + (row.estimatedCost || 0), 0);
  const costedRows = rows.filter((row) => !row.isNonCosted);
  const matchedRows = costedRows.filter((row) => row.pantryItem).length;
  const totalRows = costedRows.length;
  const unmatchedRows = costedRows.filter((row) => !row.pantryItem);

  return {
    rows,
    totalCost,
    costPerUnit: plan?.quantity ? totalCost / plan.quantity : totalCost,
    matchedRows,
    totalRows,
    unmatchedRows
  };
}


export function round(value, digits = 0) {
  const factor = Math.pow(10, digits);
  return Math.round((Number(value) || 0) * factor) / factor;
}

export function formatNumber(value, digits = 2) {
  const rounded = round(value, digits);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

const GRAMS_PER_OUNCE = 28.349523125;

export function formatGrams(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("en-US")}g`;
}

function formatOunces(value) {
  return ((Number(value) || 0) / GRAMS_PER_OUNCE).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function formatWeight(value, label = "") {
  const grams = Number(value) || 0;
  const base =
    grams > GRAMS_PER_OUNCE
      ? `${formatGrams(grams)}/${formatOunces(grams)}oz`
      : formatGrams(grams);

  return label ? `${base} ${label}` : base;
}

export function getRecipeIngredientMode(recipe) {
  return recipe?.ingredientMode === "weight" ? "weight" : "percentage";
}

function getIngredientModeLabel(mode) {
  return mode === "weight" ? "Fixed Weights" : "Baker's Percentages";
}

function getOtherIngredientPctValue(ingredient) {
  return Number(ingredient?.pct) || 0;
}

// Legacy recipes used zero for missing amounts. New edits can intentionally be zero.
function fixedAmount(row,field,fallback) {
  const amount = Number(row[field]) || 0;
  return row.explicitAmounts?.[field] ? amount : amount || fallback;
}

function getFlourPctValue(flour) {
  return Number(flour?.pct) || 0;
}

export function formatIngredientCompanion(value, mode) {
  if (mode === "weight") {
    return `${formatNumber(value, 2)}%`;
  }

  return formatGrams(value);
}

export function minutesToLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h <= 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

function timeToMinutes(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToClock(totalMinutes) {
  const dayMin = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(dayMin / 60);
  const minute = dayMin % 60;
  const ampm = hour24 >= 12 ? "PM" : "AM";
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${ampm}`;
}

export function addMinutesToTime(time, minutes) {
  return minutesToClock(timeToMinutes(time) + Math.round(minutes));
}

export function getTodayISODate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}


export function getBakingProductName(recipe = {}) {
  return recipe.productDirectory?.productName || recipe.name || "Untitled Baking Product";
}

export function getBakingProductUnit(recipe = {}) {
  return recipe.productDirectory?.sellingUnit || recipe.unitsLabel || "unit";
}

export function getBakingProductCategory(recipe = {}) {
  if (
    recipe.category === "Loaf" ||
    recipe.category === "Baguette" ||
    recipe.category === "Pan Loaf"
  ) {
    return "Bread";
  }

  return "Baked Goods";
}

export function getBakingProductId(recipe = {}) {
  return `baking-${recipe.id}`;
}

export function resourceLabel(resource) {
  if (!resource) return "";
  return resource.charAt(0).toUpperCase() + resource.slice(1);
}

function tempFermentationFactor(tempF, baselineF) {
  const diff = tempF - baselineF;
  const factor = 1 - diff * 0.035;
  return Math.min(1.35, Math.max(0.62, factor));
}

function humidityHydrationAdjustment(humidityPct, baselineHumidityPct) {
  const diff = humidityPct - baselineHumidityPct;
  if (diff <= -20) return 1.5;
  if (diff <= -10) return 0.8;
  if (diff >= 20) return -1.0;
  if (diff >= 10) return -0.5;
  return 0;
}

function altitudeBakeAdjustment(altitudeFt) {
  if (altitudeFt < 1500) return { tempF: 0, timePct: 0, hydrationPct: 0 };
  if (altitudeFt < 3000) return { tempF: 5, timePct: 3, hydrationPct: 0.5 };
  if (altitudeFt < 5000) return { tempF: 10, timePct: 6, hydrationPct: 1 };
  return { tempF: 15, timePct: 10, hydrationPct: 1.5 };
}

export function normalizeRecipe(recipe) {
  if(recipe.builder==="custom") recipe=customInputs(recipe);
  const bakeLossPct = Number(recipe.bakeLossPct) || 0;
  const preBakeUnitWeight =
    Number(recipe.preBakeUnitWeight) ||
    (Number(recipe.finishedUnitWeight)
      ? Number(recipe.finishedUnitWeight) / (1 - bakeLossPct / 100)
      : 500);
  const finishedUnitWeight =
    Number(recipe.finishedUnitWeight) ||
    preBakeUnitWeight * (1 - bakeLossPct / 100);
  const bassinagePct = Number(recipe.bassinagePct) || 0;
  const hydrationPct = Number(recipe.hydrationPct) || 0;
  const initialHydrationPct =
    recipe.initialHydrationPct !== undefined
      ? Number(recipe.initialHydrationPct) || 0
      : Math.max(0, hydrationPct - bassinagePct);

  return {
    ...recipe,
    preBakeUnitWeight:recipe.builder==="custom"?recipe.preBakeUnitWeight:preBakeUnitWeight,
    finishedUnitWeight:recipe.builder==="custom"?recipe.finishedUnitWeight:finishedUnitWeight,
    listInProductDirectory: Boolean(recipe.listInProductDirectory),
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
    },
    ingredientMode: getRecipeIngredientMode(recipe),
    hydrationWeightG:
      recipe.hydrationWeightG !== undefined
        ? Number(recipe.hydrationWeightG) || 0
        : 0,
    initialHydrationWeightG:
      recipe.initialHydrationWeightG !== undefined
        ? Number(recipe.initialHydrationWeightG) || 0
        : 0,
    bassinageWeightG:
      recipe.bassinageWeightG !== undefined
        ? Number(recipe.bassinageWeightG) || 0
        : 0,
    starterWeightG:
      recipe.starterWeightG !== undefined
        ? Number(recipe.starterWeightG) || 0
        : 0,
    saltWeightG:
      recipe.saltWeightG !== undefined
        ? Number(recipe.saltWeightG) || 0
        : 0,
    mixingMethod:
      recipe.mixingMethod ||
      (Number(recipe.process?.autolyseMin) > 0 ? "autolyse" : "straight"),
    useBassinage: Boolean(recipe.useBassinage),
    initialHydrationPct,
    bassinagePct,
    flourTypes: (recipe.flourTypes || [{ name: "Bread Flour", pct: 100 }]).map((flour) => ({
      ...flour,
      pct: flour.pct !== undefined ? Number(flour.pct) || 0 : 0,
      grams: flour.grams !== undefined ? Number(flour.grams) || 0 : 0
    })),
    otherIngredients: (recipe.otherIngredients || []).map((ingredient) => ({
      ...ingredient,
      pct: ingredient.pct !== undefined ? Number(ingredient.pct) || 0 : 0,
      grams: ingredient.grams !== undefined ? Number(ingredient.grams) || 0 : 0
    })),
    process: {
      autolyseMin: 0,
      mixMin: 0,
      bulkMin: 0,
      foldCount: 0,
      foldIntervalMin: 30,
      foldDurationMin: 5,
      divideAndPreshapeMin: 12,
      benchRestMin: 0,
      finalShapeMin: 10,
      finalProofMin: 0,
      bakeTempF: 400,
      bakeMin: 30,
      coolMin: 60,
      ...(recipe.process || {})
    }
  };
}

export function calculateRecipePlan(rawRecipe, quantity, env, settings) {
  const recipe = normalizeRecipe(rawRecipe);
  const qty = Number(quantity) || 0;
  const ingredientMode = getRecipeIngredientMode(recipe);
  const percentageMode = ingredientMode === "percentage";

  const rawHydrationPct = recipe.useBassinage
    ? Number(recipe.initialHydrationPct || 0) + Number(recipe.bassinagePct || 0)
    : Number(recipe.hydrationPct) || 0;

  const humidityAdj = humidityHydrationAdjustment(
    env.humidityPct,
    settings.baselineHumidityPct
  );
  const altitudeAdj = altitudeBakeAdjustment(settings.altitudeFt);
  const hydrationAdjustmentPct = humidityAdj + altitudeAdj.hydrationPct;

  const rawOtherPct = recipe.otherIngredients.reduce(
    (sum, item) => sum + getOtherIngredientPctValue(item),
    0
  );

  const fallbackFormulaTotalPct =
    100 + rawHydrationPct + Number(recipe.starterPct || 0) +
    Number(recipe.saltPct || 0) + rawOtherPct;
  const fallbackBaseFlourPerUnit =
    fallbackFormulaTotalPct > 0
      ? Number(recipe.preBakeUnitWeight || 0) / (fallbackFormulaTotalPct / 100)
      : 0;

  let doughWeight = qty * recipe.preBakeUnitWeight;
  let baseFlourG = 0;
  let starterG = 0;
  let waterG = 0;
  let initialWaterG = 0;
  let bassinageWaterG = 0;
  let saltG = 0;
  let adjustedHydrationPct = rawHydrationPct + hydrationAdjustmentPct;
  let adjustedInitialHydrationPct = recipe.useBassinage
    ? Number(recipe.initialHydrationPct || 0) + hydrationAdjustmentPct
    : adjustedHydrationPct;
  let adjustedBassinagePct = recipe.useBassinage ? Number(recipe.bassinagePct || 0) : 0;
  let effectiveStarterPct = Number(recipe.starterPct) || 0;
  let effectiveSaltPct = Number(recipe.saltPct) || 0;
  let flourBreakdown = [];
  let otherBreakdown = [];

  if (percentageMode) {
    const formulaTotalPct =
      100 + adjustedHydrationPct + effectiveStarterPct + effectiveSaltPct + rawOtherPct;

    baseFlourG = formulaTotalPct > 0 ? doughWeight / (formulaTotalPct / 100) : 0;
    starterG = (baseFlourG * effectiveStarterPct) / 100;
    waterG = (baseFlourG * adjustedHydrationPct) / 100;
    initialWaterG = (baseFlourG * adjustedInitialHydrationPct) / 100;
    bassinageWaterG = (baseFlourG * adjustedBassinagePct) / 100;
    saltG = (baseFlourG * effectiveSaltPct) / 100;

    flourBreakdown = recipe.flourTypes.map((f) => ({
      name: f.name,
      grams: (baseFlourG * getFlourPctValue(f)) / 100,
      pct: getFlourPctValue(f)
    }));

    otherBreakdown = recipe.otherIngredients.map((item) => {
      const pct = getOtherIngredientPctValue(item);

      return {
        name: item.name,
        grams: (baseFlourG * pct) / 100,
        pct
      };
    });
  } else {
    const flourPerUnitRows = recipe.flourTypes.map((flour) => {
      const fallbackGrams = (fallbackBaseFlourPerUnit * getFlourPctValue(flour)) / 100;
      const grams = fixedAmount(flour,"grams",fallbackGrams);

      return {
        name: flour.name,
        grams
      };
    });

    const flourPerUnitTotal = flourPerUnitRows.reduce(
      (sum, flour) => sum + (Number(flour.grams) || 0),
      0
    );
    const hydrationPerUnitFallback = (fallbackBaseFlourPerUnit * Number(recipe.hydrationPct || 0)) / 100;
    const initialHydrationPerUnitFallback =
      (fallbackBaseFlourPerUnit * Number(recipe.initialHydrationPct || 0)) / 100;
    const bassinagePerUnitFallback =
      (fallbackBaseFlourPerUnit * Number(recipe.bassinagePct || 0)) / 100;
    const starterPerUnitFallback = (fallbackBaseFlourPerUnit * Number(recipe.starterPct || 0)) / 100;
    const saltPerUnitFallback = (fallbackBaseFlourPerUnit * Number(recipe.saltPct || 0)) / 100;

    const baseInitialWaterPerUnit = recipe.useBassinage
      ? fixedAmount(recipe,"initialHydrationWeightG",initialHydrationPerUnitFallback)
      : fixedAmount(recipe,"hydrationWeightG",hydrationPerUnitFallback);
    const baseBassinageWaterPerUnit = recipe.useBassinage
      ? fixedAmount(recipe,"bassinageWeightG",bassinagePerUnitFallback)
      : 0;
    const waterAdjustmentPerUnit = (flourPerUnitTotal * hydrationAdjustmentPct) / 100;
    const starterPerUnit = fixedAmount(recipe,"starterWeightG",starterPerUnitFallback);
    const saltPerUnit = fixedAmount(recipe,"saltWeightG",saltPerUnitFallback);

    const otherPerUnitRows = recipe.otherIngredients.map((item) => {
      const fallbackGrams = (fallbackBaseFlourPerUnit * getOtherIngredientPctValue(item)) / 100;
      const grams = fixedAmount(item,"grams",fallbackGrams);

      return {
        name: item.name,
        grams
      };
    });

    baseFlourG = flourPerUnitTotal * qty;
    initialWaterG = (baseInitialWaterPerUnit + waterAdjustmentPerUnit) * qty;
    bassinageWaterG = baseBassinageWaterPerUnit * qty;
    waterG = initialWaterG + bassinageWaterG;
    starterG = starterPerUnit * qty;
    saltG = saltPerUnit * qty;
    otherBreakdown = otherPerUnitRows.map((item) => {
      const grams = item.grams * qty;
      const pct = baseFlourG > 0 ? (grams / baseFlourG) * 100 : 0;

      return {
        name: item.name,
        grams,
        pct
      };
    });
    flourBreakdown = flourPerUnitRows.map((flour) => {
      const grams = flour.grams * qty;
      const pct = baseFlourG > 0 ? (grams / baseFlourG) * 100 : 0;

      return {
        name: flour.name,
        grams,
        pct
      };
    });

    const fixedOtherG = otherBreakdown.reduce((sum, item) => sum + item.grams, 0);
    doughWeight = baseFlourG + waterG + starterG + saltG + fixedOtherG;
    adjustedHydrationPct = baseFlourG > 0 ? (waterG / baseFlourG) * 100 : 0;
    adjustedInitialHydrationPct = baseFlourG > 0 ? (initialWaterG / baseFlourG) * 100 : 0;
    adjustedBassinagePct = baseFlourG > 0 ? (bassinageWaterG / baseFlourG) * 100 : 0;
    effectiveStarterPct = baseFlourG > 0 ? (starterG / baseFlourG) * 100 : 0;
    effectiveSaltPct = baseFlourG > 0 ? (saltG / baseFlourG) * 100 : 0;
  }

  const desiredBakedWeight = doughWeight * (1 - recipe.bakeLossPct / 100);

  const fermentationFactor = tempFermentationFactor(
    env.tempF,
    settings.baselineTempF
  );

  const bulkMin = recipe.process.bulkMin * fermentationFactor;
  const finalProofMin = recipe.process.finalProofMin * fermentationFactor;
  const bakeMin = recipe.process.bakeMin * (1 + altitudeAdj.timePct / 100);
  const bakeTempF = recipe.process.bakeTempF + altitudeAdj.tempF;

  const batchesByMixer = Math.ceil(
    doughWeight / Math.max(1,Math.min(recipe.batchMaxDoughG || settings.mixerCapacityG, settings.mixerCapacityG))
  );

  const recipeOvenCapacity = Math.max(1, Number(recipe.ovenCapacityUnits) || 1);
  const ovenLoads = Math.ceil(qty / recipeOvenCapacity);

  const totalProcessMin =
    recipe.process.autolyseMin +
    recipe.process.mixMin +
    bulkMin +
    recipe.process.divideAndPreshapeMin +
    recipe.process.benchRestMin +
    recipe.process.finalShapeMin +
    finalProofMin +
    bakeMin * ovenLoads +
    recipe.process.coolMin;

  const plan = {
    recipe,
    quantity: qty,
    desiredBakedWeight,
    doughWeight,
    baseFlourG,
    starterG,
    starterPct: effectiveStarterPct,
    waterG,
    initialWaterG,
    bassinageWaterG,
    saltG,
    saltPct: effectiveSaltPct,
    ingredientMode,
    flourBreakdown,
    otherBreakdown,
    adjustedHydrationPct, adjustedInitialHydrationPct, adjustedBassinagePct,
    humidityAdj,
    altitudeAdj,
    fermentationFactor,
    bulkMin,
    finalProofMin,
    bakeMin,
    bakeTempF,
    batchesByMixer,
    ovenLoads,
    recipeOvenCapacity,
    totalProcessMin
  };
  return recipe.builder==="custom"?customPlan(plan):plan;
}

export function buildProductionSchedule(plans, settings) {
  const startMin = timeToMinutes(settings.defaultStartTime || "06:00");

  let bakerAvailableAt = startMin;
  let mixerAvailableAt = startMin;
  let ovenAvailableAt = startMin;

  const schedule = [];
  const productStates = new Map();

  const sortedPlans = plans.filter(p=>!p.tasks).sort((a, b) => {
    const aAutolyse = Number(a.recipe.process.autolyseMin) || 0;
    const bAutolyse = Number(b.recipe.process.autolyseMin) || 0;

    if (bAutolyse !== aAutolyse) return bAutolyse - aAutolyse;

    const aLead = a.bulkMin + a.finalProofMin;
    const bLead = b.bulkMin + b.finalProofMin;

    return bLead - aLead;
  });

  const pushTask = ({ plan, name, resource, start, duration, note = "" }) => {
    const task = {
      product: plan.recipe.name,
      qty: plan.quantity,
      name,
      resource,
      start,
      end: start + duration,
      duration,
      note
    };

    schedule.push(task);
    return task;
  };

  const scheduleBakerTask = ({ plan, name, earliestStart, duration, note = "" }) => {
    const start = Math.max(earliestStart, bakerAvailableAt);
    const task = pushTask({
      plan,
      name,
      resource: "baker",
      start,
      duration,
      note
    });

    bakerAvailableAt = task.end;
    return task;
  };

  const scheduleMixerTask = ({ plan, name, earliestStart, duration, note = "" }) => {
    const start = Math.max(earliestStart, bakerAvailableAt, mixerAvailableAt);
    const task = pushTask({
      plan,
      name,
      resource: "mixer",
      start,
      duration,
      note
    });

    bakerAvailableAt = task.end;
    mixerAvailableAt = task.end;
    return task;
  };

  const scheduleOvenTask = ({ plan, name, earliestStart, duration, note = "" }) => {
    const start = Math.max(earliestStart, bakerAvailableAt, ovenAvailableAt);
    const task = pushTask({
      plan,
      name,
      resource: "oven",
      start,
      duration,
      note
    });

    ovenAvailableAt = task.end;
    bakerAvailableAt = start + Math.min(duration, 8);
    return task;
  };

  const schedulePassiveTask = ({ plan, name, start, duration, note = "" }) => {
    return pushTask({
      plan,
      name,
      resource: "passive",
      start,
      duration,
      note
    });
  };

  sortedPlans.forEach((plan) => {
    const mixingMethod = plan.recipe.mixingMethod || "straight";
    const autolyseMin =
      mixingMethod === "straight" ? 0 : Number(plan.recipe.process.autolyseMin) || 0;
    const methodLabels = {
      autolyse: "Start autolyse",
      fermentolyse: "Start fermentolyse",
      saltolyse: "Start saltolyse",
      straight: "Straight mix"
    };
    let autolyseStart = startMin;
    let autolyseEnd = startMin;

    if (autolyseMin > 0) {
      const autolyseTask = scheduleBakerTask({
        plan,
        name: methodLabels[mixingMethod] || "Start method rest",
        earliestStart: startMin,
        duration: autolyseMin,
        note: ""
      });

      autolyseStart = autolyseTask.start;
      autolyseEnd = autolyseTask.end;
    }

    productStates.set(plan.recipe.id, {
      plan,
      autolyseStart,
      autolyseEnd,
      mixEnd: null,
      bulkStart: null,
      bulkEnd: null,
      readyForShapeAt: null,
      readyForBakeAt: null,
      bakedAt: null
    });
  });

  const mixQueue = Array.from(productStates.values()).sort((a, b) => {
    if (a.autolyseEnd !== b.autolyseEnd) return a.autolyseEnd - b.autolyseEnd;
    return b.plan.bulkMin - a.plan.bulkMin;
  });

  mixQueue.forEach((state) => {
    const plan = state.plan;
    const process = plan.recipe.process;

    const mixTask = scheduleMixerTask({
      plan,
      name: "Mix dough",
      earliestStart: state.autolyseEnd,
      duration: Number(process.mixMin) || 0,
      note: formatWeight(plan.doughWeight, "dough")
    });

    state.mixEnd = mixTask.end;
    state.bulkStart = mixTask.end;
    state.bulkEnd = state.bulkStart + plan.bulkMin;

    schedulePassiveTask({
      plan,
      name: "Bulk fermentation",
      start: state.bulkStart,
      duration: plan.bulkMin,
      note: ""
    });

    state.readyForShapeAt = state.bulkEnd;
  });

  const foldTasks = [];

  Array.from(productStates.values()).forEach((state) => {
    const plan = state.plan;
    const process = plan.recipe.process;
    const foldCount = Number(process.foldCount) || 0;
    const foldInterval = Number(process.foldIntervalMin) || 30;
    const foldDuration = Number(process.foldDurationMin) || 5;

    for (let i = 1; i <= foldCount; i++) {
      const targetStart = state.bulkStart + i * foldInterval;

      foldTasks.push({
        plan,
        name: `Fold ${i}`,
        earliestStart: targetStart,
        duration: foldDuration
      });
    }
  });

  foldTasks
    .sort((a, b) => {
      if (a.earliestStart !== b.earliestStart) {
        return a.earliestStart - b.earliestStart;
      }

      return a.plan.recipe.name.localeCompare(b.plan.recipe.name);
    })
    .forEach((fold) => {
      scheduleBakerTask({
        plan: fold.plan,
        name: fold.name,
        earliestStart: fold.earliestStart,
        duration: fold.duration,
        note: ""
      });
    });

  const shapingQueue = Array.from(productStates.values()).sort(
    (a, b) => a.readyForShapeAt - b.readyForShapeAt
  );

  shapingQueue.forEach((state) => {
    const plan = state.plan;
    const process = plan.recipe.process;

    let current = state.readyForShapeAt;

    const divideAndPreshapeMin = Number(process.divideAndPreshapeMin) || 0;

    if (divideAndPreshapeMin > 0) {
      const divideTask = scheduleBakerTask({
        plan,
        name: "Divide and pre-shape",
        earliestStart: current,
        duration: divideAndPreshapeMin,
        note: ""
      });

      current = divideTask.end;
    }

    const benchRestMin = Number(process.benchRestMin) || 0;

    if (benchRestMin > 0) {
      schedulePassiveTask({
        plan,
        name: "Bench rest",
        start: current,
        duration: benchRestMin,
        note: ""
      });

      current += benchRestMin;
    }

    const finalShapeMin = Number(process.finalShapeMin) || 0;

    if (finalShapeMin > 0) {
      const shapeTask = scheduleBakerTask({
        plan,
        name: "Final shape",
        earliestStart: current,
        duration: finalShapeMin,
        note: ""
      });

      current = shapeTask.end;
    }

    schedulePassiveTask({
      plan,
      name: "Final proof",
      start: current,
      duration: plan.finalProofMin,
      note: ""
    });

    state.readyForBakeAt = current + plan.finalProofMin;
  });

  const bakeQueue = Array.from(productStates.values()).sort(
    (a, b) => a.readyForBakeAt - b.readyForBakeAt
  );

  bakeQueue.forEach((state) => {
    const plan = state.plan;
    let current = state.readyForBakeAt;

    for (let load = 1; load <= plan.ovenLoads; load++) {
      const bakeTask = scheduleOvenTask({
        plan,
        name: plan.ovenLoads > 1 ? `Bake load ${load}` : "Bake",
        earliestStart: current,
        duration: plan.bakeMin,
        note: `${Math.round(plan.bakeTempF)}°F`
      });

      current = bakeTask.end;
    }

    state.bakedAt = current;

    schedulePassiveTask({
      plan,
      name: "Cool",
      start: current,
      duration: Number(plan.recipe.process.coolMin) || 0,
      note: ""
    });
  });

  // Respect each custom sequence and reserve the same shared resources as standard recipes.
  for(const plan of plans.filter(p=>p.tasks)) {
    let current=startMin;
    for(const task of plan.tasks) {
      const args={...task,plan,earliestStart:current,start:current};
      const scheduleTask={baker:scheduleBakerTask,mixer:scheduleMixerTask,
        oven:scheduleOvenTask,passive:schedulePassiveTask}[task.resource];
      current=scheduleTask(args).end;
    }
  }
  return schedule.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;

    if(a.product===b.product) return 0;
    const resourceOrder = {
      baker: 1,
      mixer: 2,
      passive: 3,
      oven: 4
    };

    return (resourceOrder[a.resource] || 99) - (resourceOrder[b.resource] || 99);
  });
}

export function convertIngredientMode(recipe,nextMode,previewPlan) {
  const fixed = nextMode === "weight";
  const flour = previewPlan.baseFlourG;
  // The planner applies climate corrections at calculation time in either mode.
  const adjustment = (previewPlan.humidityAdj + previewPlan.altitudeAdj.hydrationPct) * flour / 100;
  const water = Math.max(0,previewPlan.waterG-adjustment);
  const initial = Math.max(0,previewPlan.initialWaterG-adjustment);
  const rows = (items, breakdown) => items.map((item,index) => fixed
    ? {...item,grams:breakdown[index].grams,explicitAmounts:{grams:true}}
    : {...item,pct:breakdown[index].pct});
  const amounts = fixed ? {
    hydrationWeightG:water, initialHydrationWeightG:initial,
    bassinageWeightG:previewPlan.bassinageWaterG,
    starterWeightG:previewPlan.starterG, saltWeightG:previewPlan.saltG,
    explicitAmounts:{hydrationWeightG:true,initialHydrationWeightG:true,
      bassinageWeightG:true,starterWeightG:true,saltWeightG:true}
  } : {
    preBakeUnitWeight:previewPlan.doughWeight,
    finishedUnitWeight:previewPlan.desiredBakedWeight,
    hydrationPct:water*100/flour,initialHydrationPct:initial*100/flour,
    bassinagePct:previewPlan.bassinageWaterG*100/flour,
    starterPct:previewPlan.starterPct,saltPct:previewPlan.saltPct
  };
  return {
    ...recipe, ...amounts, ingredientMode:nextMode,
    flourTypes:rows(recipe.flourTypes,previewPlan.flourBreakdown),
    otherIngredients:rows(recipe.otherIngredients,previewPlan.otherBreakdown)
  };
}
