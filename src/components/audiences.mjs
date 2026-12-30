export const crafts = [
  ["for-bakers", "For Bakers", "Six preorders and eighteen for the shelf. Plan Friday’s 24 loaves.", "baking", "orders"],
  ["preserves", "Pickles & preserves", "A regular asks for July’s dills. Find your lot notes, then plan the next batch by jar count.", "preserved-foods", "inventory"],
  ["spices", "Spice blends", "Fill thirty 3-ounce jars from 100 ounces of seasoning. Save the last 10 ounces as bulk.", "spice", "inventory"],
  ["apothecary", "Soap & candles", "Which bars finish curing before the fair? Check the dates, then decide what’s ready.", "farm-apothecary", "calendar"],
  ["flowers", "Flowers", "Start with your ZIP code, explore flowers for your zone and build a bouquet stem by stem.", "flower-studio", "inventory"],
  ["growers", "Produce", "Work back from Thursday’s restaurant delivery to find a sowing date for radish shoots.", "planting", "calendar"],
  ["livestock", "Livestock & meat", "Look up an animal’s parents and health history. For meat sales, follow a processing-ready steer through to packaged cuts.", "herd-tracker", "butcherboard"],
];

export const selling = [
  ["home-pickup", "Home pickup", "Jamie owes $12 for two loaves. Choose Other in Orders and note “Saturday, 9 am, front porch.” You can run the whole week from home.", "orders"],
  ["farmstands", "Farmstands", "Set a recurring noon restock check for your roadside stand. Count what’s left, update stock and enter a separate closing total.", "inventory", "daily-operations", "sales"],
  ["farmers-markets", "Farmers markets", "Check confirmed Market pickups against the same product and unit for Saturday. Check locations, then choose how much extra to pack.", "orders", "market"],
  ["makers-markets", "Makers markets", "Check custom Event pickups and reset your display checklist for the next show.", "orders", "lists"],
  ["direct-orders", "Direct orders & wholesale", "Look up the shop’s last order of jam and set a date to follow up before the next delivery.", "customers", "orders"],
];

const groups = [
  ["Production", ["baking","preserved-foods","spice","farm-apothecary","flower-studio","herd-tracker","butcherboard"]],
  ["Planning", ["planting","permit-grants","calendar","lists"]],
  ["Products & supplies", ["pricing","supply-manager","inventory","thermal-printer"]],
  ["Orders & daily work", ["orders","sales","customers","market","daily-operations"]],
];

export function directory(tools) {
  const remaining = new Set(tools.map(tool => tool.key));
  const lists = groups.map(([name, keys]) => [name, keys.filter(key => remaining.delete(key))]);
  lists.at(-1)[1].push(...remaining);
  return lists;
}
