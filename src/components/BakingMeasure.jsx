import "./bakingMeasure.css";
import React, {useRef,useState} from "react";
import {weights,volumes,counts,basis,ratio,gramsPer,fieldAmount,storedAmount,scales,quantity} from "../lib/measurements.mjs";

function options(units) {
  return units.map(u=><option key={u} value={u}>{u}</option>);
}

export default function BakingMeasure({label,value,onChange,walk,measure}) {
  const {unit="g",factors={},save,subject=label,custom="",base="g"}=measure;
  const dialog=useRef(null);
  const original=useRef(value);
  const [draft,setDraft]=useState(null);
  const [target,setTarget]=useState("g");
  const [weight,setWeight]=useState("");
  const [name,setName]=useState(custom);
  const simple=scales[base];
  const scale=simple?1:gramsPer(unit,factors);
  const shown=fieldAmount(value,base,unit,factors);
  const key=basis(target);
  const factor=quantity(weight);
  const valid=factor>0 && factor/ratio(target)>0 && Number.isFinite(factor/ratio(target)) && (target!=="custom" || name.trim());
  function choose(next,edit=false) {
    setDraft(null);
    if(simple) return save({unit:next});
    if(!edit && (next!=="custom" || custom) && gramsPer(next,factors)) return save({unit:next,factors,custom});
    setTarget(next);
    setName(custom);
    setWeight(String(next==="custom" && !custom ? "" : gramsPer(next,factors) || ""));
    dialog.current.showModal();
  }
  function apply(e) {
    e.preventDefault();
    if(!valid) return;
    save({unit:target,factors:{...factors,[key]:factor/ratio(target)},custom:name.trim()});
    dialog.current.close();
  }
  const invalid=draft!==null && storedAmount(draft,base,unit,factors)===null;
  return <div data-walk={walk} className="field bakingMeasure">
    <span>{label}</span>
    <div className="input-wrap">
      <input type="text" aria-label={label} readOnly={!onChange}
        value={draft??shown} aria-invalid={invalid}
        onFocus={e=>{original.current=value; e.target.select();}}
        onChange={e=>{
          const raw=e.target.value;
          setDraft(raw);
          const converted=storedAmount(raw,base,unit,factors);
          if(converted!==null) onChange(converted);
        }}
        onBlur={e=>{
          if(invalid) {
            if(value!==original.current) onChange(original.current);
            e.target.setCustomValidity("Use a decimal or fraction, such as 1 1/2. The previous amount was kept.");
            e.target.reportValidity();
            e.target.setCustomValidity("");
          }
          setDraft(null);
        }}/>
      <select aria-label={subject+" unit"} value={unit} onChange={e=>choose(e.target.value)}>
        {simple?options(Object.keys(simple)):<><optgroup label="Weight">{options(Object.keys(weights))}</optgroup>
        <optgroup label="US volume and metric">{options(Object.keys(volumes))}</optgroup>
        <optgroup label="Quantity">{options(counts.slice(0,-1))}<option value="custom">{custom||"Other…"}</option></optgroup></>}
      </select>
    </div>
    {invalid && <small role="alert">Enter a decimal or fraction like 1 1/2.</small>}
    {!simple && basis(unit)!=="g" && <button type="button" className="measureFactor" onClick={()=>choose(unit,true)}>
      1 {unit==="custom"?custom:unit} = {Number(scale.toPrecision(8))} g · Edit
    </button>}
    <dialog ref={dialog} aria-label="Conversion weight">
      <form onSubmit={apply}>
        <h3>Set a conversion for {subject}</h3>
        <p>Use the weight for this specific ingredient or mixture. Changing the conversion keeps the saved weight.</p>
        {target==="custom" && <label>Unit name<input value={name} maxLength={24} onChange={e=>setName(e.target.value)}/></label>}
        <label>Grams in 1 {target==="custom"?name||"unit":target}
          <input value={weight} placeholder="Enter grams" onChange={e=>setWeight(e.target.value)}/>
        </label>
        <div className="button-row">
          <button type="button" className="secondaryButton" onClick={()=>dialog.current.close()}>Cancel</button>
          <button type="submit" className="primaryButton" disabled={!valid}>Use conversion</button>
        </div>
      </form>
    </dialog>
  </div>;
}
