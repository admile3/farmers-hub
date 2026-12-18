import test from "node:test";
import assert from "node:assert/strict";
import { marketPickups, prepReference } from "../src/lib/marketPrep.js";

const date = "2026-11-01";
const product = { sourceType: "manual", sourceProductId: "bread", unitLabel: "each" };
const row = { productId: "bread", unit: "Each", quantityOnHand: 2.5 };
const order = { dueDate: date, fulfillmentType: "Market pickup", status: "Confirmed",
  lineItems: [{ productId: "bread", unitLabel: "each", quantity: 3 }] };

test("only committed market pickups on the selected local date count", () => {
  const orders = ["Confirmed", "In Production", "Ready", "Draft", "Completed", "Cancelled"]
    .map(status => ({ ...order, status }));
  orders.push({ ...order, fulfillmentType: "Delivery" }, { ...order, dueDate: "2026-11-02" });
  const pickups = marketPickups(orders, date);
  assert.equal(pickups.length, 3);
  assert.equal(prepReference(product, [], pickups, date).reserved, 9);
});

test("stock sums matching units through the best-by date across active lots", () => {
  const stock = [row, { ...row, bestByDate: date }, { ...row, bestByDate: "2026-10-31" },
    { ...row, status: "Archived" }, { ...row, unit: "case" }, { ...row, productId: "other" }];
  assert.deepEqual(prepReference(product, stock, [order], date), { onHand: 5, reserved: 3 });
  assert.equal(prepReference(product, [{ ...row, quantityOnHand: 0 }], [], date).onHand, 0);
  assert.deepEqual(prepReference({}, stock, [order], date), { onHand: null, reserved: null });
});

test("recipe inventory and orders match only the linked package", () => {
  const spice = { ...product, sourceType: "spice", sourceVariantIndex: 0 };
  const inventory = [0, 1].map(i => ({ ...row, productId: "spice-bread", variantId: "spice-bread-variant-" + i }));
  const lineItems = [0, 1].map(i => ({ ...order.lineItems[0], productId: "spice-bread-" + i }));
  assert.deepEqual(prepReference(spice, inventory, [{lineItems}], date), {onHand: 2.5, reserved: 3});
  const loaf = { ...product, sourceType: "baking" };
  assert.equal(prepReference(loaf, [{ ...row, productId: "baking-bread" }], null, date).onHand, 2.5);
});
