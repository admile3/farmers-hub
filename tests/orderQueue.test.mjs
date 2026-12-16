import test from "node:test";
import assert from "node:assert/strict";
import { matchesQueue, compareOrders, dueLabel } from "../src/lib/orderQueue.js";

const today = "2026-12-15";
const yesterday = "2026-12-14";

test("closed orders stay out of deadline queues", () => {
  for (const status of ["Completed", "Cancelled"]) {
    for (const dueDate of [today, yesterday]) {
      const order = { status, dueDate };
      for (const filter of ["Due today", "Overdue", "Open orders"]) {
        assert.equal(matchesQueue(order, filter, today), false);
      }
      assert.ok(matchesQueue(order, "All orders", today));
      assert.ok(matchesQueue(order, status, today));
    }
  }
});

test("ready orders can also be due today or overdue", () => {
  const ready = { status: "Ready", dueDate: today };
  assert.ok(matchesQueue(ready, "Ready", today));
  assert.ok(matchesQueue(ready, "Due today", today));
  assert.ok(matchesQueue({...ready, dueDate: yesterday}, "Overdue", today));
  assert.equal(dueLabel({}, today), "No date");
});

test("nearest open deadlines first, then undated, then most recent closed", () => {
  const rows = [{}, {dueDate: today}, {dueDate: yesterday},
    {status: "Completed", dueDate: yesterday}, {status: "Cancelled", dueDate: today}];
  assert.deepEqual([...rows].sort(compareOrders), [2,1,0,4,3].map(i => rows[i]));
});
