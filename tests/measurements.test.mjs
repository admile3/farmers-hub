import test from "node:test";
import assert from "node:assert/strict";
import {quantity,storedAmount,fieldAmount,gramsPer,volumes,counts,weights} from "../src/lib/measurements.mjs";
import {defaultSettings,normalizeRecipe,normalizePantryItem,calculateRecipePlan,calculatePlanIngredientCost,buildProductionSchedule,getInventoryStatus} from "../src/lib/bakingCalculations.mjs";

test("fractional quantities and invalid drafts",()=>{
  for(const s of ["1½","1 1/2","1-1/2","3/2","1.5"]) assert.equal(quantity(s),1.5);
  assert.equal(quantity("¾"),.75);
  for(const s of ["","1/0","-1","1/","10g","5..1"]) assert.equal(quantity(s),null);
});
test("unit families require the corresponding ingredient weight",()=>{
  assert.equal(gramsPer("cup"),null);
  assert.equal(storedAmount("1","g","cup",{each:50}),null);
  assert.equal(storedAmount("1 1/2","g","cup",{cup:120}),180);
  assert.equal(storedAmount("1 1/2","g","cup",{cup:200}),300);
  assert.equal(storedAmount("2","g","dozen",{each:50}),1200);
  assert.equal(fieldAmount(1,"lb","oz"),"16");
  assert.equal(fieldAmount(120,"g","tbsp",{cup:120}),"16");
  assert.equal(storedAmount("200","°F","°C"),392);
  assert.equal(storedAmount("1/2","min","hr"),30);
  for(const unit of [...Object.keys(weights),...Object.keys(volumes),...counts]){
    const factors=Object.fromEntries(["cup",...counts].map(k=>[k,120]));
    const shown=fieldAmount(772.73,"g",unit,factors);
    assert.ok(Math.abs(storedAmount(shown,"g",unit,factors)-772.73)<1e-6);
  }
});
test("mixed measurements survive save and scaling, cost, pantry pulls and scheduling",()=>{
  const flour=storedAmount("1 1/2","g","cup",{cup:120});
  const egg=storedAmount("1","g","each",{each:50});
  const recipe={id:"test",name:"Loaf",ingredientMode:"weight",preBakeUnitWeight:330,
    flourTypes:[{name:"Flour",grams:flour,measure:{unit:"cup",factors:{cup:120}}}],
    otherIngredients:[{name:"Egg",grams:egg}],hydrationWeightG:100,saltPct:2,
    saltWeightG:0,explicitAmounts:{saltWeightG:true},batchMaxDoughG:500,ovenCapacityUnits:1};
  const saved=normalizeRecipe(JSON.parse(JSON.stringify(recipe)));
  assert.equal(saved.flourTypes[0].measure.unit,"cup");
  const plan=calculateRecipePlan(saved,2,{tempF:72,humidityPct:55},defaultSettings);
  assert.equal(plan.doughWeight,660);
  assert.equal(plan.batchesByMixer,2);
  assert.equal(plan.ovenLoads,2);
  assert.ok(buildProductionSchedule([plan],defaultSettings).length);
  const pantry=[normalizePantryItem({name:"Flour",packageSize:1,packageUnit:"kg",packageCost:5,
    trackInventory:true,quantityOnHand:350,onHandUnit:"g"}),
    normalizePantryItem({name:"Egg",packageSize:600,packageUnit:"g",packageCost:6})];
  const cost=calculatePlanIngredientCost(plan,pantry,"Starter");
  assert.equal(cost.rows[0].grams,360);
  assert.equal(getInventoryStatus(cost.rows[0]).status,"short");
  assert.equal(cost.totalCost,2.8);
  assert.equal(cost.costPerUnit,1.4);
});
test("legacy percentage formulas retain their weights when display units change",()=>{
  const recipe={ingredientMode:"percentage",preBakeUnitWeight:800,hydrationPct:60,flourTypes:[{name:"Flour",pct:100}]};
  const plan=r=>calculateRecipePlan(r,2,{tempF:72,humidityPct:55},defaultSettings);
  assert.equal(plan(recipe).baseFlourG,1000);
  assert.equal(plan({...recipe,measures:{preBakeUnitWeight:{unit:"lb"}}}).waterG,600);
});
