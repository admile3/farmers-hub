import test from "node:test";
import assert from "node:assert/strict";
import {newCustom, newStep, templateOf, spongeTemplate} from "../src/lib/customRecipe.mjs";
import {calculateRecipePlan, defaultSettings, normalizeRecipe, convertIngredientMode, normalizePantryItem, calculatePlanIngredientCost} from "../src/lib/bakingCalculations.mjs";
import {usageForBake} from "../src/lib/bakeStock.mjs";
import {planBakeDay} from "../src/lib/bakeDay.mjs";

const settings={...defaultSettings,bakeDay:{rest:false,mode:"ready",readyAt:"07:00"}};
const env={humidityPct:55,tempF:72};
const plan=(r,q=1)=>calculateRecipePlan(r,q,env,settings);
const fixture=()=>({id:"loaf",name:"Bread",mixingMethod:"sponge",ingredientMode:"weight",
  flourTypes:[{name:"Flour",grams:500,spongeG:300}],hydrationWeightG:350,spongeWaterG:200,
  saltWeightG:10,otherIngredients:[{name:"Yeast",grams:4,spongeG:3}],ovenCapacityUnits:4,
  process:{autolyseMin:60,spongeMixMin:5,spongeFermentMin:180,mixMin:10,bulkMin:60,finalProofMin:30}});
const pantry=[normalizePantryItem({id:"f",name:"Flour",packageSize:1,packageUnit:"kg",packageCost:4,
  trackInventory:true,onHandUnit:"kg",quantityOnHand:10})];

test("custom recipe scales separate additions, costs and consumes the flour once",()=>{
  const r=newCustom(spongeTemplate());
  r.yieldCount=2;
  const [flour,water,yeast]=r.steps[0].rows;
  Object.assign(flour,{grams:300,pantryItemId:"f"});
  water.grams=200;
  yeast.grams=3;
  Object.assign(r.steps[3].rows[0],{name:"Flour",grams:200,pantryItemId:"f"});
  r.steps.push({...newStep("Baking"),minutes:35});
  const copy=newCustom(templateOf(normalizeRecipe(r),"My bread"));
  assert.notEqual(copy.steps[0].rows[0].id,flour.id);
  const p=plan(JSON.parse(JSON.stringify(copy)),4);
  assert.equal(p.doughWeight,1406);
  assert.equal(calculatePlanIngredientCost(p,pantry,"Starter").totalCost,4);
  assert.equal(usageForBake([{recipeId:copy.id,actualUnits:4}],[copy],pantry,env,settings).lines[0].grams,1000);
  assert.match(p.tasks[0].note,/Flour 600 g/);
  assert.match(p.tasks[3].note,/Flour 400 g/);
  const tasks=planBakeDay([p],settings).tasks;
  assert.equal(tasks.find(t=>t.name==="Mix final dough").start-tasks.find(t=>t.name==="Mix sponge by hand").end,180);
});
test("custom step measures can scale without invented gram conversions",()=>{
  const r=spongeTemplate();
  r.steps[0].rows[1].measure={unit:"cup",amount:1.5};
  assert.match(plan(r,2).tasks[0].note,/Water 3 cup/);
});
test("sponge and final additions reconcile without changing dough, stock or cost",()=>{
  const r=fixture(), p=plan(r,2), straight=plan({...r,mixingMethod:"straight"},2);
  assert.equal(p.doughWeight,1728);
  assert.equal(p.preferment.weight,1006);
  assert.equal(p.doughWeight,straight.doughWeight);
  assert.deepEqual(p.preferment.rows.map(row=>row.remaining),[400,300,2,20]);
  assert.deepEqual(calculatePlanIngredientCost(p,pantry,"Starter"),calculatePlanIngredientCost(straight,pantry,"Starter"));
  assert.equal(usageForBake([{recipeId:r.id,actualUnits:2}],[r],pantry,env,settings).lines[0].grams,1000);
  assert.equal(straight.preferment,undefined);
});
test("overnight fermentation replaces method rest and splits across final mixer loads",()=>{
  const r=fixture();r.process.spongeFermentMin=600;r.batchMaxDoughG=900;
  const p=plan(r,2),tasks=planBakeDay([p],settings).tasks;
  const [mix,wait,first,second,bulk]=tasks;
  assert.ok(mix.start<0);
  assert.equal(wait.dur,600);
  assert.equal(first.start,mix.end+600);
  assert.equal(second.start,first.end);
  assert.equal(bulk.start,second.end);
  assert.match(first.note,/503 g sponge, Flour 200 g, Water 150 g, Yeast 1 g, Salt 10 g/);
  assert.equal(tasks.some(t=>t.name.includes("Autolyse")),false);
});
test("percentage conversion, starter and held-back water preserve the split",()=>{
  const r={...fixture(),useBassinage:true,initialHydrationWeightG:310,bassinageWeightG:40,starterWeightG:50,spongeStarterG:25};
  const p=plan(convertIngredientMode(r,"percentage",plan(r)));
  assert.equal(p.preferment.weight,528);
  assert.equal(p.preferment.rows.find(x=>x.name.startsWith("Bassinage")).sponge,0);
  assert.ok(Math.abs(p.preferment.rows[1].remaining-110)<1e-6);
});
test("limits stale allocations and surfaces a schedule warning",()=>{
  const p=plan({...fixture(),spongeWaterG:500});
  assert.equal(p.preferment.rows[1].remaining,0);
  assert.ok(planBakeDay([p],settings).warnings.some(w=>w.includes("Water")));
});

