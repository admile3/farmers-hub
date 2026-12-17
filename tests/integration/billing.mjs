import assert from "node:assert/strict";
import { billingIdentity, portalCustomer } from "../../server/billingIdentity.js";
const req = { headers: {}, body: { uid: "untrusted", email: "wrong@example.com" }, method: "POST" };
const res = { setHeader() {}, status(n) { this.code = n; return this; }, json() {} };
process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
for (const name of ["create-billing-portal-session", "create-checkout-session"]) {
  const { default: handler } = await import("../../api/" + name + ".js");
  res.code = null;
  await handler(req, res);
  assert.equal(res.code, 401);
}
req.headers.authorization = "Bearer token";
const verified = { uid: "verified", email: "verified@example.com" };
assert.deepEqual(await billingIdentity(req, res, async () => verified), verified);
const stripe = { subscriptions: { retrieve: async () => ({ metadata: { uid: "verified" }, customer: "cus_1" }) } };
const profile = { stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1" };
assert.equal(await portalCustomer("other", profile, stripe), null);
assert.equal(await portalCustomer("verified", { ...profile, stripeCustomerId: "other" }, stripe), null);
assert.equal(await portalCustomer("verified", profile, stripe), "cus_1");
await import("../../api/stripe-webhook.js");
console.log("Billing identity and customer ownership checks passed");
