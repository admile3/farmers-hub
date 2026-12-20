import test from "node:test";
import assert from "node:assert/strict";
import { confirmations, moduleGuides } from "../src/lib/moduleGuides.js";

test("every non-baking guide has separate progress and complete task routes", () => {
  const guides = Object.values(moduleGuides);
  assert.equal(guides.length, 19);
  assert.equal(new Set(guides.map(g => g.id)).size, guides.length);
  for (const guide of guides) {
    assert.ok(guide.tasks.length >= 2);
    assert.deepEqual(guide.tasks.flatMap(([, ...ids]) => ids), guide.tour);
    for (const id of guide.tour) {
      const step = guide.steps[id];
      assert.ok(step.title && step.selector && step.text, guide.title);
    }
  }
});

test("save confirmations map to known steps and exclude errors", () => {
  for (const [key, guide] of Object.entries(moduleGuides)) {
    for (const [id, messages] of Object.entries(confirmations[key])) {
      assert.ok(guide.steps[id], key + "/" + id);
      for (const message of messages) assert.doesNotMatch(message, /fail|could not|error/i);
    }
  }
});

test("pricing moves from Add Product to the editor before confirming a save", () => {
  const { start, name, cost, save } = moduleGuides.pricing.steps;
  assert.equal(start.completedSelector, ".pricingProductDetailsPanel");
  assert.match(start.confirmation, /opened/);
  assert.doesNotMatch([start, name, cost, save].map(step => step.text).join(" "), /bread|loa(f|ves)|baking/i);
  assert.equal(save.selector, ".pricingProductDetailsPanel > .formActions:last-child");
  assert.ok(confirmations.pricing.save.includes("Product saved."));
});
