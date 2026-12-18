import test from "node:test";
import assert from "node:assert/strict";
import { shiftPeriod } from "../src/lib/calendarNavigation.js";
import { localDateKey } from "../src/lib/routines.js";

test("month navigation clamps to February in both directions", () => {
  assert.equal(localDateKey(shiftPeriod(new Date(2026,0,31),"month",1)), "2026-02-28");
  assert.equal(localDateKey(shiftPeriod(new Date(2024,2,31),"month",-1)), "2024-02-29");
});

test("day and week navigation cross year boundaries without changing the input", () => {
  const date = new Date(2026,11,31);
  assert.equal(localDateKey(shiftPeriod(date,"day",1)), "2027-01-01");
  assert.equal(localDateKey(shiftPeriod(date,"week",1)), "2027-01-07");
  assert.equal(localDateKey(date), "2026-12-31");
});
