export const sources = ["Milk","Egg","Wheat","Soybeans","Peanuts","Sesame","Tree nuts","Fish","Crustacean shellfish"];
export const specific = {"Tree nuts":"nut types (e.g. almond, walnut)",Fish:"fish species (e.g. salmon)","Crustacean shellfish":"species (e.g. shrimp)"};
const clean = s => (s || "").trim().toLowerCase();
export const identity = item => JSON.stringify([clean(item.name),clean(item.source ?? item.supplier)]);
// A name edit keeps the reviewed supplier data. A supplier change still invalidates it.
export function editPantryField(item,field,value) {
  const next={...item,[field]:value};
  if(field==="name" && item.allergens?.identity===identity(item)) {
    next.allergens={...item.allergens,identity:identity(next)};
  }
  return next;
}

export function declaration(review) {
  if (review?.none === true && !review.selected?.length) return [];
  if (!review?.selected?.length) return null;
  const names = [];
  for (const source of review.selected) {
    if (!sources.includes(source)) return null;
    if (["Milk","Egg"].includes(source) && review.details?.[source]?.trim()) {
      const animals=review.details[source].split(",").map(clean);
      if (animals.some(t=>!/^\p{L}[\p{L} -]*$/u.test(t))) return null;
      names.push(...animals.map(t=>t[0].toUpperCase()+t.slice(1)+" "+source.toLowerCase()));
    }
    else if (!specific[source]) names.push(source);
    else {
      const types = (review.details?.[source] || "").split(",").map(clean);
      if (types.some(t=>!t || !/^[\p{L}][\p{L} '-]*$/u.test(t) ||
        ["fish","shellfish","crustacean shellfish","tree nuts","nuts","unknown","none"].includes(t))) return null;
      names.push(...types.map(t=>t[0].toUpperCase()+t.slice(1)));
    }
  }
  return names;
}

// Exact matches are draft suggestions. Avoid substring guesses like milk in oat milk.
const common = [
  [null, /^(?:(?:ground |dried |fresh |smoked |crushed |whole )?(?:paprika|black pepper|white pepper|cumin|coriander|turmeric|ginger|garlic|onion|dill|oregano|thyme|rosemary|basil|parsley|cayenne|chili flakes|mustard seeds?|peppercorns?|cloves?|nutmeg|bay leaves|cucumbers?|tomatoes|carrots?|jalapeños?|peppers?|apples?|strawberries|cabbage)|garlic powder|onion powder(?: minced)?|apple cider vinegar|distilled white vinegar|white vinegar|lemon juice|pickling salt)$/],
  ["Wheat", /^(?:(?:unbleached |bleached )?(?:bread|all purpose|whole wheat|wheat|white whole wheat|cake|pastry|durum|spelt) flour|wheat|semolina|vital wheat gluten|wheat bran)$/],
  ["Milk", /^(?:(?:salted |unsalted )?butter|(?:whole |skim |powdered |dry )?milk|buttermilk|cream cheese|heavy cream|yogurt|sour cream|whey|cheddar|mozzarella)$/],
  ["Egg", /^(?:whole |large |chicken )?eggs?(?: whites?| yolks?)?$/],
  ["Sesame", /^(?:tahini|sesame(?: seeds?| paste| flour)?)$/],
  ["Soybeans", /^(?:tofu|soybeans?|soy milk|soy flour|soy lecithin)$/],
  ["Peanuts", /^peanuts?(?: butter| flour)?$/],
  [null, /^(?:(?:sea |kosher |table |fine |iodized )?salt|(?:filtered |warm |cold |distilled )?water|(?:granulated |brown |white |cane )?sugar|honey|baking soda|(?:active dry |instant )?yeast|cinnamon|olive oil|rice flour|cornstarch)$/]
];
export function suggest(name) {
  const text=clean(name).replace(/[-\s]+/g," ");
  for (const [source,pattern] of common) {
    if(pattern.test(text)) return source ? {selected:[source]} : {none:true,selected:[]};
  }
  const nut=text.match(/^(almond|walnut|pecan|cashew|pistachio|hazelnut|macadamia nut|brazil nut|pine nut)s?(?: flour| milk| butter| meal)?$/);
  if(nut) return {selected:["Tree nuts"],details:{"Tree nuts":nut[1]}};
}

export function recipeSources(recipe,plan,starter,pantry) {
  const rows = recipe.builder==="custom"
    ? recipe.steps.flatMap((step,i)=>(step.rows || []).map((row,index)=>({...row,group:step.title,location:{field:"steps",step:i,index}})))
    : [...recipe.flourTypes.map((row,i)=>({...row,location:{field:"flourTypes",index:i},grams:plan.flourBreakdown?.[i]?.grams ?? row.grams})),
      ...recipe.otherIngredients.map((row,i)=>({...row,location:{field:"otherIngredients",index:i},grams:plan.otherBreakdown?.[i]?.grams ?? row.grams})),
      ...(plan.waterG>0?[{name:"Water",grams:plan.waterG}]:[]),
      ...(plan.starterG>0?[{name:starter,grams:plan.starterG}]:[]),
      ...(plan.saltG>0?[{name:"Salt",grams:plan.saltG}]:[])];
  return resolveSources(rows,recipe.labelReview,pantry);
}

// Existing drafts used names in the key. Match a renamed row only when its
// position, pantry ID and supplier still agree, preserving measured count weights.
function reviewKey(row,index,item,name,entries) {
  const position=row.id || index;
  const group=row.group || "";
  const key=JSON.stringify([position,group,clean(name),item?.id || "",item && identity(item)]);
  if(!item || !row.pantryItemId || !entries?.length || entries.some(e=>e.key===key)) return key;
  for(const entry of entries) {
    try {
      const [oldPosition,oldGroup,,oldId,oldIdentity]=JSON.parse(entry.key);
      if(oldPosition===position && oldGroup===group && oldId===item.id &&
        JSON.parse(oldIdentity)[1]===clean(item.source ?? item.supplier)) return entry.key;
    } catch { /* Ignore obsolete or malformed review keys. */ }
  }
  return key;
}

function resolveSources(rows,labelReview,pantry) {
  return rows.map((row,index)=>{
    const matches=pantry.filter(p=>row.pantryItemId ? p.id===row.pantryItemId :
      clean(row.name) && clean(p.name)===clean(row.name));
    const item=matches.length===1 ? matches[0] : null;
    const name=(row.pantryItemId && item?.name?.trim()) || row.name?.trim() || "";
    const missingLink=!!row.pantryItemId && !matches.length;
    const blocked=missingLink ? "Pantry item missing." :
      !name ? "Name this ingredient first." :
      matches.length>1 ? "Resolve duplicate pantry names." : "";
    const key=reviewKey(row,index,item,name,labelReview?.items);
    const saved=item?.allergens;
    const inherited=saved && saved.identity===identity(item) ? saved : null;
    const entry=labelReview?.items?.find(entry=>entry.key===key);
    const suggestion=suggest(name);
    const savedReview=inherited || entry?.review;
    const review=savedReview || suggestion;
    const grams=row.countUnit ? row.count*Number(entry?.gramsPerUnit || 0) || null :
      row.measure?.amount!=null ? null : row.grams;
    const label=entry?.label?.trim() || name;
    const names=blocked ? null : declaration(review);
    return {key,name,label,grams,localReview:entry?.review,missingLink,location:row.location,countUnit:row.countUnit,group:row.group,blocked,review,names,inherited,item,
      omitted:row.measure?.amount===0 || grams===0,
      mismatch:savedReview?.none && suggestion?.selected.length ? declaration(suggestion).join(", ") : ""};
  }).filter(row=>!row.omitted);
}

export function orderedIngredients(rows) {
  const totals=new Map();
  for(const {label,grams} of rows) {
    if(!label || !Number.isFinite(grams) || grams<=0) return "";
    const key=clean(label);
    const entry=totals.get(key) || {label,grams:0};
    entry.grams+=grams;
    totals.set(key,entry);
  }
  return [...totals.values()].sort((a,b)=>b.grams-a.grams).map(r=>r.label).join(", ");
}

export function warningOptions(review) {
  return review?.warning ?? (review?.advisory?.trim() ? review.advisory.split(",").map(s=>s.trim()).filter(Boolean) : null);
}

export function recipeLabel(rows,review={}) {
  const warning=warningOptions(review);
  const summary=labelSummary(rows,{ingredients:orderedIngredients(rows),advisory:warning?.join(", ")});
  if(warning && !warning.length) summary.ready=false;
  return summary;
}

export function labelSummary(rows,review={}) {
  const pending=rows.filter(r=>!r.names).length;
  const names=[...new Set(rows.flatMap(r=>r.names || []))];
  const advisory=review.advisory?.trim() || "";
  const canonical = name => clean(name).replace(/^soy(bean)?s?$/, "soy").replace(/s$/, "");
  const conflict=advisory.split(",").some(s=>names.some(n=>canonical(n)===canonical(s)) ||
    rows.some(r=>r.review?.selected?.some(source=>canonical(source)===canonical(s))));
  const ready=!!rows.length && !pending && !conflict && !!review.ingredients?.trim();
  const lines=["Ingredients: "+(review.ingredients?.trim() || ""),
    names.length ? "Contains: "+names.join(", ") : "",
    advisory ? "May contain: "+advisory : ""].filter(Boolean);
  return {pending,names,conflict,ready,lines};
}

// Library indicators are prompts to check the recipe, never free-from claims.
export function recipeNotices(rows,review={}) {
  const allergens=new Set();
  let gluten=false, checkGluten=false, pending=false;
  for(const row of rows) {
    for(const name of row.names || []) allergens.add(name);
    if(!row.names || row.mismatch) pending=true;
    const text=clean(row.name+" "+row.label);
    const wheat=row.names?.includes("Wheat");
    if(/\b(?:gluten[- ]free|wheat starch|deglutenized|gluten[- ]removed)\b/.test(text)) {
      checkGluten=true;
    } else if(wheat || /\b(?:wheat|rye|barley|spelt|triticale|durum|semolina|einkorn|emmer|farro|kamut|seitan|gluten)\b/.test(text)) {
      gluten=true;
    } else if(/\b(?:malt|malted|oats?)\b/.test(text)) checkGluten=true;
  }
  const contact=warningOptions(review);
  return {allergens:[...allergens],gluten,checkGluten:checkGluten && !gluten,
    pending:pending || contact?.length===0,contact:contact || []};
}

// Spice recipes use proportional weight parts. Preserved Foods uses actual weights
// and namespaced pantry IDs shared with Spice Kitchen.
export function kitchenSources(recipe,items,preserved=false) {
  const pantry=items.map(item=>{
    const id=preserved?item.optionId:item.id;
    const edit=recipe.pantryReviews?.find(e=>e.id===id);
    return {...item,id,allergens:edit?.allergens ?? item.allergens};
  });
  const byId=new Map(pantry.map(item=>[item.id,item]));
  const units={g:1,oz:28.349523125,lb:453.59237};
  const rows=[];
  for (const [index,line] of (recipe.ingredients || []).entries()) {
    const amount=Number(preserved?line.amount:line.parts);
    if(!line.ingredientId && !line.ingredientName && !amount) continue;
    const item=byId.get(line.ingredientId);
    if(preserved && ["Jar","Lid","Label","Packaging"].includes(item?.category)) continue;
    const countUnit=preserved && ["each","jar"].includes(line.unit) ? line.unit : "";
    const factor=preserved?units[line.unit]:1;
    rows.push({
      id:JSON.stringify([rows.length,line.ingredientId || "",countUnit]),
      name:line.ingredientName || item?.name || "",
      pantryItemId:line.ingredientId || "missing",location:{index},
      grams:amount>0 && factor ? amount*factor : null,
      countUnit,count:amount>0?amount:0
    });
  }
  return resolveSources(rows,recipe.labelReview,pantry);
}

// These edits live in the kitchen form until Save. Use the pantry ID (including
// the Preserved Foods namespace), never a name, to share a decision.
export function stageReview(edits=[],item,value) {
  const prior=edits.find(edit=>edit.id===item.id);
  const allergens={...value,identity:identity(item)};
  const previous=prior ? prior.previous : item.allergens ?? null;
  return [...edits.filter(edit=>edit.id!==item.id),{id:item.id,previous,allergens}];
}

export function activeReviews(form) {
  return (form.pantryReviews || []).filter(edit=>
    form.ingredients.some(line=>line.ingredientId===edit.id && Number(line.amount ?? line.parts)>0));
}

export function reviewStillCurrent(item,edit) {
  if(!item || identity(item)!==edit.allergens.identity) return false;
  const sorted=(_,v)=>v && typeof v==="object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))) : v;
  return JSON.stringify(item.allergens ?? null,sorted)===JSON.stringify(edit.previous,sorted);
}
