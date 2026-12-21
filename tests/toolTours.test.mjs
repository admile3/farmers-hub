import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tours } from "../src/components/toolTours.js";
import catalog from "../src/catalog.mjs";

test("each module beyond the live baking demo has multiple distinct sample screens", () => {
  const paths = catalog.map(tool => tool.path.slice(1));
  assert.deepEqual([...Object.keys(tours), "baking-planner"].sort(), paths.sort());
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
