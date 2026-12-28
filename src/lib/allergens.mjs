// Ingredient names are never evidence that an allergen is present or absent.
export const sources = ["Milk","Egg","Wheat","Soybeans","Peanuts","Sesame","Tree nuts","Fish","Crustacean shellfish"];
export const specific = {"Tree nuts":"nut types (e.g. almond, walnut)",Fish:"fish species (e.g. salmon)","Crustacean shellfish":"species (e.g. shrimp)"};
const clean = s => (s || "").trim().toLowerCase();
export const identity = item => JSON.stringify([clean(item.name),clean(item.source)]);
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

export function recipeSources(recipe,plan,starter,pantry) {
  const rows = recipe.builder==="custom"
    ? recipe.steps.flatMap(step=>(step.rows || []).map(row=>({...row,group:step.title})))
    : [...recipe.flourTypes,...recipe.otherIngredients,
      ...(plan.waterG>0?[{name:"Water"}]:[]),
      ...(plan.starterG>0?[{name:starter}]:[]),
      ...(plan.saltG>0?[{name:"Salt"}]:[])];
  return rows.map((row,index)=>{
    const matches=pantry.filter(p=>row.pantryItemId ? p.id===row.pantryItemId :
      clean(row.name) && clean(p.name)===clean(row.name));
    const item=matches.length===1 ? matches[0] : null;
    const name=row.name?.trim() || item?.name || "";
    const blocked=!name ? "Name this ingredient first." :
      row.pantryItemId && !item ? "Reconnect this pantry item." :
      matches.length>1 ? "Resolve duplicate pantry names." :
      item && clean(name)!==clean(item.name) ? "Check the changed pantry name and relink." : "";
    const key=JSON.stringify([row.id || index,row.group || "",clean(name),item?.id || "",item && identity(item)]);
    const saved=item?.allergens;
    const inherited=saved && saved.identity===identity(item) ? saved : null;
    const review=inherited || recipe.labelReview?.items?.find(entry=>entry.key===key)?.review;
    const names=blocked ? null : declaration(review);
    return {key,name,group:row.group,blocked,review,names,inherited,item};
  });
}

export function labelSummary(rows,review={}) {
  const pending=rows.filter(r=>!r.names).length;
  const names=[...new Set(rows.flatMap(r=>r.names || []))];
  const advisory=review.advisory?.trim() || "";
  const canonical = name => clean(name).replace(/^soy(bean)?s?$/, "soy").replace(/s$/, "");
  const conflict=advisory.split(",").some(s=>names.some(n=>canonical(n)===canonical(s)));
  const ready=!!rows.length && !pending && !conflict && !!review.ingredients?.trim();
  const lines=["Ingredients: "+(review.ingredients?.trim() || ""),
    names.length ? "Contains: "+names.join(", ") : "",
    advisory ? "May contain: "+advisory : ""].filter(Boolean);
  return {pending,names,conflict,ready,lines};
}
