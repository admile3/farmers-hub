import {preferments,methods,guidance} from "../lib/preferments.mjs";
import React,{useState,useRef} from "react";
import {GripVertical,ArrowUp,ArrowDown,Copy,Trash2,Plus,MoreHorizontal,Link2,ChevronDown} from "lucide-react";
import BakingMeasure from "./BakingMeasure";
import {blocks,newStep,ingredient,cloneStep,moveStep,customPreferment,customMethod,methodGuide} from "../lib/customRecipe.mjs";
import {formatMoney,formatNumber} from "../lib/bakingCalculations.mjs";
import "./customRecipe.css";

function Action({title,children,...props}) {
  return <button type="button" className="customAction" aria-label={title} title={title} {...props}>{children}</button>;
}
function Insert({label,add}) {
  return <select aria-label={label} value="" onChange={e=>add(newStep(e.target.value))}>
    <option value="" disabled>{label}</option>
    {Object.keys(blocks).map(name=><option key={name}>{name}</option>)}
  </select>;
}
// A grid mirror sizes this cell to its contents, including long names on phones.
function SheetName({value,placeholder,onChange,...props}) {
  return <div className={"sheetName "+props.className+"Cell"}>
    <span aria-hidden="true">{value||placeholder} </span>
    <textarea {...props} rows={1} placeholder={placeholder} value={value}
      onKeyDown={e=>{
        if(e.key==="Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if(e.currentTarget.classList.contains("stepTitle")) e.currentTarget.blur();
        }
      }}
      onChange={e=>onChange(e.target.value.replace(/[\r\n]+/g," "))}/>
  </div>;
}
function Ingredients({rows,update,pantry,stepName}) {
  const [expanded,setExpanded]=useState(null);
  const sheet=useRef(null);
  function addRow() {
    const fresh=ingredient();
    update([...rows,fresh]);
    requestAnimationFrame(()=>sheet.current?.querySelectorAll(".ingredientName")[rows.length]?.focus());
  }
  // Enter follows the current column. Tab keeps native left-to-right navigation.
  function advance(e,index) {
    if(e.target.tagName==="BUTTON" || e.key!=="Enter" || e.nativeEvent.isComposing || e.target.closest("dialog")) return;
    const selector=e.target.matches(".ingredientName")?".ingredientName":
      e.target.matches(".input-wrap input")?".input-wrap input":null;
    if(!selector || e.target.getAttribute("aria-invalid")==="true") return;
    e.preventDefault();
    const next=sheet.current.querySelectorAll(selector)[index+1];
    if(next) next.focus();
    else sheet.current.querySelector(".addRow").focus();
  }
  return <div className="ingredientSheet" ref={sheet} role="group" aria-label={stepName+" ingredients"}>
    <div className="ingredientHead" aria-hidden="true">
      <span>Ingredient</span><span>Amount</span><span>Unit</span>
    </div>
    {rows.map((row,i)=>{
      const item=pantry.find(p=>p.id===row.pantryItemId);
      const patch=changes=>update(rows.map(r=>r===row?{...r,...changes}:r));
      const linked=!!row.pantryItemId;
      const shown=expanded===row.id;
      const description=stepName+", row "+(i+1);
      const display=linked ? item?.name || row.name || "Missing item" : row.name;
      const toggle=()=>setExpanded(shown?null:row.id);
      return <div key={row.id} className="ingredientRecord">
        <div className="ingredientLine" onKeyDown={e=>advance(e,i)}>
          {linked ?
            <button type="button" className="ingredientName linkedItem" title={display}
              aria-expanded={shown} aria-label={description+", pantry item "+display} onClick={toggle}>
              <Link2 size={14}/><span>{display}</span>
            </button> :
            <SheetName className="ingredientName" aria-label={description+" ingredient name"} placeholder="Name"
              value={row.name} onChange={name=>patch({name,
                measure:row.measure?.amount!=null?{...row.measure,factors:{}}:null})}/>}
          <BakingMeasure label={description+" batch amount"} value={row.grams} onChange={grams=>patch({grams})}
            measure={{optional:true,factors:item?.conversions,...row.measure,subject:row.name||"Ingredient "+(i+1),
              save:(measure,grams=row.grams)=>patch({measure,grams})}}/>
          <Action title={description+" pantry and row options"} aria-expanded={shown} onClick={toggle}>
            <MoreHorizontal size={19}/>
          </Action>
        </div>
        {linked && !item && <small role="alert">Pantry item missing. Choose a replacement in row options.</small>}
        {shown && <div className="ingredientOptions">
          <label>Pantry link
            <select aria-label={description+" pantry link"} value={row.pantryItemId||""} onChange={e=>{
              const p=pantry.find(p=>p.id===e.target.value);
              patch({pantryItemId:e.target.value,name:p?.name||row.name,
                measure:row.measure?.amount!=null?{...row.measure,factors:{}}:null});
            }}>
              <option value="">Enter by name</option>
              {linked && !item && <option value={row.pantryItemId}>{row.name} (missing)</option>}
              {pantry.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button type="button" className="removeRow" onClick={()=>{
            setExpanded(null);
            update(rows.filter(r=>r!==row));
            requestAnimationFrame(()=>sheet.current?.querySelector(".addRow")?.focus());
          }}><Trash2 size={15}/> Remove</button>
        </div>}
      </div>;
    })}
    <button type="button" className="addRow" onClick={addRow}><Plus size={15}/> Add ingredient</button>
  </div>;
}

export default function CustomRecipe({recipe,change,pantry,plan,cost,duplicate,remove,saveTemplate}) {
  const {steps,yieldCount}=recipe;
  const skipped=steps.flatMap(s=>s.rows||[]).filter(r=>r.measure?.amount!=null);
  const drag=useRef(null);
  const [openStep,setOpenStep]=useState(null);
  const [over,setOver]=useState(null);
  const [notice,announce]=useState("");
  const [template,setTemplate]=useState("");
  function insert(index,step) {
    change({steps:[...steps.slice(0,index),step,...steps.slice(index)]});
    announce("Added "+step.title+" at position "+(index+1));
  }
  function move(from,to) {
    if(from===null || from===to) return;
    change({steps:moveStep(steps,from,to)});
    announce("Moved "+steps[from].title+" to position "+(to+1));
  }
  return <div className="card customRecipe recipeSheet">
    <header><div><div className="eyebrow">Custom recipe</div><h2>Build your recipe</h2></div>
      <div className="button-row"><button className="secondaryButton" onClick={duplicate}>Duplicate</button>
        <Action title="Delete custom recipe" onClick={remove}><Trash2 size={16}/></Action></div>
    </header>
    <div className="customBasics">
      <label>Recipe name<input value={recipe.name} onChange={e=>change({name:e.target.value})}/></label>
      <label>Makes<input type="number" min="1" value={yieldCount} onFocus={e=>e.target.select()}
        onChange={e=>change({yieldCount:Math.max(1,Math.floor(Number(e.target.value)||1))})}/></label>
      <label>Unit label<input value={recipe.unitsLabel} placeholder="cookies" onChange={e=>change({unitsLabel:e.target.value})}/></label>
    </div>
    <div className="customStats">
      <span>{skipped.length?"Known weight":"Batch weight"} <b>{formatNumber(plan.doughWeight*yieldCount,2)} g</b></span>
      <span>Batch cost <b>{cost.rows.some(r=>r.pantryItem?.costPerGram)?formatMoney(cost.totalCost*yieldCount):"—"}</b></span>
      <span>Per unit <b>{cost.rows.some(r=>r.pantryItem?.costPerGram)?formatMoney(cost.costPerUnit):"—"}</b></span>
    </div>
    {skipped.length>0 && <small role="status">Excluded from weight, cost and pantry deductions: {skipped.map(r=>r.name||"Unnamed ingredient").join(", ")}. These amounts still scale on the production sheet.</small>}
    {cost.rows.some(row=>!row.pantryItem?.costPerGram) && <small>Partial cost. Check pantry prices for {cost.rows.filter(r=>!r.pantryItem?.costPerGram).map(r=>r.name||"unnamed ingredient").join(", ")}.</small>}
    <div className="customStepFields">
      <label>Mixing Method
        <select value={recipe.mixingMethod||"straight"} onChange={e=>{
          const next=e.target.value;
          if(next==="straight" && steps.some(s=>s.methodRole) &&
            !window.confirm("Remove the method preparation and rest, including their notes? Other steps will stay.")) return;
          change(customMethod(recipe,next));
        }}>
          {Object.entries(methods).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <label>Preferment Type
        <select value={recipe.prefermentType||"none"} onChange={e=>{
          const next=e.target.value;
          if(next==="none" && !window.confirm("Remove the preferment mix and fermentation steps, including their notes? Ingredients will stay as regular recipe ingredients."))return;
          change(customPreferment(recipe,next));
        }}>
          {Object.entries(preferments).map(([key,name])=><option key={key} value={key}>{key === "sponge" ? "Sponge & Dough" : name}</option>)}
        </select>
      </label>
    </div>
    {guidance[recipe.prefermentType] && <small>Enter each amount once. Deduct preferment ingredients from final additions.</small>}
    <details className="sheetHelp">
      <summary>Batch amounts, pantry links &amp; timing</summary>
      <p>Enter amounts for one whole batch. Use the three dots beside an ingredient to link it to the pantry or remove it. Press Enter to move down a column.</p>
      {guidance[recipe.prefermentType] && <p>{guidance[recipe.prefermentType]} Enter each amount only once. Subtract amounts used in the preferment from final additions. Review ingredients and times when switching types.</p>}
      {methodGuide(recipe) && <p>{methodGuide(recipe)}</p>}
      <p>Adjust the suggested times to match your recipe. Open the arrow beside a step for notes and controls.</p>
    </details>
    <header><h3>Recipe steps</h3><Insert label="Add step" add={s=>insert(steps.length,s)}/></header>
    {!steps.length && <div className="customEmpty">Choose Add step to enter only the ingredients and steps you use, in your own units.</div>}
    <div className="customLive" role="status">{notice}</div>
    <div className="stepSheet">
    {steps.map((step,i)=>{
      const expanded=openStep===step.id;
      const timed=!["list","note"].includes(step.resource);
      const stepLabel="Step "+(i+1)+" "+step.kind;
      const toggleStep=()=>setOpenStep(expanded?null:step.id);
      const patch=changes=>change({steps:steps.map(s=>s===step?{...s,...changes}:s)});
      return <article key={step.id} className={over===i?"dropHere":""}
        onDragOver={e=>{if(drag.current!==null){e.preventDefault();setOver(i);}}}
        onDrop={e=>{if(drag.current===null)return;e.preventDefault();move(drag.current,i);drag.current=null;setOver(null);}}>
        <div className={"stepCells"+(timed?" timed":"")+(step.rows?" groupTitle":"")}>
          <span draggable className="customGrip" title={stepLabel+" · Drag to reorder"} onDragStart={e=>{
            drag.current=i;e.dataTransfer.setData("text/plain",step.id);e.dataTransfer.effectAllowed="move";
          }} onDragEnd={()=>{drag.current=null;setOver(null);}}><GripVertical size={15}/>{i+1}</span>
          <SheetName className="stepTitle" aria-label={stepLabel+" name"} placeholder={step.kind} title={step.title}
            value={step.title} onChange={title=>patch({title})}/>
          {timed && <BakingMeasure label={stepLabel+" duration"} value={step.minutes}
            measure={{unit:"min",base:"min",...step.timeUnit,save:timeUnit=>patch({timeUnit})}} onChange={minutes=>patch({minutes})}/>}
          <Action title={stepLabel+" notes and options"} onClick={toggleStep} aria-expanded={expanded}>
            <ChevronDown size={18}/>
          </Action>
        </div>
        {step.resource==="oven" && <div className="ovenRow"><span>Oven temperature</span>
          <BakingMeasure label={stepLabel+" temperature"} value={step.temp}
            measure={{unit:"°F",base:"°F",...step.tempUnit,save:tempUnit=>patch({tempUnit})}} onChange={temp=>patch({temp})}/>
        </div>}
        {step.rows && <Ingredients stepName={step.title||stepLabel} rows={step.rows} update={rows=>patch({rows})} pantry={pantry}/>}
        {!expanded && step.instructions && <button type="button" className="notePreview" onClick={toggleStep}>
          {step.instructions}</button>}
        {expanded && <div className="stepDetails">
          <strong>{step.kind} · Step {i+1}</strong>
          <label>Instructions or notes<textarea aria-label={"Instructions for step "+(i+1)} rows={2}
            value={step.instructions} onChange={e=>patch({instructions:e.target.value})}/></label>
        {step.resource==="oven" && steps.find(s=>s.resource==="oven")===step && <details>
          <summary>Oven capacity &amp; pan (optional)</summary>
          <p>How many {recipe.unitsLabel||"pieces"} fit at once? The planner schedules another oven load for any extras. Applies to all baking steps.</p>
          <div className="customStepFields">
            <label>Pieces per oven load<input type="number" min="1" value={recipe.ovenCapacityUnits||""} placeholder={String(yieldCount)}
              onChange={e=>change({ovenCapacityUnits:Math.max(0,Math.floor(Number(e.target.value)))})}/></label>
            <label>Pan or vessel<input value={recipe.vesselType} onChange={e=>change({vesselType:e.target.value})}/></label>
          </div>
        </details>}
          <div className="customTools">
            <Action title={"Move step "+(i+1)+" up"} disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp size={16}/></Action>
            <Action title={"Move step "+(i+1)+" down"} disabled={i===steps.length-1} onClick={()=>move(i,i+1)}><ArrowDown size={16}/></Action>
            <Action title={"Duplicate step "+(i+1)} onClick={()=>{
              const copy=cloneStep(step);
              delete copy.prefermentRole;
              delete copy.methodRole;
              delete copy.retainedPreferment;
              insert(i+1,copy);
            }}><Copy size={16}/></Action>
            {step.prefermentRole || step.methodRole ?
              <small>{step.methodRole?"Choose Straight Mix to remove the method steps.":"Choose None under Preferment Type to remove the preferment steps."}</small> :
            <Action title={"Remove step "+(i+1)} onClick={()=>{
              if(window.confirm("Remove "+step.title+" and its contents?")) change({steps:steps.filter(s=>s!==step)});
            }}><Trash2 size={16}/></Action>}
          </div>
          <div className="insertControls">
            {i===0 && <Insert label="Insert before step 1" add={s=>insert(0,s)}/>}
            <Insert label={"Insert after step "+(i+1)} add={s=>insert(i+1,s)}/>
          </div>
        </div>}
      </article>;
    })}
    </div>
    <div className="directorySettings">
      <label className="directoryChoice"><input type="checkbox" checked={recipe.listInProductDirectory} onChange={e=>change({listInProductDirectory:e.target.checked})}/> List this recipe in the Product Directory</label>
      {recipe.listInProductDirectory && <label>Product category<input value={recipe.category} onChange={e=>change({category:e.target.value})}/></label>}
    </div>
    {steps.some(s=>s.resource==="mixer") && <small>Mixing batches use the mixer capacity in Baking Planner settings and the known ingredient weight.</small>}
    {!!steps.length && <details><summary>Save as a reusable template</summary>
      <p>Includes steps, ingredients and yield. Use Save Changes to keep templates in your account.</p>
      <label>Template name<input value={template} onChange={e=>setTemplate(e.target.value)}/></label>
      <button className="secondaryButton" disabled={!template.trim()} onClick={()=>{saveTemplate(template.trim());announce("Template saved to this draft.");setTemplate("");}}>Save template</button>
    </details>}
  </div>;
}
