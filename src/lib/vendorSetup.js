export const trades = [
  ["baking", "Baked goods"], ["spice", "Spices & seasonings"],
  ["preserved-foods", "Preserved foods"], ["planting", "Produce"],
  ["flower-studio", "Flowers"], ["farm-apothecary", "Soaps & body care"],
  ["herd-tracker", "Meat & livestock"], ["daily-operations", "Eggs & dairy"],
  ["handmade", "Handmade goods"], ["other", "Other products"]
];

export const goals = [
  ["pricing", "Price my products"], ["inventory", "Manage stock"],
  ["production", "Plan production"], ["sales", "Track sales"],
  ["orders", "Manage orders"], ["market", "Prepare for markets"],
  ["supply-manager", "Reorder supplies"],
  ["permit-grants", "Track permits & deadlines"]
];

// The first action is a real module visit. Only editors that handle useNewEntry
// get the action parameter. Progress is derived from saved records.
export const tasks = {
  pricing: ["Add a product", "products", "Enter a product name, batch costs and selling price, then save."],
  inventory: ["Add a stock item", "inventoryItems", "Enter an item you have on hand and count how many are ready to sell."],
  sales: ["Record a sale", "sales", "Enter a recent sale or the total from a market you worked."],
  orders: ["Enter an order", "orders", "Add a customer, the products they ordered and a pickup date."],
  market: ["Plan a market", "marketPrepPlans", "Name your next market, set a date and add a product to pack."],
  "permit-grants": ["Add a permit", "permitGrantItems", "Enter a permit and its renewal date to keep track of the deadline."],
  baking: ["Create a recipe", "bakingPlanner", "Choose your baking mode, then open Recipes to enter a formula you already use."],
  spice: ["Create a blend", "spiceRecipes", "Open Recipe Builder and enter your blend in parts."],
  "preserved-foods": ["Add a recipe", "preservedFoodsRecipes", "Open Recipe Builder to enter your ingredients and jar size."],
  planting: ["Plan a planting", "plantingBatches", "Choose New Planting and enter a crop and planting date."],
  "flower-studio": ["Build an arrangement", "flowerStudioArrangements", "Add stems in Flower Garden, then build and price a bouquet."],
  "farm-apothecary": ["Start a batch", "farmApothecaryBatches", "Choose New Batch and list the materials for a product you make."],
  "herd-tracker": ["Add an animal", "herd", "Choose Add Animal to enter a tag and animal details."],
  "daily-operations": ["Create a routine", "dailyOperationTasks", "Choose New Routine and set up a task you repeat each day."],
  "supply-manager": ["Save a supply", "dailyOperationReorderItems", "Use the “New Supply” button to save an item you buy regularly."],
  lists: ["Create a checklist", "lists", "Choose New List and add your regular production tasks."]
};

export function recommend(tradeKeys, goalKeys, allowed) {
  const specialties = tradeKeys.filter(key => trades.some(([id]) => id === key) && tasks[key]);
  const priorities = goalKeys.map(key => key === "production" ? specialties[0] || "lists" : key);
  const unique = [...new Set([...priorities, ...specialties, "pricing", "market", "sales", "inventory", "orders"])];
  return unique.filter(key => allowed.includes(key) && Object.hasOwn(tasks, key)).slice(0, 4);
}

export function taskPath(tool) {
  return tool.path + (["pricing","orders","market","sales","inventory","permit-grants"].includes(tool.key) ? "?action=new" : "?setup=1");
}

export function hasRecord(key, records) {
  const rows = key === "baking" ? records.flatMap(row => row.recipes || []) : records;
  return rows.some(row => row.id !== "revision" && !row.isSample &&
    !/^sample[-_]/i.test(row.id) && !/^sample\b/i.test(row.name || row.marketName || ""));
}
