import {preferments,methods,restGuides} from "./preferments.mjs";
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
  return structuredClone({id:id(),name,steps,unitsLabel,category,yieldCount,bakeLossPct,vesselType,ovenCapacityUnits,
    prefermentType:recipe.prefermentType||"none",mixingMethod:recipe.mixingMethod||"straight"});
}
export function moveStep(steps,from,to) {
  if(from<0 || from>=steps.length || to<0 || to>=steps.length) return steps;
  const next=steps.slice();
  next.splice(to,0,...next.splice(from,1));
  return next;
}

// Keep entered amounts per batch. The existing fixed-weight engine expects one finished unit.
export function customInputs(recipe) {
  recipe=recognizeSponge(recipe);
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
    if(step.methodRole==="prepare") notes.unshift(methodGuide(recipe));
    if(step.prefermentRole==="mix") notes.unshift("Use the preferment ingredients listed above.");
    if(step.resource==="mixer" && index===steps.findIndex(s=>s.resource==="mixer") && guidanceEnabled(recipe)) {
      notes.unshift(recipe.mixingMethod==="fermentolyse"?"Use the rested mixture, including the preferment.":"Include the prepared preferment.");
      if(batches>1) notes.push("Divide the mixture and additions evenly across mixer batches.");
    }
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

// Only identify the exact older starter sequence. Leave hand-written steps alone.
const roles=["ingredients","mix","ferment"];
function recognizeSponge(recipe) {
  if(recipe.prefermentType || recipe.steps.slice(0,3).map(s=>s.title).join("|")!==
    "Sponge ingredients|Mix sponge by hand|Ferment sponge") return recipe;
  return {...recipe,prefermentType:"sponge",steps:recipe.steps.map((s,i)=>
    i<3?{...s,prefermentRole:roles[i]}:s)};
}
const guidanceEnabled = recipe=>!!recipe.prefermentType && recipe.prefermentType!=="none";
export function methodGuide(recipe) {
  const hint=restGuides[recipe.mixingMethod]||"";
  return guidanceEnabled(recipe)?hint:hint.replace("the preferment","the leavening");
}
function finalSteps() {
  return [
    {...newStep("Ingredients"),title:"Final dough additions"},
    {...newStep("Mixing"),title:"Mix final dough",minutes:10}
  ];
}
function preferenceSteps(type) {
  const names=type==="levain"?["Flour","Water","Starter"]:
    type==="pate"?["Flour","Water","Yeast","Salt"]:type==="other"?[""]:["Flour","Water","Yeast"];
  return [
    {...newStep("Ingredients"),rows:names.map(name=>({...ingredient(),name}))},
    {...newStep("Preparation"),minutes:5},
    {...newStep("Fermentation"),minutes:180}
  ].map((s,i)=>({...s,prefermentRole:roles[i],title:stageTitle(type,roles[i])}));
}
function stageTitle(type,role) {
  const name=preferments[type];
  return {ingredients:name+" ingredients",mix:"Mix "+name.toLowerCase()+" by hand",
    ferment:"Ferment "+name.toLowerCase()}[role];
}
export function customPreferment(recipe,type) {
  const previous=recipe.prefermentType||"none";
  let steps=recipe.steps;
  if(type===previous) return {steps,prefermentType:type};
  if(type==="none") {
    // Remove the time blocks but retain measured ingredients as regular rows.
    steps=steps.filter(s=>!s.prefermentRole || s.prefermentRole==="ingredients").map(s=>{
      if(!s.prefermentRole)return s;
      const {prefermentRole,...plain}=s;
      return {...plain,title:"Ingredients",retainedPreferment:true};
    });
  } else if(previous==="none") {
    const rest=steps.length?steps:finalSteps();
    const retained=rest.find(s=>s.retainedPreferment);
    const additions=preferenceSteps(type);
    if(retained) {
      const {retainedPreferment,...saved}=retained;
      additions[0]={...saved,title:stageTitle(type,"ingredients"),prefermentRole:"ingredients"};
    }
    steps=[...additions,...rest.filter(s=>s!==retained)];
  } else {
    const oldNames=preferenceSteps(previous)[0].rows;
    steps=steps.map(s=>{
      if(!s.prefermentRole) return s;
      const next={...s};
      if(s.title===stageTitle(previous,s.prefermentRole)) next.title=stageTitle(type,s.prefermentRole);
      // Only replace untouched placeholders. Never reset a baker's amounts or links.
      if(s.prefermentRole==="ingredients" && s.rows.length===oldNames.length &&
        s.rows.every((row,i)=>row.name===oldNames[i].name && !row.grams && !row.measure && !row.pantryItemId))
        next.rows=preferenceSteps(type)[0].rows;
      return next;
    });
  }
  return {steps,prefermentType:type};
}
export function customMethod(recipe,method) {
  let steps=recipe.steps;
  if(method==="straight") return {mixingMethod:method,steps:steps.filter(s=>!s.methodRole)};
  if(!steps.length) steps=finalSteps();
  const pair=[
    {...newStep("Preparation"),methodRole:"prepare",title:"Prepare "+methods[method].toLowerCase(),minutes:5},
    {...newStep("Resting"),methodRole:"rest",title:methods[method]+" rest",minutes:30}
  ];
  if(steps.some(s=>s.methodRole)){
    steps=steps.map(s=>{
      const match=pair.find(t=>t.methodRole===s.methodRole);
      return match?{...s,title:match.title}:s;
    });
  } else {
    const idx=steps.findIndex(s=>s.resource==="mixer" && !s.prefermentRole);
    const at=idx<0?steps.length:idx;
    steps=[...steps.slice(0,at),...pair,...steps.slice(at)];
  }
  return {mixingMethod:method,steps};
}
export function spongeTemplate() {
  const base={...newCustom(),name:"Sponge & Dough",unitsLabel:"loaves"};
  return {...base,...customPreferment(base,"sponge")};
}
