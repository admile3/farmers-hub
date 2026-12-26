import test from "node:test";
import assert from "node:assert/strict";
import {usageForBake,changeBake,applyStock} from "../src/lib/bakeStock.mjs";
import {defaultSettings} from "../src/lib/bakingCalculations.mjs";
import {storedAmount} from "../src/lib/measurements.mjs";

const pantry=[{id:"a",name:"Flour",trackInventory:true,quantityOnHand:1,onHandUnit:"kg",
  lowStockThreshold:0.8,packageUnit:"kg",packageSize:1,packageCost:4}];
const recipe={id:"loaf",ingredientMode:"weight",batchMaxDoughG:5000,
  flourTypes:[{name:"Flour",grams:200}],otherIngredients:[]};
const extra={pantryItemId:"a",name:"Bread flour",grams:storedAmount("1/4","g","cup",{cup:120})};
const usage=(recipes,edits={},stock=pantry)=>usageForBake(recipes.map(r=>({recipeId:r.id,actualUnits:r.units??1})),
  recipes,stock,{tempF:72,humidityPct:55},{...defaultSettings,ingredientBufferPct:25},edits);
test("same flour across recipes and sections without planning buffer",()=>{
  for(const recipes of [[{...recipe,otherIngredients:[extra]}],
    [recipe,{...recipe,id:"other",flourTypes:[],otherIngredients:[extra]}]]){
    const {lines}=usage(recipes);
    assert.equal(lines.length,1);
    assert.equal(lines[0].grams,230);
    const [stock]=applyStock(pantry,lines);
    assert.equal(stock.quantityOnHand,0.77);
    assert.ok(stock.quantityOnHandGrams<stock.lowStockThresholdGrams);
  }
});
test("actual quantities, overrides, insufficient stock and uncertain matches",()=>{
  assert.equal(usage([{...recipe,units:3}]).lines[0].grams,600);
  assert.equal(usage([recipe],{a:"225 1/2"}).lines[0].grams,225.5);
  for(const raw of ["1001","-1","1/0",""]) assert.equal(usage([recipe],{a:raw}).lines[0].invalid,true);
  assert.throws(()=>applyStock(pantry,[{id:"a",grams:1001}]));
  assert.equal(usage([recipe],{},[...pantry,{...pantry[0],id:"b"}]).lines.length,0);
  assert.equal(usage([recipe],{},[{...pantry[0],trackInventory:false}]).lines.length,0);
});
test("prevent replay and restore once against latest balance",()=>{
  const record={id:"one",cycle:"day",usage:[{id:"a",grams:230}]};
  const {productionCompletions:history}=changeBake(pantry,[],{record});
  assert.throws(()=>changeBake(pantry,history,{record,repeat:true}));
  assert.throws(()=>changeBake(pantry,history,{record:{...record,id:"two"}}));
  const result=changeBake([{...pantry[0],quantityOnHand:1.77}],history,{undo:"one",at:"today"});
  assert.equal(result.pantryItems[0].quantityOnHand,2);
  assert.throws(()=>changeBake(pantry,result.productionCompletions,{undo:"one"}));
});
