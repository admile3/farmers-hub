import test from "node:test";
import assert from "node:assert/strict";
import catalog from "../src/catalog.mjs";
import { crafts, selling, directory } from "../src/components/audiences.mjs";

test("the public directory includes each tool once, including new catalog entries", () => {
  const tools = [...catalog, {key:"future"}];
  const groups = directory(tools);
  assert.equal(groups.length,4);
  assert.equal(groups[0][1].length,7);
  assert.deepEqual(groups.flatMap(([,keys])=>keys).sort(),tools.map(t=>t.key).sort());
});

test("every introduction has a unique destination and valid preview keys", () => {
  const rows = [...crafts,...selling];
  assert.equal(new Set(rows.map(([id])=>id)).size,12);
  for (const [id,,, ...keys] of rows) {
    assert.ok(keys.length && keys.every(key=>catalog.some(t=>t.key===key)),id);
  }
});
