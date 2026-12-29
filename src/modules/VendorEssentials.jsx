import {useEffect,useState,useRef} from "react";
import {ArrowUpRight,ShoppingBag,Printer,Scale,BatteryCharging,Truck,Store,Search,Plus,X} from "lucide-react";
import {useAuth} from "../AuthContext.jsx";
import {initialCatalog,amazonLink,amazonPreview,categoryGroups} from "../lib/essentials.js";
import "./vendorEssentials.css";

const icons={"Booth & display":Store,Packaging:Printer,Production:Scale,Checkout:BatteryCharging,Transport:Truck};
const sources=["Guide","Personally tested","Community"];
const labels={Guide:"Buying guide","Personally tested":"Personally tested",Community:"Community pick"};

async function request(user,body) {
  const result=await fetch("/api/support?area=essentials",{
    method:body?"POST":"GET",headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined
  });
  const data=await result.json().catch(()=>null);
  if(!body && (!result.ok || !data?.catalog)) throw Object.assign(new Error(),{status:result.status});
  if(!result.ok || !data) throw new Error(data?.error || "Could not reach Vendor Essentials. Try again.");
  return data;
}

const starterChecks = {
  "Canopy weights": ["Confirm required weight per leg with the organizer.", "Verify straps and anchors fit your frame.", "Try lifting one weight into your vehicle."],
  "Thermal label printer": ["Measure the widest label and compare it with printable width.", "Check roll cost and driver support for your device.", "Scan a printed barcode after handling or refrigeration."],
  "Digital bench scale": ["Weigh your empty mixing bowl and add your largest batch.", "Check that the display stays visible under the bowl.", "Verify accuracy at your smallest ingredient weight."],
  "Portable power bank": ["Check the model and serial number for recalls.", "Match charging cables and output to your devices.", "Run a full market-day test with the reader and phone."],
  "Folding cart": ["Measure your narrowest doorway and trunk opening.", "Compare rated capacity with your loaded bins.", "Test turning and braking on the terrain at your market."],
  "Reusable price signs": ["Test readability from across the aisle.", "Check for glare and wind stability outdoors.", "Try wiping off yesterday’s ink before buying a set."]
};

function guideChecks(product) {
  if (product.checklist) return product.checklist;
  if (!product.id || product.source!=="Guide") return [];
  const starter=initialCatalog().products.find(p=>p.id===product.id);
  return starter && starter.name===product.name && starter.notes===product.notes
    ? starterChecks[product.name] : product.notes.split(/\n+/).filter(Boolean);
}

function Guide({product,close,edit}) {
  const dialog=useRef(null);
  useEffect(()=>{dialog.current.showModal()},[]);
  const checks=guideChecks(product);
  return <dialog ref={dialog} aria-labelledby="guideTitle" onClose={close}>
    <form method="dialog">
      <header><span className="eyebrow">{product.category}</span><button aria-label="Close guide"><X/></button></header>
      <h2 id="guideTitle">{product.name}</h2>
      {checks.length ? <strong>Buying checklist</strong> : <p>{product.notes}</p>}
      {checks.map((text,i)=><label className="veCheck" key={i}><input type="checkbox"/>{text}</label>)}
      {product.disclosure && <p>{product.disclosure}</p>}
      {edit && <button type="button" className="secondaryButton" onClick={edit}>Edit checklist</button>}
      <button className="primaryButton">Done</button>
    </form>
  </dialog>
}

