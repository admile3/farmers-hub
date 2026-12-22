import { useState, useEffect } from "react";
import { Check, ArrowUpRight, Sprout } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import catalog from "../catalog.mjs";
import { pricingPlans } from "../lib/trialSummary.mjs";
import "./planManager.css";

const capacity = { basic: 2, growth: 4, pro: catalog.length };
const examples = { basic: ["sales","orders"], growth: ["sales","orders","pricing","inventory"], pro: "all" };
export function planAction(access) {
  if (access.status !== "active") return "Choose a plan";
  if (Array.isArray(access.allowedModules) && access.allowedModules.length < capacity[access.plan] && access.plan !== "pro")
    return "Choose remaining tools";
  return access.plan === "basic" ? "Upgrade to Growth or Pro" : "Change plan";
}

export function UpgradeDemo() {
  const [state,setState] = useState({plan:"basic", tools:examples.basic});
  return <>
    <div className="upgradeDemo">
      <strong>Admin preview · No billing or account changes</strong>
      <div>{pricingPlans.map(p => <button key={p.plan} className="secondaryButton" aria-pressed={state.plan === p.plan}
        onClick={() => setState({plan:p.plan,tools:examples[p.plan]})}>{p.eyebrow}</button>)}</div>
    </div>
    <PlanManager key={state.plan+String(state.tools)} demo={state} simulate={setState}/>
  </>;
}

export default function PlanManager({demo, simulate}) {
  const {user,accessStatus,refreshAccountProfile} = useAuth();
  const navigate = useNavigate();
  const plan = demo?.plan || accessStatus.plan;
  const allowed = demo?.tools || accessStatus.allowedModules;
  const current = pricingPlans.find(p=>p.plan===plan);
  const included = catalog.filter(t=>allowed==="all" || allowed?.includes(t.key));
  const missing = plan === "pro" ? 0 : capacity[plan] - included.length;
  const [picked,setPicked] = useState([]);
  const [review,setReview] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const options = pricingPlans.filter(p=>capacity[p.plan]>capacity[plan]);
  const disabled = !demo && location.hostname !== "marketvendortoolkit.com" && location.hostname !== "www.marketvendortoolkit.com";
  const chosen = [...included.map(t=>t.key),...picked];
  async function submit(target) {
    if (busy || disabled) return;
    if (demo) {
      simulate({plan:target || plan, tools:target==="pro" ? "all" : chosen});
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/create-billing-portal-session",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+await user.getIdToken()},
        body:JSON.stringify(target ? {action:"upgrade",target} : {action:"complete",modules:chosen})
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Please try again."); return; }
      if (target && data.url) { window.location.assign(data.url); return; }
      if (!data.saved) throw new Error();
      const updated = await refreshAccountProfile({background:true});
      if (!updated) { setError("Your tools were saved. Reload to update your workspace."); return; }
      navigate("/",{replace:true});
    } catch {
      setError("We couldn’t confirm the change. Check Account Settings before trying again.");
    } finally { setBusy(false); }
  }
  return <section className="planManager">
    <div className="workspacePanel planCurrent">
      <div className="eyebrow"><Sprout size={18}/> Current subscription</div>
      <h2>{current?.eyebrow || "Your plan"} <span>{current?.price}</span></h2>
      {plan==="pro" ? <p>All {catalog.length} tools are included.</p> :
        <div className="planIncluded">{included.map(t=><span key={t.key}><Check size={15}/>{t.title}</span>)}</div>}
      {!demo && <Link className="secondaryButton" to="/account-settings">Account settings &amp; billing</Link>}
    </div>
    {disabled && <p>Plan changes are disabled on this preview.</p>}
    {missing>0 && <div className="workspacePanel planSlots">
      <h3>Choose {missing} more {missing===1?"tool":"tools"}</h3>
      <p>Your current tools stay in your plan. These additional tools are already included in your monthly price.</p>
      <strong aria-live="polite">{picked.length} of {missing} selected</strong>
      <div className="slotGrid">{catalog.filter(t=>!chosen.slice(0,included.length).includes(t.key)).map(t=>{
        const selected = picked.includes(t.key);
        return <button className="secondaryButton" key={t.key} aria-pressed={selected} disabled={busy || review || (!selected && picked.length>=missing)}
          onClick={()=>setPicked(selected ? picked.filter(key=>key!==t.key) : [...picked,t.key])}>
          {selected && <Check size={16}/>}{t.title}</button>;
      })}</div>
      {review && <p role="status">Add {catalog.filter(t=>picked.includes(t.key)).map(t=>t.title).join(", ")}? Once saved, these selections can’t be swapped here.</p>}
      {review && <button className="secondaryButton" disabled={busy} onClick={()=>setReview(false)}>Edit choices</button>}
      <button className="primaryButton" disabled={disabled || busy || picked.length!==missing}
        onClick={()=>review ? submit() : setReview(true)}>{busy ? "Saving…" : review ? "Confirm tools" : "Review choices"}</button>
    </div>}
    {plan!=="basic" && <Downgrade {...{plan,included,user,demo,simulate,disabled}}/>}
    {options.length>0 && <>
      <h2>Upgrade your plan</h2>
      <div className="upgradeOptions">{options.map(p=><div key={p.plan} className="workspacePanel">
        <h3>{p.eyebrow} <span>{p.price}</span></h3>
        <p>{p.plan==="pro" ? "Unlock all "+catalog.length+" tools and keep your saved work." :
          "Keep your current tools and choose the rest after confirmation, for four tools in total."}</p>
        <button className="primaryButton" disabled={disabled || busy} onClick={()=>submit(p.plan)}>
          {demo ? "Simulate" : "Review"} {p.eyebrow} {demo ? "upgrade" : "in Stripe"} <ArrowUpRight size={16}/>
        </button>
      </div>)}</div>
      <p>Stripe shows any amount due before you confirm. Your existing subscription will be updated.</p>
    </>}
    {error && <p role="alert">{error}</p>}
    {!demo && <Link to="/">Back to dashboard</Link>}
  </section>;
}

