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

// Only expose the next contiguous phase of the customer's own schedule.
export function scheduledChange(profile, sub, uid, schedule) {
  if (!matchesSubscription(profile, sub, uid) || !schedule?.id ||
      schedule.id !== sub.schedule || schedule.subscription !== sub.id ||
      schedule.status !== "active" || sub.cancel_at_period_end || sub.cancel_at) return null;
  const start = schedule.current_phase?.end_date;
  if (!start || start !== (sub.items.data[0].current_period_end ?? sub.current_period_end)) return null;
  const phase = schedule.phases.find(p => p.start_date === start);
  if (phase?.items.length !== 1 || phase.items[0].quantity !== 1) return null;
  const price = phase.items[0].price;
  const target = Object.keys(limits).find(k => priceIds()[k] && priceIds()[k] === (price?.id || price));
  if (!target || limits[target] >= (limits[profile.subscriptionPlan] ?? Infinity)) return null;
  return { subscription: sub.id, schedule: schedule.id, from: profile.subscriptionPlan, target, start };
}

export function futureSelection(profile, change, requested) {
  const tools = cleanModules(requested);
  const current = cleanModules(profile.allowedModules);
  const count = limits[change.target];
  if (!Array.isArray(requested) || requested.length !== count || tools.length !== count) return null;
  if (change.from === "growth" && (current.length >= count
    ? tools.some(t => !current.includes(t)) : current.some(t => !tools.includes(t)))) return null;
  return { ...change, tools };
}
