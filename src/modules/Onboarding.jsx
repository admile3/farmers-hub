import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Hammer, Package, Sprout, ClipboardList } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { ProgressCard } from "../components/SetupChecklist.jsx";
import { usePreferences } from "../WorkspacePreferences.jsx";
import { updateAccountProfile } from "../services/accountService.js";
import { trades, goals, recommend, tasks, taskPath } from "../lib/vendorSetup.js";
import "./vendorSetup.css";

const headings = [
  ["Tell us about your stand", "These details are optional. You can update them later in Manage Account."],
  ["What do you sell?", "Choose all that apply. We’ll suggest tools that fit your business."],
  ["What would you like to do first?", "Choose one or more goals. Your first pick sets the starting task."],
  ["Your starting lineup", "Choose where to start. We’ll put up to three tasks on your dashboard. Your plan stays the same."]
];
const extraIcons = { handmade: Hammer, other: Package, production: ClipboardList };

export default function Onboarding({ modules, preview }) {
  const { user, accountProfile, canAccessModule } = useAuth();
  const { values } = usePreferences();
  const navigate = useNavigate();
  const prior = (!preview && accountProfile.workspace?.setup) || {};
  const existing = !preview && accountProfile.onboardingComplete;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(prior.business || "");
  const [zip, setZip] = useState(prior.zip || "");
  const [units, setUnits] = useState(prior.units || "");
  const [currency, setCurrency] = useState(prior.currency || "");
  const [density, setDensity] = useState(preview ? "comfortable" : values.density);
  const [products, setProducts] = useState(prior.products || []);
  const [aims, setAims] = useState(prior.goals || []);
  const [choice, setChoice] = useState("");
  const [replacePins, setReplacePins] = useState(!existing && !values.pins?.length);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showChecklist, setShowChecklist] = useState(false);
  const title = useRef(null);
  const allowed = modules.filter(m => preview || canAccessModule(m.key));
  const byKey = key => modules.find(m => m.key === key);
  const picks = recommend(products, aims, allowed.map(m => m.key)).map(byKey);
  const first = picks.find(m => m.key === choice) || picks[0];
  const exit = existing || preview ? "/account-settings" : "/";

  const steps = first ? [first, ...picks.filter(m => m !== first)].slice(0, 3) : [];

  function move(index) {
    setStep(index);
    setChoice("");
    setError("");
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }

  async function finish(path, skip = false) {
    if (preview || (existing && skip)) {
      navigate(path);
      return;
    }
    setPending(true);
    setError("");
    try {
      const patch = { onboardingComplete: true };
      if (!skip) {
        patch.workspace = {
          setup: { business: name.trim(), zip: zip.trim(), units, currency, products, goals: aims,
            steps: steps.map(m => m.key) },
          setupDismissed: false,
          ...(replacePins && picks.length ? { pins: [first, ...picks.filter(m => m !== first)].map(m => m.path) } : {})
        };
        patch.settings = { dashboardDensity: density };
      }
      await updateAccountProfile(user.uid, patch);
      // Reload the saved profile and pins before the destination access gate runs.
      window.location.replace(path);
    } catch {
      setError("We couldn’t confirm your setup. Check your connection and try again.");
      setPending(false);
    }
  }

  function options(items, selected, setSelected) {
    return <div className="setupOptions">
      {items.map(([key, label]) => {
        const Icon = extraIcons[key] || byKey(key)?.icon || Package;
        const active = selected.includes(key);
        return <button key={key} type="button" aria-pressed={active}
          onClick={() => setSelected(active ? selected.filter(id => id !== key) : [...selected, key])}>
          <Icon size={22}/>{label}{active && <Check size={17}/>}
        </button>;
      })}
    </div>;
  }

  if (preview && showChecklist) return <div className="vendorSetup">
    <p className="eyebrow">Admin preview · No changes saved</p>
    <h1>Welcome, {name.trim() || "Garden Stand"}</h1>
    <p>This is how the checklist will look on the dashboard. These links open sample tours. New users go to their own tools.</p>
    <ProgressCard selected={steps} done={[]} Link={Link} preview />
    <div className="setupActions">
      <button className="secondaryButton" onClick={() => setShowChecklist(false)}>Back to recommendations</button>
      <Link className="secondaryButton" to="/account-settings">Exit preview</Link>
    </div>
  </div>;

  return <div className="vendorSetup">
    <div className="setupRow">
      <strong><Sprout size={22}/> {preview ? "Admin preview · Nothing will be saved" : "Market Vendor Toolkit"}</strong>
      <button className="textButton" disabled={pending} onClick={() => finish(exit, true)}>
        {preview ? "Exit preview" : existing ? "Cancel" : "Skip setup"}
      </button>
    </div>
    <section className="workspacePanel">
      <div className="setupRail">{["Business","Products","Goals","Toolkit"].map((label, i) =>
        <span key={label} data-active={i <= step} aria-current={i === step ? "step" : undefined}>{label}</span>)}</div>
      <p className="eyebrow">Step {step + 1} of 4</p>
      <h1 ref={title} tabIndex={-1}>{headings[step][0]}</h1>
      <p>{headings[step][1]}</p>
      <form onSubmit={e => {
        e.preventDefault();
        if (pending) return;
        if (step < 3) move(step + 1);
        else if (preview) { setShowChecklist(true); window.scrollTo(0, 0); }
        else finish(first ? taskPath(first) : "/");
      }}>
        {step === 0 && <div className="setupFields">
          <label>Business name<input value={name} maxLength={80} autoComplete="organization" placeholder="Willow Creek Farm" onChange={e => setName(e.target.value)}/></label>
          <label>ZIP or postal code<input value={zip} maxLength={12} autoComplete="postal-code" placeholder="Postal code" onChange={e => setZip(e.target.value)}/></label>
          <label>Preferred measurements<select value={units} onChange={e => setUnits(e.target.value)}>
            <option value="">No preference</option><option>US customary</option><option>Metric</option><option>Both</option>
          </select></label>
          <label>Preferred currency<select value={currency} onChange={e => setCurrency(e.target.value)}>
            <option value="">No preference</option>{["USD","CAD","GBP","EUR","AUD","Other"].map(c => <option key={c}>{c}</option>)}
          </select></label>
          <small>Saved for your profile only. Tools keep their original units and currency.</small>
          <label>Workspace spacing<select value={density} onChange={e => setDensity(e.target.value)}>
            <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
          </select></label>
        </div>}
        {step === 1 && options(trades, products, setProducts)}
        {step === 2 && options(goals, aims, setAims)}
        {step === 3 && <>
          <div className="setupOptions">
            {picks.map(({key, title, icon:Icon}) => <button type="button" key={key} aria-pressed={first.key === key} onClick={() => setChoice(key)}>
              <Icon size={22}/><span>{title}<small>{tasks[key][0]}</small></span>{first.key === key && <Check size={17}/>}
            </button>)}
          </div>
          {first && <>
            <div className="setupHint"><strong>{tasks[first.key][0]}</strong><p>{tasks[first.key][2]}</p></div>
            <label className="setupPins"><input type="checkbox" checked={replacePins} onChange={e => setReplacePins(e.target.checked)}/>
              {existing || (!preview && values.pins?.length) ? "Replace my dashboard favorites with these tools" : "Pin these tools to my dashboard"}
            </label>
          </>}
          {!first && <p>You can choose your favorite tools from the dashboard.</p>}
          {preview && first && <Link className="textButton" to={"/welcome"+first.path}>View the {first.title} demo</Link>}
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="setupActions">
          {step > 0 && <button type="button" className="secondaryButton" disabled={pending} onClick={() => move(step-1)}><ArrowLeft size={16}/> Back</button>}
          {step === 3 && !preview && first && <button type="button" className="textButton" disabled={pending} onClick={() => finish("/")}>Save and go to dashboard</button>}
          <button type="submit" className="primaryButton" disabled={pending}>
            {pending ? "Saving…" : step < 3 ? "Continue" : preview ? "Preview checklist" : first ? tasks[first.key][0] : "Save setup"} <ArrowRight size={16}/>
          </button>
        </div>
      </form>
    </section>
    {!existing && !preview && <p>Prefer to explore first? <Link to="/welcome#tools">Browse sample tours</Link></p>}
  </div>;
}
