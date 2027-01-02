// Formula recipes store sponge amounts per finished unit. Stage rows are views
// of the calculated plan, never extra requirements for stock or costing.
const grams = n => Number(n.toFixed(4)) + " g";
const duration = (value, fallback) => Number.isFinite(value) && value > 0 ? Math.ceil(value) : fallback;

export function spongePlan(plan) {
  const {recipe:r, quantity:q} = plan;
  const rows = [], warnings = [];
  function add(name, total, perUnit, field, index) {
    const wanted = (Number(perUnit) || 0) * q;
    const sponge = Math.min(Math.max(0,total), Math.max(0,wanted));
    if (wanted > total + 1e-7 || wanted < 0)
      warnings.push("Check " + name + ". The sponge amount was limited to the available quantity.");
    rows.push({name,total,sponge,remaining:Math.max(0,total-sponge),field,index});
  }
  plan.flourBreakdown.forEach((f,i)=>add(f.name,f.grams,r.flourTypes[i].spongeG,"flour",i));
  add(r.useBassinage?"Initial water":"Water",plan.initialWaterG,r.spongeWaterG,"spongeWaterG");
  if(plan.bassinageWaterG) add("Bassinage water (hold back)",plan.bassinageWaterG,0);
  if(plan.starterG || r.spongeStarterG) add("Starter",plan.starterG,r.spongeStarterG,"spongeStarterG");
  plan.otherBreakdown.forEach((f,i)=>add(f.name,f.grams,r.otherIngredients[i].spongeG,"other",i));
  if(plan.saltG) add("Salt",plan.saltG,0);
  if(!rows.some(row=>row.field==="flour" && row.sponge>0))
    warnings.push("Allocate flour to the sponge in the recipe before baking.");
  const mix = duration(r.process.spongeMixMin,5);
  const ferment = duration(r.process.spongeFermentMin,180);
  const weight = rows.reduce((n,row)=>n+row.sponge,0);
  const batches = Math.max(1,plan.batchesByMixer);
  const list = (field,divisor) => rows.filter(row=>row[field]>0)
    .map(row=>row.name+" "+grams(row[field]/divisor)).join(", ");
  return {rows,warnings,mix,ferment,weight,
    mixNote:list("sponge",1),
    finalNote:[grams(weight/batches)+" sponge",list("remaining",batches)].filter(Boolean).join(", ")};
}
