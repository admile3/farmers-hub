import test from "node:test";
import assert from "node:assert/strict";
import { bakingGuide, bakingStep } from "../src/lib/bakingWalkthrough.js";

test("tour and task checkpoints resolve to unique, described steps", () => {
  const { tasks, tour, steps } = bakingGuide;
  assert.equal(new Set(tasks.map(([label]) => label)).size, tasks.length);
  for (const route of [tour, ...tasks.map(task => task.slice(1))]) {
    assert.ok(route.length);
    assert.equal(new Set(route).size, route.length);
    for (const id of route) assert.ok(steps[id].title && steps[id].text);
  }
});

test("empty planners offer a way into the recipe library", () => {
  for (const id of ["formula", "cost", "name", "scale"])
    assert.equal(bakingStep(id, {}).target, "library");
});

test("guidance reflects the selected recipe and missing prices", () => {
  const context = { recipe: true, weights: true, unmatched: ["Rye flour"] };
  assert.match(bakingStep("formula", context).text, /350 g/);
  assert.match(bakingStep("cost", context).text, /Rye flour/);
});

test("sample guidance explains saving and inventory limits", () => {
  const context = { preview: true };
  assert.match(bakingStep("pantry", context).text, /temporary/);
  assert.match(bakingStep("save", context).text, /resets/);
  assert.match(bakingStep("finish", context).text, /cannot change stock/);
});
