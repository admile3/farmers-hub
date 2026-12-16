import test from "node:test";
import assert from "node:assert/strict";
import { addDays, taskIsPending } from "../src/lib/plantingSchedule.js";

test("planting dates work forward and backward across calendar boundaries", () => {
  assert.equal(addDays("2026-10-30", 7), "2026-11-06");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addDays("", 10), "");
});

test("advancing a batch clears prior tasks and leaves harvest open until finished", () => {
  assert.equal(taskIsPending("Planted", "Plant"), false);
  assert.equal(taskIsPending("Planted", "Germination"), true);
  assert.equal(taskIsPending("Ready", "Transplant"), false);
  assert.equal(taskIsPending("Ready", "Harvest"), true);
  assert.equal(taskIsPending("Harvested", "Harvest"), false);
  assert.equal(taskIsPending("Failed", "Plant"), false);
});
