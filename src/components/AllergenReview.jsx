import React,{useState} from "react";
import {sources,specific,identity,declaration,recipeSources,labelSummary} from "../lib/allergens.mjs";
import "./allergenReview.css";

function Choices({review={},change}) {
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
    <label><input type="checkbox" checked={!!review.none}
      onChange={e=>change({none:e.target.checked,selected:[]})}/> Reviewed · none of these nine identified</label>
  </>;
}

export function PantryAllergens({item,change}) {
  const review=item.allergens?.identity===identity(item)?item.allergens:undefined;
  return <details className="allergenReview span-two">
    <summary>Major allergens · {declaration(review)?.join(", ") ?? "Review needed"}{review?.none?"None identified":""}</summary>
    <p>Check the supplier label, including subingredients. These selections apply to matching recipes. Review again if the supplier or formula changes.</p>
    <Choices review={review} change={value=>change({...value,identity:identity(item)})}/>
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

function ExportLabel({lines,ready}) {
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
      onChange={e=>setConfirmed(e.target.checked)}/> I verified the ingredients, supplier labels, allergen sources and cross-contact risks for this recipe.</label>
    <button type="button" className="primaryButton" disabled={!ready || !confirmed} onClick={download}>Download ingredient label (PNG)</button>
    {error && <p role="alert">Add spaces to long words so the label fits.</p>}
  </>;
}

export default function AllergenReview({recipe,plan,starter,pantry,change}) {
  const review=recipe.labelReview || {};
  const rows=recipeSources(recipe,plan,starter,pantry);
  const {pending,names,conflict,ready,lines}=labelSummary(rows,review);
  const patch=update=>change({...review,...update});
  function edit(key,value) {
    const items=(review.items || []).filter(entry=>entry.key!==key && rows.some(r=>r.key===entry.key));
    patch({items:[...items,{key,review:value}]});
  }
  return <details className="allergenReview">
    <summary>Allergens &amp; ingredient label · {!rows.length?"Add ingredients":pending?pending+" to review":names.join(", ") || "Review label"}</summary>
    <p>Check every ingredient, including starter mixes, subingredients and toppings. Remove unused rows. Pantry matches use a linked item or a unique exact name. These checks cannot establish that food is allergen-free.</p>
    {rows.map(row=><details key={row.key}>
      <summary>{row.group && row.group+" · "}{row.name || "Unnamed ingredient"} — {row.names ? row.names.join(", ") || "None identified":"Review needed"}</summary>
      {row.blocked?<p role="alert">{row.blocked}</p>:row.inherited?
        <p>From Pantry · {row.item.name} {row.item.source}. Edit this item in Pantry to change its allergens.</p>:
        <Choices review={row.review} change={value=>edit(row.key,value)}/>}
    </details>)}
    <label className="field">Ingredients in descending order by weight
      <textarea className="text-field" rows={3} maxLength={2500} value={review.ingredients || ""} onChange={e=>patch({ingredients:e.target.value})}/>
    </label>
    <p>Include compound ingredients and anything added outside the recipe. Check the order after changing quantities.</p>
    <label className="field">May contain (optional, comma-separated)
      <input className="text-field" maxLength={300} value={review.advisory || ""} onChange={e=>patch({advisory:e.target.value})}/>
    </label>
    <p>Use only for actual cross-contact risks after controls. Declare intentional ingredients separately.</p>
    {conflict && <p role="alert">Remove declared sources from the cross-contact warning.</p>}
    <div className="labelProof" aria-live="polite">
      <strong>{ready?"Review before export":"Incomplete draft"}</strong>
      {lines.map(line=><div key={line}>{line}</div>)}
      {!!pending && <b>Review {pending} {pending===1?"ingredient":"ingredients"} before export.</b>}
    </div>
    {!review.ingredients?.trim() && <p>Add the ingredient list to enable confirmation.</p>}
    <p>Preview · Ingredient panel only. Verify current FDA and local rules, required product details and final print size. Upload the PNG in Thermal Printer or add it to your packaging design.</p>
    <ExportLabel key={JSON.stringify([recipe,rows,lines])} lines={lines} ready={ready}/>
  </details>;
}