function Editor({draft,categories,close,save,saving,error}) {
  const dialog=useRef(null);
  const [form,setForm]=useState(()=>draft.action==="product" ? {...draft,checklist:guideChecks(draft)} : draft);
  const patch=values=>setForm(current=>({...current,...values}));
  const field=key=>({value:form[key]??"",onChange:e=>patch({[key]:e.target.value})});
  useEffect(()=>{dialog.current.showModal()},[]);
  const {action}=form;
  const submitting=action==="submit", approving=action==="approve";
  const preview=action==="product" || approving ? amazonPreview(form.url) : null;
  const category=action==="category";
  const remove=["remove","removeCategory","reject"].includes(action);
  const title={submit:"Suggest a product",approve:"Review suggestion",product:form.id?(form.source==="Guide"?"Edit guide":"Edit product"):"Add product or guide",
    category:form.old?"Rename category":"Add category",removeCategory:"Remove category",remove:"Remove product",reject:"Decline suggestion"}[action];
  return <dialog ref={dialog} aria-labelledby="essentialTitle" onCancel={e=>saving?e.preventDefault():close()}>
    <form onSubmit={e=>{e.preventDefault();save(form)}}>
      <header><h2 id="essentialTitle">{title}</h2><button type="button" aria-label="Close" disabled={saving} onClick={close}><X size={20}/></button></header>
      {remove?<p>Confirm this action for <strong>{form.name}</strong>. This cannot be undone.</p>:<>
        {submitting && <p>An admin will review this before publication. Leave out personal details and affiliate tags.</p>}
        {approving && <p>Check the recommendation, destination and disclosures. Approved suggestions appear as community picks.</p>}
        <label>{category?"Category name":form.source==="Guide" && !submitting?"Guide title":"Product name"}<input {...field("name")} required maxLength={category?50:100}/></label>
        {!category && <>
          <label>Category<select {...field("category")} required>
            <option value="">Choose a category</option>
            {categories.map(c=><option key={c}>{c}</option>)}
          </select></label>
          {!submitting && !approving && draft.source!=="Community" &&
            <label>Recommendation source<select {...field("source")}>{sources.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>}
          <label>What makes it useful?<textarea {...field("notes")} required rows={3} maxLength={600}/></label>
          {action==="product" && form.source==="Guide" && <fieldset className="veChecklist">
            <legend>Buying checklist</legend>
            {form.checklist.map((item,i)=><div key={i}>
              <textarea rows={2} aria-label={`Checklist item ${i+1}`} placeholder="What should buyers check?" value={item}
                autoFocus={!item} onChange={e=>patch({checklist:form.checklist.map((v,j)=>j===i?e.target.value:v)})}/>
              <button type="button" className="secondaryButton" aria-label={`Remove item ${i+1}`}
                onClick={()=>patch({checklist:form.checklist.filter((_,j)=>j!==i)})}><X size={17}/></button>
            </div>)}
            <button type="button" className="secondaryButton" onClick={()=>patch({checklist:[...form.checklist,""]})}><Plus size={16}/> Add item</button>
            {!form.checklist.length && <small>Without items, the guide shows its description.</small>}
          </fieldset>}
          <label>Product link (optional)<input type="url" placeholder="https://" {...field("url")} onChange={e=>patch({url:e.target.value,affiliate:preview?.tagged ? false : form.affiliate})} maxLength={1000}/></label>
          {preview && <div className="veNotice vePreview">
            <strong>Amazon link preview</strong>
            <p>{preview.message}</p>
            <output>{preview.url}</output>
          </div>}
          {!submitting && <label>Product photo URL (optional)
            <input type="url" placeholder="https://" {...field("photo")} maxLength={1000}/>
            <small>Use a direct HTTPS link to a photo you own or have permission to display.</small>
          </label>}
          <label>Connection to the seller (if any)<input {...field("disclosure")} placeholder="For example, a free sample or sponsorship" maxLength={200}/></label>
          {!submitting && <label className="veCheck"><input type="checkbox" disabled={!!preview?.tagged} checked={!!preview?.tagged || !!form.affiliate} onChange={e=>patch({affiliate:e.target.checked})}/> Affiliate link · show commission disclosure</label>}
          {form.source==="Personally tested" && <label className="veCheck"><input required type="checkbox" checked={!!form.confirmed} onChange={e=>patch({confirmed:e.target.checked})}/> I have personally used this product.</label>}
        </>}
      </>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" className="secondaryButton" disabled={saving} onClick={close}>Cancel</button>
        <button className="primaryButton" disabled={saving}>{saving?"Saving…":remove?title:submitting?"Send suggestion":approving?"Approve & publish":category?"Save category":"Save & publish"}</button></footer>
    </form>
  </dialog>;
}

export default function VendorEssentials() {
  const {user}=useAuth();
  return <Catalog key={user.uid} user={user}/>;
}

function Listing({product,listing}) {
  const [expired,setExpired]=useState(false);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!listing) return;
    const timer=setTimeout(()=>setExpired(true),Math.max(0,listing.asOf+3600000-Date.now()));
    return ()=>clearTimeout(timer);
  },[listing]);
  const live=!expired && listing;
  const photo=product.photo || (!failed && live?.photo);
  const image=photo && <img key={photo} className="vePhoto" src={photo} alt="" loading="lazy"
    referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;setFailed(true)}}/>;
  if(!live || (!live.rating && !live.price && !live.photo)) return image || null;
  return <div className="veLink veListing">
    <a href={product.url} target="_blank" rel="sponsored noopener noreferrer" aria-label={"View "+product.name+" on Amazon"}>
      {image}
      {live.rating && <span>★ {live.rating} / 5 on Amazon</span>}
      {live.price && <strong>${live.price.toFixed(2)}</strong>}
    </a>
    {live.price && <details><summary>Price as of {new Date(live.asOf).toLocaleString()}</summary>
      <small>Product prices and availability are accurate as of the date/time indicated and are subject to change. Any price and availability information displayed on Amazon.com at the time of purchase will apply to the purchase of this product.</small>
    </details>}
  </div>;
}

