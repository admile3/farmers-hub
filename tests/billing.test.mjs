import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionChange, cleanModules, limits } from "../server/plans.js";

const subscription = {
  id: "sub_1", customer: "cus_1", status: "active",
  metadata: { uid: "owner", verifiedCheckout: "1", plan: "pro", selectedModules: "orders,sales,inventory,lists,calendar" },
  items: { data: [{ price: { id: "price_basic" } }] }
};
const linked = { stripeSubscriptionId: "sub_1", stripeCustomerId: "cus_1" };
process.env.STRIPE_BASIC_PRICE_ID = "price_basic";
process.env.STRIPE_GROWTH_PRICE_ID = "price_growth";
process.env.STRIPE_PRO_PRICE_ID = "price_pro";

test("price, not metadata, determines paid access and maximum module count", () => {
  const change = subscriptionChange({}, subscription, true);
  assert.equal(change.subscriptionPlan, "basic");
  assert.deepEqual(change.allowedModules, ["orders", "sales"].slice(0, limits.basic));
  assert.deepEqual(cleanModules(["orders", "orders", "all", "admin"]), ["orders"]);
  const priced = id => ({ ...subscription, items: { data: [{ price: { id } }] } });
  assert.equal(subscriptionChange({}, priced("price_growth"), true).allowedModules.length, limits.growth);
  assert.equal(subscriptionChange({}, priced("price_pro"), true).allowedModules, "all");
  assert.throws(() => subscriptionChange({}, priced("unsupported"), true));
});

test("Stripe cannot replace an admin or grant privileges from an unrelated event", () => {
  assert.equal(subscriptionChange({ subscriptionStatus: "admin" }, subscription, true), null);
  assert.equal(subscriptionChange({}, subscription, false), null);
  assert.equal(subscriptionChange({}, { ...subscription, metadata: {} }, true), null);
  assert.equal(subscriptionChange(linked, { ...subscription, id: "old", status: "canceled" }, false), null);
  assert.equal(subscriptionChange(linked, { ...subscription, status: "canceled" }, false).subscriptionStatus, "expired");
  assert.equal(subscriptionChange(linked, { ...subscription, status: "incomplete" }, true).subscriptionStatus, "expired");
});
