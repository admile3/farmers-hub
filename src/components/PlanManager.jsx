import { useState } from "react";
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
  return access.plan === "basic" ? "Upgrade to Growth or Pro" : access.plan === "growth" ? "Upgrade to Pro" : "";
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
  const disabled = !demo && location.hostname !== "marketvendortoolkit.com";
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
