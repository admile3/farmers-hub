import test from "node:test";
import assert from "node:assert/strict";
import {kitchenSources,recipeNotices,suggest,recipeLabel,orderedIngredients,sources,identity,declaration,recipeSources,labelSummary} from "../src/lib/allergens.mjs";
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
  assert.equal(labelSummary(rows,{ingredients}).pending,1);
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

test("recommendations recognize common whole names without substring guesses",()=>{
  for (const name of ["water","Sea salt","Kosher Salt"]) assert.deepEqual(declaration(suggest(name)),[]);
  for (const [name,source] of [["Bread Flour","Wheat"],["whole milk","Milk"],["eggs","Egg"],["almond flour","Almond"],["peanut butter","Peanuts"],["Tahini","Sesame"],["soy milk","Soybeans"]])
    assert.deepEqual(declaration(suggest(name)),[source]);
  for(const name of ["Oat milk","nut-free blend","Starter / Levain","salted caramel","gluten-free bread flour"])
    assert.equal(declaration(suggest(name)),null);
});

test("formula labels use calculated weights, omit unused rows and keep voluntary warnings separate",()=>{
  const recipe={flourTypes:[{name:"Bread flour",grams:0}],otherIngredients:[{name:"Butter"},{name:"Milk"}]};
  const rows=recipeSources(recipe,{waterG:315.46,saltG:8.76,flourBreakdown:[{grams:438}],otherBreakdown:[{grams:20},{grams:0}]},"",[]);
  const result=recipeLabel(rows,{warning:["Tree nuts"]});
  assert.deepEqual(result.lines,["Ingredients: Bread flour, Water, Butter, Salt","Contains: Wheat, Milk","May contain: Tree nuts"]);
  assert.ok(result.ready);
  assert.equal(recipeLabel(rows,{warning:[]}).ready,false);
  assert.equal(recipeLabel(rows,{warning:["Wheat"]}).ready,false);
  assert.equal(recipeLabel(rows,{warning:null}).lines.length,2);
  assert.equal(recipeLabel(rows,{advisory:"Fish"}).lines.at(-1),"May contain: Fish");
});

test("batch labels combine repeated names before sorting and require missing conversions",()=>{
  const recipe={builder:"custom",steps:[{rows:[{name:"Sugar",grams:20},{name:"Milk",grams:40.001}]},{rows:[{name:"sugar",grams:20.002}]}]};
  const rows=()=>recipeSources(recipe,{},"",[]);
  assert.equal(orderedIngredients(rows()),"Sugar, Milk");
  recipe.steps[1].rows[0].measure={unit:"cup",amount:1};
  assert.equal(recipeLabel(rows()).ready,false);
  assert.equal(orderedIngredients(rows()),"");
});

test("supplier data takes priority and conflicting exclusions stay visible",()=>{
  const recipe={flourTypes:[{name:"Bread flour",grams:100}],otherIngredients:[]};
  const item={name:"Bread flour",id:"b"};
  item.allergens={identity:identity(item),none:true};
  assert.equal(recipeSources(recipe,{},"",[item])[0].mismatch,"Wheat");
  item.allergens={identity:identity(item),selected:["Wheat","Soybeans"]};
  assert.deepEqual(recipeSources(recipe,{},"",[item])[0].names,["Wheat","Soybeans"]);
});

test("library distinguishes gluten, major allergens, uncertain sources and cross-contact",()=>{
  const flags=(name,names=[],review)=>recipeNotices([{name,label:name,names}],review);
  assert.equal(flags("Bread flour",["Wheat"]).gluten,true);
  for(const grain of ["Rye flour","Barley malt","Spelt","Triticale"]) {
    assert.equal(flags(grain).gluten,true);
    assert.deepEqual(flags(grain).allergens,[]);
  }
  assert.equal(flags("Buckwheat flour").gluten,false);
  assert.equal(flags("Gluten-free wheat starch",["Wheat"]).checkGluten,true);
  assert.equal(flags("Gluten-free wheat starch",["Wheat"]).gluten,false);
  assert.equal(flags("Starter",null).pending,true);
  const milk=flags("Milk",["Milk"],{warning:["Wheat"]});
  assert.deepEqual(milk.allergens,["Milk"]);
  assert.deepEqual(milk.contact,["Wheat"]);
  assert.equal(milk.gluten,false);
});

test("Spice Kitchen sorts combined weight parts and carries pantry declarations",()=>{
  const items=[{id:"s",name:"House mix",supplier:"Market"},{id:"p",name:"Paprika"}];
  items[0].allergens={identity:identity(items[0]),selected:["Sesame","Wheat"]};
  const recipe={ingredients:[{ingredientId:"s",parts:"1.5"},{ingredientId:"p",parts:2},{ingredientId:"s",parts:1}]};
  const rows=kitchenSources(recipe,items);
  assert.deepEqual(recipeLabel(rows).lines,["Ingredients: House mix, Paprika","Contains: Sesame, Wheat"]);
  assert.equal(recipeNotices(rows).gluten,true);
  items[0].supplier="Other";
  assert.equal(recipeLabel(kitchenSources(recipe,items)).ready,false);
});

test("Preserved Foods resolves both pantries, converts weights and excludes packaging",()=>{
  const items=[{optionId:"preserved:1",name:"Cucumber"},{optionId:"spice:1",name:"Sesame seeds"},
    {optionId:"preserved:2",name:"Lid",category:"Lid"},{optionId:"preserved:3",name:"Salt"}];
  const recipe={ingredients:[{ingredientId:"preserved:1",unit:"lb",amount:1},
    {ingredientId:"spice:1",unit:"oz",amount:1},{ingredientId:"preserved:2",unit:"each",amount:3},
    {ingredientId:"preserved:3",unit:"g",amount:30}]};
  const rows=kitchenSources(recipe,items,true);
  assert.deepEqual(recipeLabel(rows).lines,["Ingredients: Cucumber, Salt, Sesame seeds","Contains: Sesame"]);
  assert.equal(recipeLabel(kitchenSources(recipe,items.filter(i=>i.optionId!=="spice:1"),true)).ready,false);
});

test("count-based food needs its own measured weight and saves separately from recipe quantities",()=>{
  const items=[{optionId:"preserved:1",name:"Cucumber"}];
  const line={ingredientId:"preserved:1",unit:"each",amount:2};
  const recipe={ingredients:[line]};
  const rows=()=>kitchenSources(JSON.parse(JSON.stringify(recipe)),items,true);
  assert.equal(recipeLabel(rows()).ready,false);
  recipe.labelReview={items:[{key:rows()[0].key,gramsPerUnit:"75.25"}],warning:["Tree nuts"]};
  assert.equal(rows()[0].grams,150.5);
  assert.equal(recipeLabel(rows(),recipe.labelReview).ready,true);
  assert.equal(line.amount,2);
  line.unit="jar";
  assert.equal(recipeLabel(rows()).ready,false);
});
