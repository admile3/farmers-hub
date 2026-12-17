import test from "node:test";
import assert from "node:assert/strict";
import { createHerdDraft, calculateAnimalCostBasis } from "../src/services/herdService.js";
import { readdirSync, readFileSync } from "node:fs";

const sample = () => ({
  animals: [{id:"a",tagId:"A1",groupId:"g",purchaseCost:100}],
  groups: [{id:"g",name:"Spring"}],
  costs: [{id:"c",name:"Hay",totalCost:50}]
});

test("uncommitted herd edits leave the previous snapshot intact", () => {
  const source = sample();
  const draft = createHerdDraft(source);
  draft.addHerdEvent("a", { type:"Weight Check", weight:200, cost:5 });
  draft.addHerdInputAllocation("c", { targetType:"animal", targetId:"a", amount:10 });
  const reopened = createHerdDraft(draft.data);
  const animal = reopened.data.animals[0];
  assert.equal(animal.events.length, 1);
  assert.equal(animal.currentWeight, "200");
  assert.equal(calculateAnimalCostBasis(animal, reopened.data.costs), 115);
  assert.deepEqual(source, sample());
});

test("group deletion detaches its animals in the same draft", () => {
  const draft = createHerdDraft(sample());
  draft.deleteHerdGroup("g");
  assert.equal(draft.data.groups.length, 0);
  assert.equal(draft.data.animals[0].groupId, "");
});

test("only the migration service can read and remove old browser keys", () => {
  const root = new URL("../src/", import.meta.url);
  for (const name of readdirSync(root, {recursive:true}).filter(n => /\.[jt]sx?$/.test(n))) {
    const code = readFileSync(new URL(name, root), "utf8");
    assert.doesNotMatch(code, /(?:localStorage|sessionStorage)\.setItem|indexedDB\.open|persistentLocalCache/, name);
    if (!name.endsWith("legacyImport.js")) assert.doesNotMatch(code, /localStorage|sessionStorage/, name);
  }
});
