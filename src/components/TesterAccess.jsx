import { useState } from "react";

export default function TesterAccess({user,directory,refresh}) {
  const [query,setQuery]=useState("");
  const [onlyTesters,setOnlyTesters]=useState(false);
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const rows=directory || [];
  const count=rows.filter(t=>t.grant).length;
  const matches=rows.filter(t=>(!onlyTesters || t.grant) &&
    (t.email+" "+t.name).toLowerCase().includes(query.trim().toLowerCase()));

  async function save(t) {
    setBusy(true);
    setError("");
    try {
      const token=await user.getIdToken();
      const response=await fetch("/api/business",{
        method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:JSON.stringify({action:t.grant?"revoke":"grant",email:t.email,uid:t.uid,
          confirmBilling:t.billing,grantId:t.grant?.id})
      });
      const result=await response.json();
      if(!response.ok) throw new Error(result.error || "Check administrator access.");
      setMessage(t.email+(result.grant?" now has tester access.":" returned to standard access."));
    } catch(err) {
      setError(err instanceof SyntaxError ? "Refresh and check this account again." : err.message);
    } finally {
      setPending(null);
      setBusy(false);
      refresh();
    }
  }
  return <details className="testerPanel" onToggle={e=>{if(!e.currentTarget.open)setPending(null);}}>
    <summary>Tester access{directory && <span> · {count} active</span>}</summary>
    <div className="testerBody">
    <small>Testers get all 20 tools for free until you switch them back to standard access.</small>
    <div className="bizRow">
      <label>Find a user
        <input type="search" placeholder="Name or email" value={query} disabled={busy}
          onChange={e=>{setQuery(e.target.value);setPending(null);}}/>
      </label>
      <button className="secondaryButton" disabled={busy} aria-pressed={onlyTesters}
        onClick={()=>{setOnlyTesters(!onlyTesters);setPending(null);}}>
        {onlyTesters?"Show everyone":"Testers only ("+count+")"}
      </button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div role="status">{busy?"Updating access…":message}</div>
    {directory && !matches.length && <p>No matching users.</p>}
    <div className="testerList">
      {matches.map(t=>{
        const reviewing=pending===t;
        const locked=t.status==="admin"?"Administrator":t.incomplete?"Setup pending":
          t.disabled && !t.grant?"Disabled":null;
        return <div key={t.uid} className="bizRow">
          <strong>{t.email}<small>{[t.name,t.status==="active"?t.plan || "Subscribed":t.status].filter(Boolean).join(" · ")}</small>
            {t.grant && <small>Granted {new Date(t.grant.at).toLocaleDateString()} by {t.grant.by}</small>}
          </strong>
          {locked?<small>{locked}</small>:<select aria-label={"Access for "+t.email} disabled={busy}
            value={Boolean(t.grant)!==reviewing?"tester":"standard"}
            onChange={()=>{setPending(reviewing?null:t);setMessage("");setError("");}}>
            <option value="standard">Standard</option>
            <option value="tester">Tester</option>
          </select>}
          {reviewing && <div className="testerReview">
            {t.billing && <p>Stripe billing is linked. This change won’t cancel or pause payments.</p>}
            <p>{t.grant?"Restore the original trial or plan for ":"Grant free access indefinitely to "}{t.email}?</p>
            <div className="bizRow">
              <button className="primaryButton" disabled={busy} onClick={()=>save(t)}>
                {t.grant?"Revoke tester access":"Grant tester access"}
              </button>
              <button className="secondaryButton" disabled={busy} onClick={()=>setPending(null)}>Cancel</button>
            </div>
          </div>}
        </div>;
      })}
    </div>
    </div>
  </details>;
}
