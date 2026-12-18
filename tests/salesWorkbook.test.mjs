import test from "node:test";
import assert from "node:assert/strict";
import { salesSheets } from "../src/lib/salesWorkbook.js";

test("multi-item sales and daily totals contribute once to net sales", () => {
  const [sales, items] = salesSheets([
    { id: "001", saleDate: "2026-03-08", netSales: "12.50", customerName: "=1+1",
      lines: [{ productName: "Tea", quantity: 1 }, { productName: "Jam", quantity: 2 }] },
    { id: "002", saleDate: "2026-03-08", netSales: 8, entryMode: "daily-total" }
  ]);
  assert.equal(sales.data.length, 3);
  assert.equal(items.data.length, 3);
  assert.deepEqual(items.data.slice(1).map(row => row[1]), ["001", "001"]);
  assert.equal(sales.data[1][0].value.toISOString(), "2026-03-08T00:00:00.000Z");
  assert.equal(sales.data[1][4], "=1+1");
  assert.equal(sales.data[1][13] + sales.data[2][13], 20.5);
  for (const sheet of [sales, items]) {
    assert.ok(sheet.data.every(row => row.length === sheet.columns.length));
    assert.deepEqual(sheet.autoFilter.to, { row: 3, column: sheet.columns.length });
  }
});

test("daily totals do not generate placeholder products", () => {
  const [, items] = salesSheets([{ id: "003", saleDate: "2026-01-01", entryMode: "daily-total" }]);
  assert.equal(items.data.length, 1);
  assert.equal(items.autoFilter, false);
});
