import test from "node:test";
import assert from "node:assert/strict";
import {sources,identity,declaration,recipeSources,labelSummary} from "../src/lib/allergens.mjs";
import {normalizePantryItem,normalizeRecipe} from "../src/lib/bakingCalculations.mjs";

const flour={name:"Flour",source:"Mill",id:"f"};
const wheat={selected:["Wheat"],identity:identity(flour)};
const pantry=[normalizePantryItem({...flour,allergens:wheat})];
const bread={flourTypes:[{name:"Flour"}],otherIngredients:[]};
const plan={waterG:100,saltG:2,starterG:30};
const ingredients="Flour, water, starter, salt";

test("unreviewed is distinct from explicitly reviewed with no major sources",()=>{
  assert.equal(declaration(),null);
  assert.equal(declaration({selected:[]}),null);
  assert.deepEqual(declaration({none:true}),[]);
  assert.equal(labelSummary([],{ingredients}).ready,false);
  assert.equal(labelSummary([{names:null}],{ingredients}).ready,false);
  assert.deepEqual(labelSummary([{names:[]}],{ingredients}).lines,["Ingredients: "+ingredients]);
});

test("all nine sources require specific types for nuts, fish and crustaceans",()=>{
  assert.equal(sources.length,9);
  for(const name of ["Tree nuts","Fish","Crustacean shellfish"]) {
    assert.equal(declaration({selected:[name]}),null);
    assert.equal(declaration({selected:[name],details:{[name]:name}}),null);
  }
  const details={"Tree nuts":"almond, Walnut",Fish:"salmon","Crustacean shellfish":"shrimp",Milk:"goat",Egg:"duck"};
  assert.deepEqual(declaration({selected:sources,details}),
    ["Goat milk","Duck egg","Wheat","Soybeans","Peanuts","Sesame","Almond","Walnut","Salmon","Shrimp"]);
});

test("Basic and Advanced formulas include active starter, salt and water and honor supplier changes",()=>{
  const rows=recipeSources(bread,plan,"Rye starter",pantry);
  assert.deepEqual(rows.map(r=>r.name),["Flour","Water","Rye starter","Salt"]);
  assert.deepEqual(rows[0].names,["Wheat"]);
  assert.equal(labelSummary(rows,{ingredients}).pending,3);
  assert.equal(recipeSources(bread,{},"",[{...pantry[0],source:"Other"}])[0].names,null);
  assert.equal(recipeSources(bread,{},"",[...pantry,flour])[0].names,null);
});

test("Custom preserves skipped conversions, rejects broken links and invalidates changed ingredients",()=>{
  const raw={builder:"custom",yieldCount:1,steps:[{title:"Mix",rows:[
    {id:"a",name:"Flour",pantryItemId:"f",grams:100},
    {id:"b",name:"Tahini",measure:{amount:1,unit:"cup"},grams:0}]}]};
  const rows=()=>recipeSources(normalizeRecipe(JSON.parse(JSON.stringify(raw))),{},"",pantry);
  assert.equal(rows().length,2);
  raw.labelReview={items:[{key:rows()[1].key,review:{selected:["Sesame"]}}]};
  assert.deepEqual(rows()[1].names,["Sesame"]);
  raw.steps[0].rows[1].name="Chocolate";
  raw.steps[0].rows[0].pantryItemId="deleted";
  assert.equal(labelSummary(rows()).pending,2);
});

test("the ingredient list is required and voluntary warnings stay separate",()=>{
  const rows=[{names:["Wheat"]},{names:["Wheat","Milk"]}];
  assert.equal(labelSummary(rows).ready,false);
  assert.equal(labelSummary(rows,{ingredients,advisory:"wheat"}).ready,false);
  assert.equal(labelSummary([{names:["Peanuts"]}],{ingredients,advisory:"peanut"}).ready,false);
  const result=labelSummary(rows,{ingredients,advisory:"Sesame"});
  assert.equal(result.ready,true);
  assert.deepEqual(result.lines,["Ingredients: "+ingredients,"Contains: Wheat, Milk","May contain: Sesame"]);
});
