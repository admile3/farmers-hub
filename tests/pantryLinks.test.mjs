import test from "node:test";
import assert from "node:assert/strict";
import {linkedRecipes,reconnectBaking} from "../src/lib/pantryLinks.mjs";
import {recipeSources,kitchenSources,recipeLabel,editPantryField,identity} from "../src/lib/allergens.mjs";

test("Spice Kitchen follows a renamed ID even if another item uses the old name",()=>{
  const original={ingredients:[{ingredientName:"Onion Powder",ingredientId:"a",parts:2}]};
  const pantry=[{id:"b",name:"Onion Powder"},{id:"a",name:"Onion Powder Minced"}];
  const [recipe]=linkedRecipes([original],pantry);
  assert.equal(recipe.ingredients[0].ingredientName,"Onion Powder Minced");
  assert.equal(original.ingredients[0].ingredientName,"Onion Powder");
  const rows=kitchenSources(original,pantry);
  assert.equal(rows[0].missingLink,false);
  assert.equal(recipeLabel(rows).ready,true);
  assert.equal(recipeLabel(rows).lines[0],"Ingredients: Onion Powder Minced");
  const missing=kitchenSources(original,pantry.slice(0,1));
  assert.equal(missing[0].missingLink,true);
  assert.equal(recipeLabel(missing).ready,false);
});

test("Preserved Foods tracks the right pantry, count conversion and declaration after rename",()=>{
  const item={name:"Blend",supplier:"Farm",optionId:"spice:1"};
  item.allergens={identity:identity(item),selected:["Sesame"]};
  const recipe={ingredients:[{ingredientId:item.optionId,ingredientName:item.name,unit:"each",amount:3}]};
  const [row]=kitchenSources(recipe,[item],true);
  recipe.labelReview={items:[{key:row.key,gramsPerUnit:12}]};
  const next=editPantryField(item,"name","House blend");
  const [updated]=kitchenSources(recipe,[{optionId:"preserved:1",name:"Salt"},next],true);
  assert.equal(updated.label,"House blend");
  assert.deepEqual(updated.names,["Sesame"]);
  assert.equal(updated.grams,36);
  assert.equal(kitchenSources(recipe,[{...next,supplier:"New"}],true)[0].names,null);
});

test("reconnect targets the missing baking row and keeps percentages and weights",()=>{
  const recipe={flourTypes:[],otherIngredients:[{grams:0,name:"unused"},{grams:15,pct:2,pantryItemId:"old",name:"Salt"}]};
  const [row]=recipeSources(recipe,{},"",[]);
  const replacement={id:"new",name:"Sesame"};
  const updated=reconnectBaking(recipe,row.location,replacement);
  assert.deepEqual(updated.otherIngredients[1],{grams:15,pct:2,pantryItemId:"new",name:"Sesame",measure:null});
  assert.deepEqual(recipeSources(updated,{},"",[replacement])[0].names,["Sesame"]);
});

test("Custom updates linked rows only and keeps unconverted amounts on reconnect",()=>{
  const item={name:"Fine salt",id:"s"};
  const recipe={builder:"custom",steps:[{rows:[{name:"Salt",pantryItemId:"s",grams:5},{name:"Salt",grams:10}]},
    {rows:[{name:"Deleted",pantryItemId:"gone",grams:0,measure:{amount:1.5,unit:"cup",factors:{each:30}}}]}]};
  const [updated]=linkedRecipes([recipe],[item]);
  assert.deepEqual(updated.steps[0].rows.map(r=>r.name),["Fine salt","Salt"]);
  const missing=recipeSources(updated,{},"",[item]).find(r=>r.missingLink);
  const fixed=reconnectBaking(updated,missing.location,item);
  assert.deepEqual(fixed.steps[1].rows[0].measure,{amount:1.5,unit:"cup",factors:{}});
});
