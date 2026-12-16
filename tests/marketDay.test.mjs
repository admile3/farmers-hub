import test from "node:test";
import assert from "node:assert/strict";
import { localDateKey, taskRunsToday } from "../src/lib/routines.js";

test("the market day uses the vendor's local calendar date", () => {
  for (const hour of [0, 23]) {
    assert.equal(localDateKey(new Date(2026, 0, 2, hour, 30)), "2026-01-02");
  }
});

test("the dashboard and daily operations count the same scheduled tasks", () => {
  const sunday = new Date(2026, 4, 3);
  const monday = new Date(2026, 4, 4);
  const tasks = [
    { id: "daily", scheduleType: "daily" },
    { id: "weekday", scheduleType: "weekdays" },
    { id: "market", scheduleType: "custom", daysOfWeek: [0, 6] },
    { id: "paused", active: false, scheduleType: "daily" }
  ];
  const scheduled = date => tasks.filter(task => taskRunsToday(task, date)).map(task => task.id);
  assert.deepEqual(scheduled(sunday), ["daily", "market"]);
  assert.deepEqual(scheduled(monday), ["daily", "weekday"]);
});
