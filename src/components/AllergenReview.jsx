import React,{useState} from "react";
import {sources,specific,identity,declaration,recipeSources,recipeLabel,warningOptions,suggest,kitchenSources,recipeNotices,stageReview} from "../lib/allergens.mjs";
import "./allergenReview.css";

function Choices({review={},change,explicit=true}) {
  const selected=review.selected || [];
  return <>
    <div className="allergenOptions">
      {sources.map(source=><label key={source}>
        <input type="checkbox" checked={selected.includes(source)}
          onChange={e=>change({...review,none:false,selected:e.target.checked ?
            [...selected,source] : selected.filter(s=>s!==source)})}/>{source}
      </label>)}
    </div>
    {selected.filter(s=>specific[s] || s==="Milk" || s==="Egg").map(s=><label key={s} className="field">
      {specific[s] ? "Specify "+specific[s] : s+" sources (leave blank for "+(s==="Egg"?"chicken":"cow")+" only, otherwise list all animals)"}
      <input className="text-field" maxLength={180} value={review.details?.[s] || ""}
        onChange={e=>change({...review,details:{...review.details,[s]:e.target.value}})}/>
    </label>)}
    {selected.length>0 && !declaration(review) && <p role="alert">Enter each required type or species by name, separated by commas.</p>}
    <label><input type="checkbox" checked={explicit && !!review.none}
      onChange={e=>change({none:e.target.checked,selected:[]})}/> Reviewed · none of these nine identified</label>
  </>;
}

export function PantryAllergens({item,change}) {
  const review=item.allergens?.identity===identity(item)?item.allergens:suggest(item.name);
  return <details className="allergenReview span-two">
    <summary>Major allergens · {declaration(review)?.join(", ") ?? "Review needed"}{review?.none?"None identified":""}</summary>
    <p>Check the supplier label, including subingredients. These selections apply to matching recipes. Review again if the supplier or formula changes.</p>
    <Choices review={review} explicit={item.allergens?.identity===identity(item)} change={value=>change({...value,identity:identity(item)})}/>
  </details>;
}

// Render the same reviewed lines as a PNG for the existing Thermal Printer uploader.
function labelImage(lines) {
  const canvas=document.createElement("canvas");
  const ctx=canvas.getContext("2d");
  canvas.width=1200;
  const font="42px Arial";
  ctx.font=font;
  const wrapped=[];
  for (const text of lines) {
    let line="";
    for (const word of text.split(/\s+/)) {
      if(ctx.measureText(word).width>1120) return null;
      if(ctx.measureText(line+" "+word).width>1120) {
        wrapped.push(line);
        line="";
      }
      line=line?line+" "+word:word;
    }
    wrapped.push(line);
  }
  canvas.height=80+wrapped.length*56;
  ctx.fillStyle="white";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font=font;
  ctx.fillStyle="black";
  wrapped.forEach((line,i)=>ctx.fillText(line,40,80+i*56));
  return canvas.toDataURL("image/png");
}

function ExportLabel({lines,ready,preserved}) {
  const [confirmed,setConfirmed]=useState(false);
  const [error,setError]=useState(false);
  function download(){
    const image=labelImage(lines);
    if(!image) return setError(true);
    const link=document.createElement("a");
    link.href=image;
    link.download="ingredient-label.png";
    link.click();
  }
  return <>
    <label><input type="checkbox" disabled={!ready} checked={confirmed}
      onChange={e=>setConfirmed(e.target.checked)}/> I checked this label against the recipe{preserved?", including any brine ingredients":""}, suppliers and cross-contact risks.</label>
    <button type="button" className="primaryButton" disabled={!ready || !confirmed} onClick={download}>Download PNG</button>
    {error && <p role="alert">Add spaces to long words so the label fits.</p>}
  </>;
}

export function NoticePills({rows,review}) {
  const {allergens,gluten,checkGluten,pending,contact}=recipeNotices(rows,review);
  if(!allergens.length && !gluten && !checkGluten && !pending && !contact.length) return null;
  return <span className="recipeNotices">
    {!!allergens.length && <strong title={allergens.join(", ")} aria-label={"Allergens: "+allergens.join(", ")}>Allergen</strong>}
    {gluten && <strong>Gluten</strong>}
    {checkGluten && <strong className="caution">Check gluten</strong>}
    {!!contact.length && <strong className="caution" title={contact.join(", ")} aria-label={"May contain: "+contact.join(", ")}>May contain</strong>}
    {pending && <strong className="caution">Review</strong>}
  </span>;
}

export function KitchenNotices({recipe,items,preserved}) {
  return <NoticePills rows={kitchenSources(recipe,items,preserved)} review={recipe.labelReview}/>;
}

export function KitchenLabel({recipe,items,preserved,change,reconnect,stage}) {
  return <div className="fullSpan kitchenLabel">
    <AllergenReview recipe={recipe} kitchenRows={kitchenSources(recipe,items,preserved)}
      share={(item,value)=>stage(stageReview(recipe.pantryReviews,item,value))}
      preserved={preserved} pantry={items} reconnect={reconnect} change={change}/>
  </div>;
}

