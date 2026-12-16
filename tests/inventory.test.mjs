import test from "node:test";
import assert from "node:assert/strict";
import { daysUntil, bestByLabel, stockChange } from "../src/lib/inventory.js";

test("best-by dates use calendar days across clock changes and year boundaries", () => {
  assert.equal(daysUntil("2026-11-02", "2026-11-01"), 1);
  assert.equal(daysUntil("2026-03-08", "2026-03-09"), -1);
  assert.equal(daysUntil("2027-01-01", "2026-12-18"), 14);
  assert.equal(daysUntil("2026-02-30"), null);
  assert.equal(daysUntil(""), null);
  assert.equal(bestByLabel(0), "Today");
  assert.equal(bestByLabel(-1), "1 day past");
});
test("one-unit adjustments retain fractional quantities and observe reorder points", () => {
  const item = { quantityOnHand: 1.5, reorderPoint: 2 };
  assert.deepEqual(stockChange(item, 1), { quantityOnHand: 2.5, status: "In Stock" });
  assert.deepEqual(stockChange(item, -1), { quantityOnHand: 0.5, status: "Low Stock" });
  assert.equal(stockChange({ quantityOnHand: 1.1 }, -1).quantityOnHand, 0.1);
});
test("depleting stock clears the date and prevents negative or archived changes", () => {
  assert.deepEqual(stockChange({quantityOnHand: 1}, -1), {quantityOnHand: 0, status: "Out of Stock", bestByDate: ""});
  assert.throws(() => stockChange({quantityOnHand: 0.5}, -1));
  assert.throws(() => stockChange({quantityOnHand: 5, status: "Archived"}, 1));
});
