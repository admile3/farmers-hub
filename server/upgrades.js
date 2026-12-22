import { cleanModules, limits, priceIds } from "./plans.js";

export function matchesSubscription(profile, subscription, uid) {
  const price = priceIds()[profile?.subscriptionPlan];
  return Boolean(price && profile.subscriptionStatus === "active" &&
    subscription.status === "active" && subscription.metadata?.uid === uid &&
    subscription.customer === profile.stripeCustomerId && subscription.id === profile.stripeSubscriptionId &&
    subscription.items.data.length === 1 && subscription.items.data[0].price.id === price);
}

export function upgradeFlow(profile, subscription, uid, target, base) {
  const from = profile.subscriptionPlan;
  const valid = (from === "basic" && target === "growth") ||
    (["basic", "growth"].includes(from) && target === "pro");
  if (!valid || !matchesSubscription(profile, subscription, uid) ||
      subscription.cancel_at_period_end || subscription.cancel_at || subscription.pending_update ||
      subscription.schedule || subscription.pause_collection) return null;
  const price = priceIds()[target];
  const item = subscription.items.data[0];
  if (!price || price === item.price.id || item.quantity !== 1 || !item.id) return null;
  return {
    type: "subscription_update_confirm",
    subscription_update_confirm: {
      subscription: subscription.id,
      items: [{ id: item.id, price, quantity: 1 }]
    },
    after_completion: { type: "redirect", redirect: { return_url: base + "/?subscription=success&upgrade=" + target } }
  };
}

// Allow a single completion of an underfilled plan, never swapping existing tools.
export function completeSelection(profile, subscription, uid, requested) {
  if (!matchesSubscription(profile, subscription, uid)) return null;
  const limit = limits[profile.subscriptionPlan];
  const current = cleanModules(profile.allowedModules);
  const next = cleanModules(requested);
  if (!limit || !Array.isArray(profile.allowedModules) || current.length >= limit ||
      !Array.isArray(requested) || requested.length !== limit || next.length !== limit ||
      current.some(key => !next.includes(key))) return null;
  return [...current, ...next.filter(key => !current.includes(key))];
}
