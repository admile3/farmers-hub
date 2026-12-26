import {normalizePantryItem,calculateRecipePlan} from "./bakingCalculations.mjs";
import {weights,quantity} from "./measurements.mjs";

const key=name=>String(name||"").trim().toLowerCase().replace(/\s+/g," ");
export function usageForBake(rows,recipes,pantry,env,settings,edits={}) {
  const totals=new Map(), skipped=new Set();
  function add(name,grams,id) {
    if(!grams) return;
    const matches=pantry.filter(p=>id?p.id===id:key(name) && key(p.name)===key(name));
    if(matches.length!==1 || !matches[0].trackInventory) {
      skipped.add((name||"Unnamed ingredient")+(matches.length>1?" (multiple matches)":""));
      return;
    }
    const item=matches[0];
    const total=totals.get(item.id) || {id:item.id,name:item.name,planned:0,
      available:normalizePantryItem(item).quantityOnHandGrams};
    total.planned+=grams;
    totals.set(item.id,total);
  }
  for(const row of rows) {
    const recipe=recipes.find(r=>r.id===row.recipeId);
    if(!recipe) continue;
    const plan=calculateRecipePlan(recipe,row.actualUnits,env,settings);
    plan.flourBreakdown.forEach(f=>add(f.name,f.grams));
    plan.otherBreakdown.forEach((f,i)=>add(f.name,f.grams,plan.recipe.otherIngredients[i].pantryItemId));
    add("Salt",plan.saltG);
    add("Water",plan.waterG);
    add(settings.starterName?.trim() || "Starter",plan.starterG);
  }
  const lines=Array.from(totals.values(),line=>{
    const raw=Object.hasOwn(edits,line.id)?edits[line.id]:null;
    const grams=raw===null?line.planned:quantity(raw);
    return {...line,grams,invalid:grams===null || !Number.isFinite(grams) || grams<0 || grams>line.available+1e-8};
  });
  return {lines,skipped:[...skipped]};
}

export function applyStock(pantry,lines,restore=false) {
  const next=[...pantry];
  for(const {id,grams} of lines) {
    const index=next.findIndex(item=>item.id===id);
    if(index<0 || !Number.isFinite(grams) || grams<0) throw Error("Check the pantry item and amount before continuing.");
    const item=normalizePantryItem(next[index]);
    const left=item.quantityOnHandGrams+(restore?grams:-grams);
    if(left < -1e-8) throw Error("Not enough "+item.name+" in the pantry.");
    next[index]=normalizePantryItem({...item,quantityOnHand:Math.max(0,left)/weights[item.onHandUnit]});
  }
  return next;
}

export function changeBake(pantry,history,{record,undo,repeat,at}) {
  if(undo) {
    const entry=history.find(h=>h.id===undo);
    if(!entry?.usage?.length || entry.restoredAt) throw Error("This deduction cannot be reversed again.");
    return {pantryItems:applyStock(pantry,entry.usage,true),
      productionCompletions:history.map(h=>h.id===undo?{...h,restoredAt:at}:h)};
  }
  if(history.some(h=>h.id===record.id || (!repeat && h.cycle===record.cycle)))
    throw Error("This bake has already been recorded.");
  return {pantryItems:applyStock(pantry,record.usage),
    productionCompletions:[record,...history].slice(0,75)};
}
