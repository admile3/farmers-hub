import catalog from "../catalog.mjs";

export function summarize(rows) {
  if (!Array.isArray(rows)) throw new Error("Missing activity");
  const keys = [...new Set(rows.map(row => row.key))];
  if (!keys.length) return null;
  const tools = keys.map(key => catalog.find(item => item.key === key));
  if (tools.some(tool => !tool) || rows.some(row => !Number.isSafeInteger(row.count) || row.count <= 0)) {
    throw new Error("Invalid activity");
  }
  const plan = keys.length <= 2 ? "basic" : keys.length <= 4 ? "growth" : "pro";
  return { rows, tools, keys, plan, spare: plan === "basic" ? 2-keys.length : plan === "growth" ? 4-keys.length : 0 };
}

export const pricingPlans = [
  {
    plan: "basic",
    eyebrow: "Basic",
    price: "$5/month",
    description:
      "Choose any 2 modules. For example, pair Baking Planner with Products & Pricing."
  },
  {
    plan: "growth",
    eyebrow: "Growth",
    price: "$10/month",
    description:
      "Choose any 4 modules. For example, combine Inventory, Orders, Market Prep Planner and Sales."
  },
  {
    plan: "pro",
    eyebrow: "Pro",
    price: "$15/month",
    description:
      "Unlock every Market Vendor Toolkit module after your trial. Best for full business management.",
    feature: "All modules"
  }
];
