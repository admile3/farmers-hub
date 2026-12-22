export const modules = [
  "baking",
  "butcherboard",
  "calendar",
  "customers",
  "daily-operations",
  "farm-apothecary",
  "flower-studio",
  "herd-tracker",
  "inventory",
  "lists",
  "market",
  "orders",
  "permit-grants",
  "planting",
  "preserved-foods",
  "pricing",
  "sales",
  "spice",
  "supply-manager",
  "thermal-printer"
];

export const limits = { basic: 2, growth: 4 };

export function priceIds() {
  return {
    basic: process.env.STRIPE_BASIC_PRICE_ID,
    growth: process.env.STRIPE_GROWTH_PRICE_ID,
    pro: process.env.STRIPE_PRO_PRICE_ID
  };
}

export function cleanModules(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter(key => modules.includes(key)))];
}

// Stripe's actual recurring price determines the plan. Never elevate from metadata.
export function subscriptionChange(profile, subscription, checkout) {
  if (!profile || profile.subscriptionStatus === "admin") return null;
  const { id, customer, metadata, status } = subscription;
  const linked = profile.stripeSubscriptionId === id && profile.stripeCustomerId === customer;
  if (!linked && !(checkout && metadata?.verifiedCheckout === "1")) return null;
  const active = status === "active" || status === "trialing";
  if (!active && !linked && profile.subscriptionStatus === "active") return null;
  const price = subscription.items?.data?.[0]?.price?.id;
  const plan = Object.entries(priceIds()).find(([, value]) => value && value === price)?.[0];
  if (active && !plan) throw new Error("Unrecognized Stripe subscription price");
  const selected = cleanModules((metadata?.selectedModules || metadata?.selectedModule || "").split(","));
  // Stripe keeps the original checkout metadata after a portal upgrade.
  const completed = linked && profile.completedSelection?.subscription === id
    ? cleanModules(profile.completedSelection.tools) : [];
  const allowed = plan === "pro" ? "all" :
    cleanModules([...completed, ...selected]).slice(0, limits[plan]);
  return {
    subscriptionStatus: active ? "active" : "expired",
    subscriptionPlan: active ? plan : null,
    allowedModules: active ? allowed : [],
    stripeCustomerId: customer,
    stripeSubscriptionId: id
  };
}
