// Read only the fields needed to distinguish saved work from examples and mirrors.
// The printer has no saved job history. Do not infer use from opening a page.
const sources = [
  ["products", "pricing", "Products"],
  ["customers", "customers", "Customers"],
  ["sales", "sales", "Sales records", "source"],
  ["orders", "orders", "Orders"],
  ["marketPrepPlans", "market", "Market plans", "marketName", "products"],
  ["inventoryItems", "inventory", "Inventory items"],
  ["bakingPlanner", "baking", "Baking recipes", "recipes"],
  ["spiceRecipes", "spice", "Spice blends"],
  ["preservedFoodsRecipes", "preserved-foods", "Preserved food recipes"],
  ["preservedFoodsBatches", "preserved-foods", "Preserved food batches"],
  ["flowerStudioArrangements", "flower-studio", "Flower arrangements"],
  ["flowerStudioFlowers", "flower-studio", "Flowers"],
  ["farmApothecaryBatches", "farm-apothecary", "Apothecary batches"],
  ["livestockBatches", "butcherboard", "Butcher Board batches"],
  ["herd", "herd-tracker", "Animals", "kind", "record.id", "record.name", "record.isSample"],
  ["plantingBatches", "planting", "Plantings"],
  ["permitGrantItems", "permit-grants", "Permits and grants"],
  ["calendarEvents", "calendar", "Calendar entries", "sourceModuleKey", "sourceModule", "sourceRecordId", "sourceEventType"],
  ["lists", "lists", "Lists"],
  ["dailyOperationTasks", "daily-operations", "Routines"],
  ["dailyOperationReorderItems", "supply-manager", "Supplies"],
  ["dailyOperationReorderRequests", "supply-manager", "Reorder requests"],
  ["spiceIngredients", "spice", "Spice ingredients"],
  ["preservedFoodsIngredients", "preserved-foods", "Preserving ingredients"]
];

function real(row) {
  return row && !row.isSample && !row.isDemo && row.id !== "revision" &&
    !/^(sample|demo)([-_]|$)/i.test(row.id) &&
    ![row.name, row.marketName, row.title].some(name => /^sample\s*[-–—]|^sample product$/i.test(name?.trim?.() || ""));
}

function countRecord(collection, row) {
  if (!real(row)) return 0;
  switch (collection) {
    case "bakingPlanner":
      return Array.isArray(row.recipes) ? row.recipes.filter(r => real(r) && r.name?.trim() &&
        !/^(rustic-loaf|ciabatta|baguette|sandwich-loaf|bread-[0-2])$/.test(r.id)).length : 0;
    case "herd":
      return Number(row.kind === "animals" && !!real(row.record));
    case "calendarEvents":
      return Number(!(row.sourceModuleKey || row.sourceModule || row.sourceRecordId || row.sourceEventType));
    case "sales":
      return Number(row.source !== "order");
    case "marketPrepPlans":
      if (Array.isArray(row.products) && row.products.length && !row.products.some(real)) return 0;
      return 1;
    default: return 1;
  }
}

export async function trialActivity(userRef) {
  // Fail as a unit so a missing collection read never suggests a smaller plan.
  const rows = await Promise.all(sources.map(async ([name, key, label, ...fields]) => {
    const result = await userRef.collection(name)
      .select("isSample", "isDemo", "name", "title", ...fields).get();
    const count = result.docs.reduce((total, doc) =>
      total + countRecord(name, { ...doc.data(), id: doc.id }), 0);
    return { key, label, count };
  }));
  return rows.filter(row => row.count > 0);
}