function Catalog({user}) {
  const [guide,setGuide]=useState(null);
  const [data,setData]=useState(null);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [source,setSource]=useState("");
  const [mode,setMode]=useState("Browse");
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [saving,setSaving]=useState(false);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let live=true;
    request(user).then(value=>{if(live)setData(value)}).catch(err=>{if(live)setData({status:err.status,offline:true,catalog:initialCatalog()})});
    return ()=>{live=false};
  },[user,reload]);
  const open=(action,values={})=>{setNotice("");setError("");setDraft({source:"Guide",category:filter,...values,action})};
  function reset(){setQuery("");setFilter("");setSource("")}
  async function save(form) {
    setSaving(true);setError("");
    try {
      await request(user,{...form,version:data.catalog.version});
      setDraft(null);
      setNotice(form.action==="submit"?"Thanks! Your suggestion is waiting for review.":"Changes saved.");
      if(form.action!=="submit") {reset();if(form.action==="product")setMode("Browse");setReload(n=>n+1)}
    } catch(e) {setError(e.message)}
    finally {setSaving(false)}
  }
  if(!data) return <p role="status">Loading Vendor Essentials…</p>;
  const {catalog,admin,pending=[],offline}=data;
  const reviewing=admin && mode==="Review";
  const managing=admin && mode==="Categories";
  const results=reviewing?pending:catalog.products.filter(p=>
    (!filter || p.category===filter) && (!source || p.source===source) &&
    [p.name,p.notes,p.category].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="modulePage vendorEssentials">
    <section className="workspacePanel veIntro">
      <div><p className="eyebrow">Resource center</p><h1>Vendor Essentials</h1>
        <p>Find supplies for your workspace, your booth and the trip in between.</p></div>
      {!offline && <button className="primaryButton" onClick={()=>open("submit")}><Plus size={17}/> Suggest a product</button>}
    </section>
    {offline && <p role="alert">Starter guides still open. Saved items and admin tools are unavailable. {data.status===401?"Sign in again.":data.status?"Catalog request failed ("+data.status+").":"Check your connection."} <button className="secondaryButton" onClick={()=>setReload(n=>n+1)}>Retry</button></p>}
    {notice && <p role="status" className="veNotice">{notice}</p>}
    {admin && data.preview && <small>Preview catalog · Changes here stay separate from production.</small>}
    {admin && <div className="veTools">
      {["Browse","Review","Categories"].map(m=><button key={m} aria-pressed={mode===m} className="secondaryButton" onClick={()=>setMode(m)}>{m}{m==="Review"?" ("+pending.length+")":""}</button>)}
      <button className="primaryButton" onClick={()=>open("product")}>Add product or guide</button>
      <button className="secondaryButton" onClick={()=>setReload(n=>n+1)}>Refresh</button>
    </div>}
    {managing?<section className="workspacePanel">
      <header><h2>Categories</h2><button className="primaryButton" onClick={()=>open("category")}>Add category</button></header>
      {catalog.categories.map(name=><div className="veRow" key={name}>
        <strong>{name}</strong><button className="secondaryButton" onClick={()=>open("category",{old:name,name})}>Rename</button>
        <button className="secondaryButton" onClick={()=>open("removeCategory",{name})}>Remove</button></div>)}
    </section>:<>
      {reviewing?<h2>Suggestions awaiting approval</h2>:<>
        <div className="veTools"><label className="veSearch"><Search size={18}/><input type="search" aria-label="Search recommendations" placeholder="Search supplies and guides" value={query} onChange={e=>setQuery(e.target.value)}/></label>
          <select aria-label="Category" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All categories</option>{catalog.categories.map(c=><option key={c}>{c}</option>)}</select>
          <select aria-label="Source" value={source} onChange={e=>setSource(e.target.value)}><option value="">All sources</option>{sources.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select>
        </div>
        {catalog.products.some(p=>p.affiliate) && <p className="veNotice">When you shop through our affiliate links, we may earn a small commission at no extra cost to you. Every little bit helps us keep the lights on!{catalog.products.some(p=>p.affiliate && amazonLink(p.url)) && " As an Amazon Associate I earn from qualifying purchases."}</p>}
      </>}
      <div className="veCards">{categoryGroups(results,catalog.categories).map(([category,items])=>{
        const Icon=Object.hasOwn(icons,category)?icons[category]:ShoppingBag;
        return <section className={"workspacePanel veCategory"+(items.length>1?" veWide":"")} key={category}>
          <header>
            <span className="veIcon"><Icon size={21}/></span>
            <h2>{category}</h2>
            <small>{items.length} {items.length===1?"item":"items"}</small>
            {admin && !reviewing && <button className="secondaryButton" onClick={()=>open("product",{category})}>
              <Plus size={16}/> Add product or guide</button>}
          </header>
          <div className="veItems">{items.map(product=>
          <article key={product.id}>
          {!reviewing && <Listing key={data.listings?.[product.id]?.asOf || product.photo} product={product} listing={data.listings?.[product.id]}/>}
          <header>{!reviewing && product.source==="Guide"
            ? <button className="veSource veOpen" onClick={()=>setGuide(product)} aria-label={"Open buying guide for "+product.name}>Buying guide →</button>
            : <span className="veSource">{reviewing?"Pending":labels[product.source]}</span>}</header>
          <h3>{product.name}</h3><p>{product.notes}</p>
          {product.disclosure && <p><strong>Disclosure</strong> · {product.disclosure}</p>}
          {reviewing?<><small>{product.url}</small><footer>
            <button className="secondaryButton" onClick={()=>open("reject",{submissionId:product.id,name:product.name})}>Decline</button>
            <button className="primaryButton" onClick={()=>open("approve",{...product,submissionId:product.id})}>Review</button></footer></>:<>
            {product.url && <div className="veLink">
              {product.affiliate && <small>We may earn a commission if you buy through this affiliate link, at no extra cost to you.</small>}
              <a href={product.url} target="_blank" rel={product.affiliate?"sponsored noopener noreferrer":"noopener noreferrer"}>{amazonLink(product.url)?"Check price & reviews on Amazon":"View at "+new URL(product.url).hostname} <ArrowUpRight size={16}/></a>
            </div>}
            {admin && <footer><button className="secondaryButton" onClick={()=>open("product",product)}>Edit</button>
              <button className="secondaryButton" onClick={()=>open("remove",product)}>Remove</button></footer>}
          </>}
          </article>
          )}</div>
        </section>
      })}</div>
      {!results.length && <section className="workspacePanel"><h2>{reviewing?"All caught up":"No matching recommendations"}</h2>
        {!reviewing && <button className="secondaryButton" onClick={reset}>Clear filters</button>}</section>}
    </>}
    {guide && <Guide product={guide} edit={admin?()=>{open("product",guide);setGuide(null)}:null} close={()=>setGuide(null)}/>}
    {draft && <Editor draft={draft} categories={catalog.categories} close={()=>setDraft(null)} save={save} saving={saving} error={error}/>}
  </div>;
}
