import test from "node:test";
import assert from "node:assert/strict";
import { bakingGuide, bakingStep, guideForMode } from "../src/lib/bakingWalkthrough.js";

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

test("recipe creation covers added ingredients and the full timing sequence", () => {
  const create = bakingGuide.tasks.find(([label]) => label === "Create a recipe");
  for (const route of [create, bakingGuide.tour]) {
    const start = route.indexOf("formula");
    assert.deepEqual(route.slice(start + 1, start + 6), ["extras", "mix", "folds", "proof", "bake"]);
  }
  for (const id of ["extras", "mix", "folds", "proof", "bake"])
    assert.equal(bakingStep(id, {}).target, "library");
  assert.match(bakingStep("extras", { recipe: true, weights: true }).text, /50 g per finished unit/);
  assert.match(bakingStep("extras", { recipe: true }).text, /Percent to 10/);
});

test("only Advanced guides show mixing method and split water controls", () => {
  for (const mode of ["basic", "advanced"]) {
    const guide = guideForMode(mode);
    for (const key of ["method", "split"]) {
      assert.equal(guide.tour.includes(key), mode === "advanced");
      assert.equal(guide.tasks.find(([label]) => label === "Create a recipe").includes(key), mode === "advanced");
      assert.equal(Boolean(guide.steps[key]), mode === "advanced");
    }
    assert.ok(guide.tour.includes("folds"));
  }
});

test("rest guidance follows the active method and split water uses the recipe units", () => {
  const recipe = { mixingMethod: "straight" };
  assert.match(bakingStep("mix", { recipe }).text, /Autolyse/);
  assert.match(bakingStep("mix", { recipe, advanced: true }).text, /skips/);
  assert.match(bakingStep("split", { recipe, advanced: true, weights: true }).text, /325 g/);
  assert.equal(bakingStep("method", { advanced: true }).target, "library");
});