export default function AllergenReview({recipe,plan,starter,pantry,change,kitchenRows,preserved,reconnect,share}) {
  const review=recipe.labelReview || {};
  const rows=kitchenRows ?? recipeSources(recipe,plan,starter,pantry);
  const {pending,names,conflict,ready,lines}=recipeLabel(rows,review);
  const warning=warningOptions(review);
  const [editing,setEditing]=useState("");
  const current=rows.find(r=>r.key===editing);
  const shared=current?.item && !current.blocked;
  const updateReview=value=>shared ? share(current.item,value) : edit({review:value});
  const patch=update=>change({...review,...update});
  function edit(update,key=editing) {
    const items=(review.items || []).filter(entry=>rows.some(r=>r.key===entry.key));
    const entry=items.find(e=>e.key===key);
    patch({items:[...items.filter(e=>e!==entry),{...entry,key,...update}]});
  }
  const missing=rows.filter(r=>!r.grams && !r.blocked);
  return <details className="allergenReview">
    <summary>Allergens &amp; ingredient label · {!rows.length?"Add ingredients":names.join(", ") || "Review label"}{pending?" · "+pending+" to check":""}</summary>
    <div className="labelProof" aria-live="polite">
      {lines.map((line,i)=><div key={i}>{i===0 && (!rows.length || missing.length || rows.some(r=>!r.label)) ?
        "Ingredient order pending":line}</div>)}
    </div>
    {!rows.length && <p>Add ingredients and amounts to the recipe.</p>}
    {preserved && <small>Include brine ingredients by weight in the recipe. Batch estimates and packaging are excluded.</small>}
    {kitchenRows && rows.filter(r=>!r.blocked && (r.countUnit || !r.grams)).map(row=>row.countUnit ?
      <label key={row.key} className="field">Grams per {row.countUnit==="jar"?"jar":"item"} of {row.name} (label only)
        <input type="number" step="any" min="0" value={review.items?.find(e=>e.key===row.key)?.gramsPerUnit ?? ""}
          onChange={e=>edit({gramsPerUnit:e.target.value},row.key)}/>
      </label> : <p key={row.key} role="alert">Enter a positive amount for {row.name}.</p>)}
    {!kitchenRows && !!missing.length && <p role="alert">Add a weight conversion for {missing.map(r=>r.name).join(", ")} to sort the label.</p>}
    {rows.filter(r=>r.missingLink).map(row=>
      <label key={row.key} className="field reconnectIngredient">
        <span>{row.name || "Ingredient"} · Pantry item missing</span>
        <select className="text-field" aria-label={"Reconnect Ingredient · "+row.name} value=""
          disabled={!pantry.length} onChange={e=>{
            if(!e.target.value) return;
            setEditing("");
            reconnect(row.location,e.target.value);
          }}>
          <option value="">{pantry.length?"Reconnect Ingredient…":"Add an item in Pantry first"}</option>
          {pantry.map(item=><option key={item.optionId || item.id} value={item.optionId || item.id}>
            {[item.name,item.supplier || item.source,item.pantrySource].filter(Boolean).join(" · ")}
          </option>)}
        </select>
        <small>Choose a replacement, check its allergens and save the recipe.</small>
      </label>)}
    {rows.filter(r=>!r.missingLink && (!r.names || r.mismatch)).map(row=>
      <div className="labelCheck" key={row.key}>{row.name || "Unnamed ingredient"} · {row.mismatch && "Possible "+row.mismatch+" excluded · "}{row.blocked ||
        (<button type="button" onClick={()=>setEditing(row.key)}>
          {row.mismatch?"Check saved exclusion":"Check allergens"}</button>)}</div>)}
    {rows.some(r=>!r.missingLink) && <select className="text-field labelPicker" aria-label="Edit label ingredient" value={current?.key || ""} onChange={e=>setEditing(e.target.value)}>
      <option value="">Edit an ingredient or allergen…</option>
      {rows.filter(r=>!r.missingLink).map(row=><option key={row.key} value={row.key}>{row.group && row.group+" · "}{row.name || "Unnamed"} — {row.names?.join(", ") || (row.names?"None identified":"Check")}</option>)}
    </select>}
    {current && <div className="labelEditor">
      <label className="field">Label name and subingredients
        <input className="text-field" maxLength={500} placeholder={current.name}
          value={review.items?.find(e=>e.key===editing)?.label ?? current.name}
          onChange={e=>edit({label:e.target.value})}/>
      </label>
      {current.blocked?<p>{current.blocked}</p>:<>
        <small>{shared
          ? "Saving applies allergen changes to every recipe using this pantry item."
          : "This ingredient has no pantry match. Changes apply only to this recipe."}</small>
        <Choices review={current.review} explicit={!!(current.inherited || current.localReview)}
          change={updateReview}/>
        {shared && !current.inherited && current.localReview && current.names &&
          <button type="button" className="secondaryButton" onClick={()=>updateReview(current.localReview)}>
            Use this review for all linked recipes
          </button>}
      </>}
      <button type="button" className="secondaryButton" onClick={()=>setEditing("")}>Done</button>
    </div>}
    {review.ingredients && <details><summary>Previous handwritten list</summary>{review.ingredients}</details>}
    <label><input type="checkbox" checked={!!warning}
      onChange={e=>patch({warning:e.target.checked?[]:null,advisory:""})}/> Add a cross-contact warning</label>
    {warning && <>
      <div className="allergenOptions">
        {[...new Set([...sources,...warning])].map(source=><label key={source}>
          <input type="checkbox" checked={warning.includes(source)}
            onChange={e=>patch({warning:e.target.checked?[...warning,source]:warning.filter(s=>s!==source)})}/>{source}
        </label>)}
      </div>
      <p>Select only risks that remain after precautions.</p>
      {conflict && <p role="alert">Remove sources already declared under Contains.</p>}
    </>}
    <small>Sorted by recipe weight. Verify suggested allergens and add any subingredients.</small>
    <ExportLabel key={JSON.stringify([recipe,rows,lines])} lines={lines} ready={ready} preserved={preserved}/>
  </details>;
}
