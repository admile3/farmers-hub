import test from "node:test";
import assert from "node:assert/strict";
import { recommend, tasks, hasRecord, taskPath } from "../src/lib/vendorSetup.js";

const all = Object.keys(tasks);
test("goals lead, followed by relevant specialties and common tasks", () => {
  assert.deepEqual(recommend(["baking"], ["pricing","market"], all), ["pricing","market","baking","sales"]);
  assert.equal(recommend(["flower-studio"], ["production"], all)[0], "flower-studio");
  assert.equal(recommend(["handmade"], ["production"], all)[0], "lists");
  assert.deepEqual(recommend([], [], all), ["pricing","market","sales","inventory"]);
});
test("recommendations honor subscriptions and never repeat tools", () => {
  assert.deepEqual(recommend(["baking"], ["pricing","orders"], ["orders","inventory"]), ["orders","inventory"]);
  assert.deepEqual(recommend(["baking"], ["production","production"], ["baking"]), ["baking"]);
  assert.deepEqual(recommend([], [], []), []);
});
test("tasks start supported editors directly", () => {
  assert.equal(taskPath({key:"pricing",path:"/pricing"}), "/pricing?action=new");
  assert.equal(taskPath({key:"baking",path:"/baking-planner"}), "/baking-planner?setup=1");
});
test("setup counts records, excluding examples and empty planner documents", () => {
  assert.equal(hasRecord("pricing", [{name:"Sample Product"}]), false);
  assert.equal(hasRecord("herd-tracker", [{id:"revision"}]), false);
  assert.equal(hasRecord("baking", [{recipes:[]}]), false);
  assert.equal(hasRecord("baking", [{recipes:[{name:"Country loaf"}]}]), true);
  assert.equal(hasRecord("market", [{marketName:"SAMPLE - Market Day"}]), false);
  assert.equal(hasRecord("inventory", [{id:"item-123",name:"Honey"}]), true);
});
