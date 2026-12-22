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
  const saved = linked && profile.completedSelection?.subscription === id;
  const previous = profile.subscriptionPlan || (linked && profile.lastActivePlan);
  const lower = active && linked && limits[plan] &&
    (previous === "pro" || limits[previous] > limits[plan]);
  const pending = profile.pendingSelection;
  const start = subscription.items?.data?.[0]?.current_period_start ?? subscription.current_period_start;
  const schedule = subscription.schedule?.id || subscription.schedule;
  const matches = pending && pending.subscription === id && pending.from === previous &&
    pending.target === plan && start && pending.start === start && (!schedule || schedule === pending.schedule);
  const choices = matches ? cleanModules(pending.tools) : [];
  const allowed = plan === "pro" ? "all" :
    lower ? (choices.length === limits[plan] ? choices : []) :
    (saved ? cleanModules(profile.completedSelection.tools) : selected).slice(0, limits[plan]);
  const extra = {};
  if (!active && linked && previous) extra.lastActivePlan = previous;
  if (active && profile.lastActivePlan) extra.lastActivePlan = null;
  // Even an empty selection supersedes checkout metadata on subsequent events.
  if (lower) extra.completedSelection = { subscription: id, tools: allowed };
  if (pending && (!linked || status === "canceled" || subscription.cancel_at_period_end ||
      (active && (previous !== plan || schedule !== pending.schedule)))) extra.pendingSelection = null;
  return {
    ...extra,
    subscriptionStatus: active ? "active" : "expired",
    subscriptionPlan: active ? plan : null,
    allowedModules: active ? allowed : [],
    stripeCustomerId: customer,
    stripeSubscriptionId: id
  };
}
