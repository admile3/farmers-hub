import {fieldAmount} from "./measurements.mjs";

export const blocks={
  Ingredients:"list",Preparation:"baker",Mixing:"mixer",Fermentation:"passive",
  Resting:"passive",Shaping:"baker",Proofing:"passive",Baking:"oven",
  Cooling:"passive",Decorating:"baker",Packaging:"baker",Timer:"passive",
  Notes:"note","Custom step":"baker"
};
const id=()=>crypto.randomUUID();
export const ingredient=()=>({id:id(),name:"",pantryItemId:"",grams:0});
export function newStep(kind) {
  const resource=blocks[kind];
  return {id:id(),kind,title:kind,resource,minutes:0,instructions:"",
    ...(resource==="list"?{rows:[ingredient()]}:{}),
    ...(resource==="oven"?{temp:350}:{})};
}
export function cloneStep(step) {
  return {...structuredClone(step),id:id(),...(step.rows?{rows:step.rows.map(r=>({...r,id:id()}))}:{})};
}
export function newCustom(template) {
  const base=template?structuredClone(template):{
    name:"New custom recipe",unitsLabel:"pieces",category:"Custom",yieldCount:1,
    steps:[],bakeLossPct:0,vesselType:"",ovenCapacityUnits:0
  };
  return {...base,id:id(),builder:"custom",listInProductDirectory:false,
    steps:base.steps.map(cloneStep)};
}
export function templateOf(recipe,name) {
  const {steps,unitsLabel,category,yieldCount,bakeLossPct,vesselType,ovenCapacityUnits}=recipe;
  return structuredClone({id:id(),name,steps,unitsLabel,category,yieldCount,bakeLossPct,vesselType,ovenCapacityUnits});
}
export function moveStep(steps,from,to) {
  if(from<0 || from>=steps.length || to<0 || to>=steps.length) return steps;
  const next=steps.slice();
  next.splice(to,0,...next.splice(from,1));
  return next;
}

// Keep entered amounts per batch. The existing fixed-weight engine expects one finished unit.
export function customInputs(recipe) {
  const count=Math.max(1,Number(recipe.yieldCount)||1);
  const otherIngredients=recipe.steps.flatMap(s=>s.rows||[]).map(row=>({
    name:row.name.trim(),pantryItemId:row.pantryItemId,grams:row.measure?.amount!=null?0:row.grams/count,pct:0
  }));
  const preBakeUnitWeight=otherIngredients.reduce((sum,row)=>sum+row.grams,0);
  return {...recipe,ingredientMode:"weight",flourTypes:[],otherIngredients,preBakeUnitWeight,
    finishedUnitWeight:preBakeUnitWeight*(1-recipe.bakeLossPct/100),
    productDirectory:{...recipe.productDirectory,unitsPerBatch:count,
      productName:recipe.name,sellingUnit:recipe.unitsLabel}};
}
export function customPlan(plan) {
  const {recipe,quantity}=plan;
  const steps=recipe.steps;
  const bakes=steps.filter(s=>s.resource==="oven");
  const capacity=recipe.ovenCapacityUnits || recipe.yieldCount;
  const loads=Math.ceil(quantity/capacity);
  const batches=steps.some(s=>s.resource==="mixer")?Math.max(1,plan.batchesByMixer):0;
  const duration=kind=>steps.reduce((n,s)=>n+(s.kind===kind?s.minutes:0),0);
  // At the first shaping step, only what has gone into the dough so far gets divided.
  const shaping=steps.findIndex(s=>s.kind==="Shaping");
  const before=steps.slice(0,Math.max(0,shaping)).flatMap(s=>s.rows||[]);
  const each=before.some(r=>r.measure?.amount!=null)?0:before.reduce((n,r)=>n+(Number(r.grams)||0),0)/Math.max(1,Number(recipe.yieldCount)||1);
  const tasks=steps.flatMap((step,index)=>{
    const oven=step.resource==="oven";
    const repeats=oven?loads:step.resource==="mixer"?batches:1;
    const notes=[step.instructions];
    if(oven) notes.unshift(step.temp+"°F");
    for(const row of step.rows||[]) {
      const m=row.measure||{};
      notes.push([row.name,m.amount!=null?Number((m.amount*quantity/recipe.yieldCount).toPrecision(10)):fieldAmount(row.grams*quantity/recipe.yieldCount,"g",m.unit||"g",m.factors),
        m.unit==="custom"?m.custom:m.unit||"g"].join(" "));
    }
    const grouped=repeats>100;
    return Array.from({length:grouped?1:repeats},(_,i)=>({
      name:(step.title||step.kind)+(grouped?" × "+repeats:repeats>1?" "+(i+1)+"/"+repeats:""),
      duration:step.minutes*(grouped?repeats:1),resource:["note","list"].includes(step.resource)?"passive":step.resource,
      ...(oven?{temp:step.temp}:{}),
      ...(index===shaping?{divide:{each}}:{}),
      note:notes.filter(Boolean).join(" · ")
    }));
  });
  return {...plan,tasks,batchesByMixer:batches,ovenLoads:bakes.length*loads,recipeOvenCapacity:capacity,
    bakeMin:duration("Baking"),bakeTempF:bakes[0]?.temp||0,bulkMin:duration("Fermentation"),
    finalProofMin:duration("Proofing"),totalProcessMin:tasks.reduce((n,t)=>n+t.duration,0)};
}

// These are ordinary editable steps, so templates, copies, pantry links and
// measurement conversions use the same path as any other custom recipe.
export function spongeTemplate() {
  return {...newCustom(), name:"Sponge & Dough", unitsLabel:"loaves", steps:[
    {...newStep("Ingredients"),title:"Sponge ingredients",rows:["Flour","Water","Yeast"].map(name=>({...ingredient(),name}))},
    {...newStep("Preparation"),title:"Mix sponge by hand",minutes:5},
    {...newStep("Fermentation"),title:"Ferment sponge",minutes:180},
    {...newStep("Ingredients"),title:"Final dough additions",instructions:"Enter only what you add now. The sponge is already counted."},
    {...newStep("Mixing"),title:"Mix final dough",minutes:10,instructions:"Mix the fermented sponge with the final additions. Divide both evenly across mixer batches."}
  ]};
}
