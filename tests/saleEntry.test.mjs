import test from "node:test";
import assert from "node:assert/strict";
import { enteredLines, lineError } from "../src/lib/saleEntry.js";

const blank = { productName: "", quantity: 1, unitPrice: "", discount: "" };
const loaf = { ...blank, productName: "Sourdough loaf", unitPrice: "8.00" };

test("a default quantity alone cannot create a sale", () => {
  assert.match(lineError(enteredLines([blank])), /Choose a product/);
  assert.deepEqual(enteredLines([loaf, blank]), [loaf]);
});

test("incomplete entries explain which item needs attention", () => {
  assert.match(lineError([loaf, { ...blank, unitPrice: "4" }]), /Item 2.*name/);
  assert.match(lineError([{ ...loaf, unitPrice: "" }]), /price/);
  assert.match(lineError([{ ...loaf, quantity: 0 }]), /quantity/);
});

test("free items and full discounts are valid, negative prices and excess discounts are not", () => {
  assert.equal(lineError([{ ...loaf, unitPrice: 0 }]), "");
  assert.equal(lineError([{ ...loaf, discount: "8.00" }]), "");
  assert.match(lineError([{ ...loaf, discount: "8.01" }]), /discount/);
  assert.match(lineError([{ ...loaf, unitPrice: -1 }]), /price/);
});
