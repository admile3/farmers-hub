import test from "node:test";
import assert from "node:assert/strict";
import {
  findSupply,
  requestFor,
  receivedStock,
  amount,
  safeLink,
} from "../src/lib/supplies.js";
const old = { id: "old", barcode: "FH-REORDER-ABC123", name: "Bags" };
test("existing tags retain identity and default to one pack", () => {
  const item = findSupply([old], " fh-reorder-abc123 ");
  const row = requestFor(item, "barcode");
  assert.deepEqual([row.itemId, row.quantity, row.unit], ["old", 1, "pack"]);
});
test("UPC preserves zeroes, rejects ambiguous and archived codes", () => {
  const item = { ...old, upc: "00123" };
  assert.equal(findSupply([item], "00123"), item);
  assert.throws(() => findSupply([item], "123"));
  assert.throws(() => findSupply([item, item], "00123"));
  assert.throws(() => findSupply([{ ...item, active: false }], "00123"));
});
test("receipts convert packs and optionally update cost", () => {
  const stock = { quantityOnHand: 2, reorderPoint: 5 },
    row = { quantity: 2, packageSize: 10, cost: "4.50" };
  assert.equal(amount(row), 9);
  assert.deepEqual(receivedStock(stock, row, true), {
    quantityOnHand: 22,
    status: "In Stock",
    costPerUnit: 0.45,
  });
  assert.equal(receivedStock(stock, row, false).costPerUnit, undefined);
  assert.throws(() => receivedStock(null, row, true));
  assert.equal(safeLink("javascript:void(0)"), "");
});