import {customMethod,customPreferment} from "../src/lib/customRecipe.mjs";
import {methods,preferments} from "../src/lib/preferments.mjs";
test("legacy drafts normalize the former method without activating an old rest",()=>{
  const r=normalizeRecipe(fixture());
  assert.equal(r.prefermentType,"sponge");
  assert.equal(r.mixingMethod,"straight");
  const old=spongeTemplate();
  delete old.prefermentType;
  old.steps.forEach(s=>delete s.prefermentRole);
  const restored=normalizeRecipe(old);
  assert.equal(restored.prefermentType,"sponge");
  assert.equal(restored.steps.length,5);
});
test("poolish plus autolyse schedules each ingredient in its own stage",()=>{
  const r={...fixture(),mixingMethod:"autolyse",prefermentType:"poolish",spongeWaterG:300};
  const p=plan(r);
  assert.deepEqual(p.preferment.warnings,[]);
  const steps=planBakeDay([p],settings).tasks;
  assert.deepEqual(steps.slice(0,5).map(t=>t.name),["Mix poolish by hand","Ferment poolish","Prepare autolyse","Autolyse rest","Mix final dough"]);
  assert.equal(steps[2].note,"Flour 200 g, Water 50 g");
  assert.equal(steps[4].note,"Rested dough, 603 g poolish, Yeast 1 g, Salt 10 g");
  assert.equal(steps[3].dur,60);
  assert.equal(steps[4].start,steps[3].end);
  assert.ok(plan({...r,spongeWaterG:200}).preferment.warnings.some(t=>t.includes("equal weights")));
});
test("fermentolyse adds the preferment early, saltolyse holds it back",()=>{
  const r={...fixture(),prefermentType:"biga"};
  const early=plan({...r,mixingMethod:"fermentolyse"}).preferment;
  assert.match(early.restNote,/503 g biga/);
  assert.doesNotMatch(early.finalNote,/biga/);
  const salted=plan({...r,mixingMethod:"saltolyse"}).preferment;
  assert.match(salted.restNote,/Salt 10 g/);
  assert.doesNotMatch(salted.finalNote,/Salt/);
  assert.match(salted.finalNote,/503 g biga/);
});
test("all combinations stay independent in both builders and survive templates",()=>{
  for(const type of Object.keys(preferments)) for(const method of Object.keys(methods)) {
    const r={...fixture(),mixingMethod:method,prefermentType:type};
    const p=plan(r);
    assert.equal(!!p.preferment,type!=="none");
    assert.equal(p.doughWeight,864);
    for(const first of [true,false]) {
      const c=newCustom();
      const choose=()=>Object.assign(c,customPreferment(c,type));
      const mix=()=>Object.assign(c,customMethod(c,method));
      if(first){choose();mix()}else{mix();choose()}
      const copy=newCustom(templateOf(normalizeRecipe(c),"Test"));
      assert.equal(copy.prefermentType,type);
      assert.equal(copy.mixingMethod,method);
      assert.equal(copy.steps.filter(x=>x.prefermentRole).length,type==="none"?0:3);
      assert.equal(copy.steps.filter(x=>x.methodRole).length,method==="straight"?0:2);
      if(type!=="none" && method!=="straight") {
        const steps=plan(copy).tasks;
        assert.equal(steps[2].name,"Ferment "+preferments[type].toLowerCase());
        assert.equal(steps[5].name,methods[method]+" rest");
        assert.equal(steps[6].name,"Mix final dough");
      }
    }
  }
});
test("changing and disabling preferments preserves measured rows and hand-written steps",()=>{
  const r=newCustom();r.steps.push({...newStep("Baking"),minutes:43});
  Object.assign(r,customPreferment(r,"poolish"));
  r.steps[0].rows[0].grams=200;
  r.steps[2].minutes=640;
  Object.assign(r,customPreferment(r,"levain"));
  assert.equal(r.steps[2].minutes,640);
  assert.equal(r.steps[0].rows[0].grams,200);
  Object.assign(r,customPreferment(r,"none"));
  assert.equal(plan(r).doughWeight,200);
  Object.assign(r,customPreferment(r,"poolish"));
  assert.equal(plan(r).doughWeight,200);
  assert.equal(r.steps.length,4);
  assert.equal(r.steps.at(-1).minutes,43);
});
