// Starter guides are editorial buying criteria, with no implied owner endorsements.
export function initialCatalog() {
  return {
    version:0,
    categories:["Booth & display","Packaging","Production","Checkout","Transport"],
    products:[
      ["Booth & display","Canopy weights","Check your venue’s minimum weight per leg and the canopy maker’s attachment instructions. Choose handles you can lift when packing alone."],
      ["Packaging","Thermal label printer","Compare the Brother QL-800 with your label sizes and computer setup. Measure your widest label first. Check the printer’s usable width, roll size and device compatibility. Test a sample on the actual packaging."],
      ["Production","Digital bench scale","Consider the Escali Primo for small batches. Weigh your heaviest empty bowl and add the largest batch size to find the capacity you need. Check the smallest increment against your lightest ingredient."],
      ["Checkout","Portable power bank","Check the model and serial number against current recalls. Match the charging ports to your phone and card reader. Test a full selling day with both devices connected before relying on it at a market."],
      ["Transport","Folding cart","Measure the narrowest doorway on your route and the folded space in your vehicle. Look for wide wheels for grass or gravel."],
      ["Booth & display","Reusable price signs","Choose a finish you can wipe clean and lettering readable from across the aisle. Check for glare in sunlight and bring a spare marker."]
    ].map(([category,name,notes],i)=>({id:"guide-"+i,category,name,notes,source:"Guide",url:"",affiliate:false,disclosure:""}))
  };
}

export function check(ok,message,status=400) {
  if(!ok) throw Object.assign(new Error(message),{status});
}
function field(value,max,required=true) {
  const text=typeof value==="string"?value.trim():"";
  check((!required || text) && text.length<=max,"Check the required fields and text lengths.");
  return text;
}

export function productLink(value) {
  if(!value) return "";
  let url;
  try {url=new URL(value)} catch {check(false,"Enter a complete HTTPS product link.")}
  check(url.protocol==="https:" && !url.username && !url.password && url.hostname.includes(".") && !url.port,
    "Use a direct HTTPS product link without credentials.");
  return url.href;
}

export function amazonLink(url) {
  return /(^|\.)amazon\.com$|^(amzn\.to|a\.co)$/i.test(new URL(url).hostname);
}

export const storeTag="marketvendort-20";

export function amazonAsin(link) {
  return ["amazon.com","www.amazon.com","m.amazon.com"].includes(link.hostname)
    && /^\/(?:[^/]+\/)?(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:\/|$)/i.exec(link.pathname)?.[1].toUpperCase();
}

// Used both for the editor preview and the server's publication decision.
export function amazonPreview(value) {
  if(!value) return null;
  let url;
  try {url=productLink(value.trim())} catch {return null}
  if(!amazonLink(url)) return null;
  const link=new URL(url);
  const tags=link.searchParams.getAll("tag");
  if(tags.length) {
    return {url,tagged:true,message:tags.length===1 && tags[0]===storeTag
      ? "Your Amazon tracking ID is already present."
      : "Existing tag preserved. Check that it belongs to you before publishing."};
  }
  const direct=amazonAsin(link);
  if(!direct) return {url,tagged:false,message:"Tracking unverified. Paste a full Amazon.com product URL to add your ID, or mark a verified affiliate link manually."};
  link.searchParams.append("tag",storeTag);
  return {url:link.href,tagged:true,message:"Your Amazon tracking ID will be added automatically."};
}

export function categoryGroups(products,categories) {
  const groups=new Map(categories.map(category=>[category,[]]));
  for(const product of products) {
    // Pending suggestions can outlive a category rename.
    if(!groups.has(product.category)) groups.set(product.category,[]);
    groups.get(product.category).push(product);
  }
  return [...groups].filter(([,items])=>items.length);
}

export function productFields(input,catalog,submission=false) {
  const {category}=input;
  check(catalog.categories.includes(category),"Choose an existing category.");
  const name=field(input.name,100), notes=field(input.notes,600);
  const original=productLink(field(input.url,1000,false));
  if(submission && original && amazonLink(original)) {
    check(!new URL(original).searchParams.has("tag"),"Remove the Amazon tag before submitting.");
  }
  const preview=submission?null:amazonPreview(original);
  const url=preview?.url ?? original;
  check(url.length<=1000,"Use a shorter product URL, such as https://www.amazon.com/dp/ASIN.");
  const disclosure=field(input.disclosure,200,false);
  const source=submission?"Community":input.source;
  check(["Guide","Community","Personally tested"].includes(source),"Choose a recommendation source.");
  const affiliate=!submission && (input.affiliate===true || preview?.tagged===true);
  check(!affiliate || url,"An affiliate recommendation needs a link.");
  const fields={name,category,notes,url,source,affiliate,disclosure};
  if(!submission && input.photo!==undefined) {
    const photo=field(input.photo,1000,false);
    if(photo) {
      let url;
      try {url=new URL(photo)} catch {}
      check(url?.protocol==="https:" && url.hostname.includes(".") && !url.username && !url.password && !url.port,
        "Use a direct HTTPS photo link without credentials.");
      fields.photo=url.href;
    } else fields.photo="";
  }
  if(source==="Guide" && input.checklist!==undefined) {
    check(Array.isArray(input.checklist) && input.checklist.every(item=>typeof item==="string"),"Invalid checklist.");
    fields.checklist=input.checklist.map(item=>item.trim()).filter(Boolean);
  }
  return fields;
}

export function updateCatalog(current,input,id,submission) {
  check(input.version===current.version,"The catalog changed. Reload before editing.",409);
  const next=structuredClone(current);
  const {action}=input;
  if(action==="category") {
    const name=field(input.name,50);
    check(!next.categories.some(c=>c!==input.old && c.toLowerCase()===name.toLowerCase()),"Category already exists.");
    if(input.old) {
      const index=next.categories.indexOf(input.old);
      check(index>=0,"Category missing.");
      next.categories[index]=name;
      for(const p of next.products) if(p.category===input.old) p.category=name;
    } else next.categories.push(name);
  } else if(action==="removeCategory") {
    check(next.categories.length>1 && next.categories.includes(input.name),"Keep at least one category.");
    check(!next.products.some(p=>p.category===input.name),"Move products to another category first.");
    next.categories=next.categories.filter(c=>c!==input.name);
  } else if(action==="remove") {
    check(next.products.some(p=>p.id===input.id),"Product missing.");
    next.products=next.products.filter(p=>p.id!==input.id);
  } else {
    check(action==="product" || action==="approve","Unknown catalog action.");
    const approving=action==="approve";
    if(approving) check(submission?.status==="pending","Already reviewed.",409);
    const previous=!approving && input.id && next.products.find(p=>p.id===input.id);
    check(approving || !input.id || previous,"Product missing.");
    const community=approving || previous?.source==="Community";
    const fields=productFields(community?{...input,source:"Community"}:input,next);
    check(fields.source!=="Personally tested" || input.confirmed===true,"Confirm personal testing.");
    const product={...fields,id:previous?.id || id};
    if(previous) {
      if(fields.source!=="Guide") delete previous.checklist;
      Object.assign(previous,product);
    }
    else next.products.unshift(product);
  }
  check(JSON.stringify(next).length<=180000,"Catalog full. Remove unused entries first.");
  next.version++;
  return next;
}
