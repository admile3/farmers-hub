import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tours } from "../src/components/toolTours.js";

test("each module beyond the live baking and supply demos has multiple distinct sample screens", () => {
  const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const catalog = app.slice(app.indexOf("const modules ="), app.indexOf("const pricingPlans ="));
  const paths = Array.from(catalog.matchAll(/path: "\/([^"]+)"/g), match => match[1]);
  assert.deepEqual([...Object.keys(tours), "baking-planner", "supply-manager"].sort(), paths.sort());
  for (const [name, steps] of Object.entries(tours)) {
    assert.ok(steps.length >= 2, name);
    const images = new Set();
    for (const [id, title, description] of steps) {
      assert.ok(title && description, name);
      const bytes = readFileSync(new URL(`../public/tour/${name}-${id}.webp`, import.meta.url));
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      images.add(bytes.toString("base64"));
    }
    assert.equal(images.size, steps.length, name);
  }
});
