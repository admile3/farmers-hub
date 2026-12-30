import test from "node:test";
import assert from "node:assert/strict";
import {newCustom,newStep,cloneStep,moveStep,templateOf} from "../src/lib/customRecipe.mjs";
import {normalizeRecipe,normalizePantryItem,calculateRecipePlan,calculatePlanIngredientCost,defaultSettings as settings} from "../src/lib/bakingCalculations.mjs";
import {planBakeDay} from "../src/lib/bakeDay.mjs";
import {usageForBake} from "../src/lib/bakeStock.mjs";

const env={humidityPct:70,tempF:80};
const pantry=[normalizePantryItem({id:"f",name:"Flour",trackInventory:true,onHandUnit:"kg",quantityOnHand:1,packageSize:1,packageUnit:"kg",packageCost:4})];
const group=newStep("Ingredients");
Object.assign(group.rows[0],{name:"Flour",pantryItemId:"f",grams:180,measure:{unit:"cup",factors:{cup:120}}});
const bake={...newStep("Baking"),minutes:20};
const recipe={...newCustom(),name:"Cookies",yieldCount:12,steps:[group,bake,{...newStep("Resting"),minutes:5},cloneStep(bake)]};
const plan=calculateRecipePlan(normalizeRecipe(recipe),24,env,settings);
test("batch scales once and respects pantry pricing and inventory",()=>{
  assert.equal(plan.doughWeight,360);
  assert.equal(calculatePlanIngredientCost(plan,pantry,"Starter").totalCost,1.44);
  assert.match(plan.tasks[0].note,/3 cup/);
  const extra=cloneStep(group);
  extra.rows[0].grams=20;
  extra.rows[0].measure=null;
  const stock=usageForBake([{recipeId:recipe.id,actualUnits:24}],[{...recipe,steps:[...recipe.steps,extra]}],pantry,env,settings);
  assert.equal(stock.lines[0].grams,400);
  assert.deepEqual(stock.skipped,[]);
});
test("ordered production schedule preserves repeats and rests without bread steps",()=>{
  const {tasks}=planBakeDay([plan],settings);
  const steps=tasks.filter(t=>!["Load oven","Take out of oven","Pack and label"].includes(t.name));
  assert.deepEqual(steps.map(t=>t.name),["Ingredients","Baking 1/2","Baking 2/2","Resting","Baking 1/2","Baking 2/2"]);
  assert.equal(plan.totalProcessMin,85);
  assert.equal(plan.ovenLoads,4);
});
test("templates and copied groups are independent",()=>{
  const t=templateOf(recipe,"Base");
  const copy=newCustom(t);
  assert.notEqual(copy.steps[0].rows[0].id,group.rows[0].id);
  copy.steps[0].rows[0].measure.factors.cup=135;
  assert.equal(t.steps[0].rows[0].measure.factors.cup,120);
  assert.equal(moveStep(copy.steps,0,3)[3].kind,"Ingredients");
  assert.equal(moveStep(copy.steps,0,-1),copy.steps);
});
test("empty custom recipe has no implicit dough",()=>{
  const empty=calculateRecipePlan(newCustom(),1,env,settings);
  assert.equal(empty.doughWeight,0);
  assert.deepEqual(empty.tasks,[]);
});
test("manual ingredients do not charge an unrelated partial match",()=>{
  const row=cloneStep(group);
  Object.assign(row.rows[0],{name:"Rice flour",pantryItemId:""});
  const rice=calculateRecipePlan({...recipe,steps:[row]},12,env,settings);
  assert.equal(calculatePlanIngredientCost(rice,pantry,"Starter").matchedRows,0);
});
test("unweighted measures scale without charging or consuming stock",()=>{
  const extra=cloneStep(group);
  extra.rows[0].measure={unit:"tbsp",amount:1.5};
  const mixed={...recipe,steps:[group,extra]};
  const result=calculateRecipePlan(mixed,24,env,settings);
  assert.equal(result.doughWeight,360);
  assert.match(result.tasks[1].note,/3 tbsp/);
  assert.equal(calculatePlanIngredientCost(result,pantry,"Starter").totalCost,1.44);
  assert.equal(usageForBake([{recipeId:mixed.id,actualUnits:24}],[mixed],pantry,env,settings).lines[0].grams,360);
});
