import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sprout } from "lucide-react";
import { useAuth } from "../AuthContext";
import { summarize, pricingPlans } from "../lib/trialSummary.mjs";
import "./trialActivity.css";

// Reuse counts between the summary and plan picker. Never persist records or
// selections in browser storage, URLs or analytics.
const recent = new WeakMap();
export function loadTrialSummary(user) {
  const prior = recent.get(user);
  if (prior && prior.until > Date.now()) return prior.request;
  const controller = new AbortController();
  const request = Promise.race([
    (async () => {
      const token = await user.getIdToken();
      const response = await fetch("/api/trial-summary", {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal, cache: "no-store"
      });
      if (!response.ok) throw new Error("Activity unavailable");
      return summarize((await response.json()).rows);
    })(),
    new Promise((_, reject) => controller.signal.addEventListener("abort", () => reject(new Error("Timed out"))))
  ]);
  const timer = setTimeout(() => controller.abort(), 8000);
  recent.set(user, { request, until: Date.now() + 180000 });
  request.then(() => clearTimeout(timer), () => { clearTimeout(timer); recent.delete(user); });
  return request;
}

export function TrialActivity({ children, preview = false }) {
  const { user, accountProfile, isExpired, isTrial, isAdmin } = useAuth();
  const enabled = user && (preview ? isAdmin : (isExpired || isTrial) && accountProfile?.subscriptionStatus === "trial" && !accountProfile.stripeSubscriptionId);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    loadTrialSummary(user).then(summary => {
      if (current) setResult({user, summary});
    }, () => {
      if (current) setResult({user, failed:true});
    });
    return () => { current = false; };
  }, [user, enabled]);
  if (!enabled) return children(null);
  if (result?.user !== user) return <div role="status" className="workspacePanel trialLoading">Checking your saved work…</div>;
  return <>
    {preview && <p className="trialPreviewNote">Admin preview · Your saved records · Checkout disabled</p>}
    {result.failed && <p role="status">We couldn’t load your activity. You can still choose any plan.</p>}
    {children(result.summary || null)}
  </>;
}

export function TrialRecap({ summary, preview }) {
  const plan = pricingPlans.find(p => p.plan === summary?.plan);
  const count = summary?.keys.length;
  return <section className="workspacePanel journeyCard trialRecap">
    <div className="eyebrow"><Sprout size={18} /> Market Vendor Toolkit</div>
    <div>
      <h2>Your free trial has ended</h2>
      <p>{summary ? "Here’s what you’ve saved in your toolkit." :
        "Choose the tools you need for your next market. You can compare all three plans before you decide."}</p>
    </div>
    {summary && <>
      <dl className="trialTotals">
        {summary.rows.map(row => <div key={row.label}>
          <dt>{row.label}</dt><dd>{row.count.toLocaleString()}</dd>
        </div>)}
      </dl>
      <section className="trialSuggestion">
        <div className="eyebrow">Recommended for your saved work</div>
        <h3>{plan.eyebrow} <span>{plan.price}</span></h3>
        <p>{plan.plan === "pro" ? "Pro includes all 20 tools, covering the "+count+" with saved work." :
          "This is the lowest-priced plan that covers "+(count === 1 ? "the tool you used." : "all "+count+" tools you used.")}</p>
        <ul>{summary.tools.map(tool => <li key={tool.key}>{tool.title}</li>)}</ul>
        {summary.spare > 0 && <p>There’s room for one more tool. Pick it on the next screen.</p>}
      </section>
    </>}
    <div className="journeyActions">
      <Link className="primaryButton" to={preview ? "/trial-preview/plans" : "/subscribe"}>
        {plan ? "Review "+plan.eyebrow+" and compare plans" : "Compare plans"}
      </Link>
      <Link className="secondaryButton" to="/account-settings">Manage account</Link>
    </div>
    <small>Account Settings still gives you access to support and exports for supported records.</small>
  </section>;
}
