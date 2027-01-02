// Stored sponge* amounts from the first pilot remain readable as stage allocations.
export const preferments = {
  none: "None", sponge: "Sponge", poolish: "Poolish", biga: "Biga",
  levain: "Levain", pate: "Pâte fermentée", other: "Other preferment"
};
export const methods = {
  straight: "Straight Mix", autolyse: "Autolyse", fermentolyse: "Fermentolyse", saltolyse: "Saltolyse"
};
export const guidance = {
  sponge:"Use the flour, liquid and leavening in your sponge recipe.",
  poolish:"Use equal weights of flour and water, plus yeast.",
  biga:"Enter the flour, water and yeast for your stiff preferment.",
  levain:"Include the seed starter, flour and water for this build.",
  pate:"For a fresh build, include salt. If using dough saved from another bake, use None and enter the saved dough once as an ingredient.",
  other:"Enter your own ingredients and timing."
};
export const restGuides = {
  autolyse:"Rest the remaining flour and water. Add the preferment after the rest.",
  fermentolyse:"Rest the remaining flour and water with the preferment.",
  saltolyse:"Rest the remaining flour and water with salt. Add the preferment after the rest."
};
export function normalizeMethod(recipe) {
  if(recipe.mixingMethod==="sponge") return {...recipe,mixingMethod:"straight",prefermentType:"sponge"};
  return recipe;
}
const grams = n => Number(n.toFixed(4)) + " g";
const duration = (value, fallback) => Number.isFinite(value) && value > 0 ? Math.ceil(value) : fallback;

export function prefermentPlan(plan) {
  const {recipe:r,quantity:q}=plan;
  const label=preferments[r.prefermentType].toLowerCase();
  const rows=[],warnings=[];
  function add(name,total,perUnit,field,index) {
    const wanted=(Number(perUnit)||0)*q;
    const sponge=Math.min(Math.max(0,total),Math.max(0,wanted));
    if(wanted>total+1e-7 || wanted<0)
      warnings.push("Check "+name+". The "+label+" amount was limited to the available quantity.");
    rows.push({name,total,sponge,remaining:Math.max(0,total-sponge),field,index});
  }
  plan.flourBreakdown.forEach((f,i)=>add(f.name,f.grams,r.flourTypes[i].spongeG,"flour",i));
  add(r.useBassinage?"Initial water":"Water",plan.initialWaterG,r.spongeWaterG,"spongeWaterG");
  if(plan.bassinageWaterG) add("Bassinage water (hold back)",plan.bassinageWaterG,0);
  if(plan.starterG || r.spongeStarterG) add("Starter",plan.starterG,r.spongeStarterG,"spongeStarterG");
  plan.otherBreakdown.forEach((f,i)=>add(f.name,f.grams,r.otherIngredients[i].spongeG,"other",i));
  if(plan.saltG) add("Salt",plan.saltG,r.spongeSaltG,"spongeSaltG");
  const flour=rows.filter(x=>x.field==="flour").reduce((n,x)=>n+x.sponge,0);
  const water=rows.find(x=>x.field==="spongeWaterG").sponge;
  if(!flour) warnings.push("Allocate flour to the "+label+" before baking.");
  if(r.prefermentType==="poolish" && Math.abs(flour-water)>1e-6)
    warnings.push("Poolish normally uses equal weights of flour and water. Check both amounts.");
  if(r.prefermentType==="levain" && !rows.some(x=>x.field==="spongeStarterG" && x.sponge>0))
    warnings.push("Check that you included seed starter for the levain.");
  const mix=duration(r.process.spongeMixMin,5),ferment=duration(r.process.spongeFermentMin,180);
  const weight=rows.reduce((n,row)=>n+row.sponge,0);
  const batches=Math.max(1,plan.batchesByMixer);
  const resting=r.mixingMethod!=="straight" && r.process.autolyseMin>0;
  const early=resting && r.mixingMethod==="fermentolyse";
  const inRest=row=>resting && (row.field==="flour" || row.field==="spongeWaterG" ||
    (row.field==="spongeSaltG" && r.mixingMethod==="saltolyse"));
  const list=(field,divisor,accept)=>rows.filter(row=>row[field]>0 && accept(row))
    .map(row=>row.name+" "+grams(row[field]/divisor));
  const restParts=list("remaining",1,inRest);
  if(early) restParts.push(grams(weight)+" "+label);
  if(resting && !rows.some(row=>row.field==="flour" && row.remaining>0))
    warnings.push("Check that you left enough flour for the method rest.");
  const finalParts=[];
  if(resting) finalParts.push(batches===1?"Rested dough":"1/"+batches+" of rested dough");
  if(!early) finalParts.push(grams(weight/batches)+" "+label);
  return {label,rows,warnings,mix,ferment,weight,
    mixNote:list("sponge",1,()=>true).join(", "),
    restNote:restParts.join(", "),
    finalNote:finalParts.concat(list("remaining",batches,row=>!inRest(row))).join(", ")};
}