async function billingRequest(user, payload) {
  const response = await fetch("/api/create-billing-portal-session", {
    method:"POST",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+await user.getIdToken()},
    body:JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}

function Downgrade({plan,included,user,demo,simulate,disabled}) {
  const [change,setChange] = useState(null);
  const [picked,setPicked] = useState([]);
  const [busy,setBusy] = useState(!demo && !disabled);
  const [error,setError] = useState("");
  useEffect(()=>{
    if (demo || disabled) return;
    let active = true;
    billingRequest(user,{action:"schedule"}).then(({change})=>{
      if (!active) return;
      setChange(change);
      setPicked(change?.tools || []);
    }).catch(e=>{if(active) setError(e.message);})
      .finally(()=>{if(active) setBusy(false);});
    return ()=>{active=false;};
  },[user,demo,disabled]);

  const next = pricingPlans.find(p=>p.plan===change?.target);
  const count = capacity[next?.plan];
  const saved = change?.tools.length === count && !!next && picked.length === count &&
    picked.every(k=>change.tools.includes(k));
  const pool = included.length >= count ? included : catalog;
  async function submitChange() {
    setBusy(true);
    setError("");
    try {
      if (!change) {
        const {url} = await billingRequest(user,{});
        window.location.assign(url);
        return;
      }
      if (!demo) await billingRequest(user,{action:"retain",change,modules:picked});
      setChange({...change,tools:picked});
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <div className="workspacePanel">
    {next ? <>
      <div className="eyebrow">Scheduled change</div>
      <h3>{next.eyebrow} starting {new Date(change.start*1000).toLocaleDateString(undefined,{dateStyle:"medium"})}</h3>
      <p>Keep your current access until then. Choose {count} tools for {next.eyebrow}. Your work in other tools stays saved.</p>
      <strong aria-live="polite">{picked.length} of {count} selected</strong>
      <div className="slotGrid">{pool.map(t=>{
        const on = picked.includes(t.key);
        return <button key={t.key} className="secondaryButton" aria-pressed={on}
          disabled={busy || (!on && picked.length>=count)}
          onClick={()=>setPicked(on ? picked.filter(k=>k!==t.key) : [...picked,t.key])}>
          {on && <Check size={16}/>}{t.title}</button>;
      })}</div>
      <button className="primaryButton" disabled={busy || saved || picked.length!==count}
        onClick={submitChange}>Save renewal choices</button>
      <p role="status">{saved ? "Choices saved. You can edit them until the change takes effect." :
        "Without saved choices, you’ll need to pick your tools when the new plan starts."}</p>
      {demo && <div className="planIncluded">
        <button className="secondaryButton" onClick={()=>{setChange(null);setPicked([]);}}>Simulate cancellation of change</button>
        <button className="secondaryButton" onClick={()=>simulate({plan:change.target,tools:change.tools})}>Simulate renewal</button>
      </div>}
    </> : <>
      <h3>Switch to a smaller plan</h3>
      <p>Check the effective date in Stripe before confirming. To keep your current access through this billing period, only confirm a change scheduled for renewal. Return here to choose your tools.</p>
      {demo ? pricingPlans.filter(p=>capacity[p.plan]<capacity[plan]).map(p=>
        <button key={p.plan} className="secondaryButton" onClick={()=>setChange({
          target:p.plan, start:Math.floor(Date.now()/1000)+7*86400,tools:[]
        })}>Simulate {p.eyebrow} downgrade</button>) :
        <button className="secondaryButton" disabled={disabled || busy} onClick={submitChange}>Review plans in Stripe</button>}
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
