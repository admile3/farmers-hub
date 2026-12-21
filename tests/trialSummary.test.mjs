import test from "node:test";
import assert from "node:assert/strict";
import { trialActivity } from "../server/trialActivity.js";
import { summarize } from "../src/lib/trialSummary.mjs";
import { limits } from "../server/plans.js";

function fixture(data) {
  return {collection: name => ({select: () => ({get: async () => {
    if (data[name] instanceof Error) throw data[name];
    return {docs:(data[name] || []).map((record,i) => ({
      id:record.id || String(i), data:()=>record
    }))};
  }})})};
}

test("zero and sample-only accounts get no invented recommendation", async () => {
  const examples = {
    products:[{name:"Sample Product"},{isSample:true}],
    bakingPlanner:[{recipes:[{id:"sample-bread",name:"Bread"},{id:"ciabatta",name:"Ciabatta"}]}],
    permitGrantItems:[{id:"sample-insurance-1"}],
    marketPrepPlans:[{products:[{id:"sample-eggs-1"}]}],
    spiceRecipes:[{name:"SAMPLE - Market House Seasoning"}],
    herd:[{id:"revision"},{kind:"groups"}],
    calendarEvents:[{sourceModuleKey:"orders"}],
    sales:[{source:"order"}]
  };
  for (const data of [{},examples]) assert.equal(summarize(await trialActivity(fixture(data))),null);
});

test("return counts only, count nested recipes and deduplicate modules", async () => {
  const rows = await trialActivity(fixture({
    customers:[{name:"PRIVATE",email:"private@example.com"}],
    bakingPlanner:[{recipes:[{name:"Loaf"},{name:"Bread"},{name:"sample - rolls"}]}],
    herd:[{kind:"animals",record:{id:"cow"}}],
    spiceRecipes:[{name:"Rub"}],spiceIngredients:[{name:"Salt"}]
  }));
  assert.equal(JSON.stringify(rows).includes("PRIVATE"),false);
  assert.equal(rows.find(x=>x.key==="baking").count,2);
  assert.equal(rows.length,5);
  const summary = summarize(rows);
  assert.equal(summary.keys.length,4);
  assert.equal(summary.plan,"growth");
});

test("pick the least expensive tier and leave spare slots free", async () => {
  const sources = ["products","sales","orders","marketPrepPlans","customers","inventoryItems"];
  const fixtureData = {};
  for (const [i,source] of sources.entries()) {
    fixtureData[source] = Array.from({length:7},()=>({}));
    const summary = summarize(await trialActivity(fixture(fixtureData)));
    const n = i+1;
    assert.equal(summary.plan,n<=limits.basic?"basic":n<=limits.growth?"growth":"pro");
    assert.equal(summary.spare,[1,3].includes(n)?1:0);
    assert.equal(summary.keys.length,n);
  }
});

test("partial data does not produce a misleading recommendation", async () => {
  await assert.rejects(trialActivity(fixture({products:[{}],sales:new Error("offline")})));
  assert.throws(()=>summarize([{key:"unknown",count:1}]));
});
