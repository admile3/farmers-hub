import test from "node:test";
import assert from "node:assert/strict";
import {recipeNotices,stageReview,activeReviews,reviewStillCurrent,recipeSources,kitchenSources,identity} from "../src/lib/allergens.mjs";

const item={id:"s",name:"Onion Powder Minced",supplier:"Farm"};
const none={none:true,selected:[]};
const recipe={ingredients:[{ingredientId:"s",parts:1},{ingredientId:"s",parts:2}]};

test("one explicit decision covers repeats, other recipes and shared spice links",()=>{
  const edits=stageReview([],item,none);
  const draft=kitchenSources({...recipe,pantryReviews:edits},[item]);
  assert.ok(draft.every(r=>r.inherited?.none));
  assert.equal(item.allergens,undefined);
  const saved={...item,allergens:edits[0].allergens};
  assert.ok(kitchenSources(recipe,[saved])[0].inherited.none);
  const preserved={ingredients:[{ingredientId:"spice:s",amount:1,unit:"oz"}]};
  assert.ok(kitchenSources(preserved,[{...saved,optionId:"spice:s"}],true)[0].inherited.none);
  assert.equal(kitchenSources(recipe,[{...saved,supplier:"Other"}])[0].inherited,null);
});

test("staged decisions only affect the selected pantry ID and are dropped for removed ingredients",()=>{
  const items=[{...item,id:"spice:s"},{...item,id:"preserved:s"}];
  const form={ingredients:items.map(i=>({ingredientId:i.id,amount:1,unit:"g"})),pantryReviews:stageReview([],items[0],none)};
  const rows=kitchenSources(form,items.map(i=>({...i,optionId:i.id})),true);
  assert.ok(rows[0].inherited.none);
  assert.equal(rows[1].inherited,null);
  assert.equal(activeReviews(form).length,1);
  form.ingredients.shift();
  assert.deepEqual(activeReviews(form),[]);
});

test("multiple changes retain original snapshot and reject stale reviews or suppliers",()=>{
  const original={...item,allergens:{identity:identity(item),selected:["Milk"]}};
  const first=stageReview([],original,none);
  const edits=stageReview(first,{...original,allergens:first[0].allergens},{selected:["Egg"]});
  assert.equal(edits.length,1);
  assert.equal(reviewStillCurrent(original,edits[0]),true);
  for(const changed of [null,item,{...original,supplier:"Other"},{...original,allergens:first[0].allergens}])
    assert.equal(reviewStillCurrent(changed,edits[0]),false);
});

test("Baking Planner uses the pantry review in standard and custom recipes",()=>{
  const saved={...item,allergens:{...none,identity:identity(item)}};
  const row={pantryItemId:item.id,name:item.name,grams:3};
  for(const recipe of [{flourTypes:[],otherIngredients:[row]},{builder:"custom",steps:[{rows:[row]}]}])
    assert.ok(recipeSources(recipe,{},"",[saved])[0].inherited.none);
});

test("saving pantry-only reviews does not require recipe-specific warnings",()=>{
  const rows=kitchenSources({...recipe,pantryReviews:stageReview([],item,none)},[item]);
  assert.deepEqual(recipeNotices(rows,null).contact,[]);
});
