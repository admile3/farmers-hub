import UserMessages from "./UserMessages";
import { Mail } from "lucide-react";
import { useState } from "react";

const date=value=>value ? new Date(value).toLocaleString("en-US",{
  dateStyle:"medium",timeStyle:"short",timeZone:"America/New_York"
})+" ET" : "—";

export default function BusinessUsers({user,directory,refresh,preview}) {
  const [recipient,setRecipient]=useState(null);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const rows=directory || [];
  const count=rows.filter(t=>t.grant).length;
  const matches=rows.filter(t=>(!filter || (filter==="tester"?t.grant:filter==="disabled"?t.disabled:t.status===filter)) &&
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
    <summary>Users{directory && <span> · {rows.length} {rows.length===1?"account":"accounts"} · {count} {count===1?"tester":"testers"}</span>}</summary>
    <div className="testerBody">
    <small>Open an account for details or use the envelope to message a user.</small>
    <div className="bizRow">
      <label>Find a user
        <input type="search" placeholder="Name or email" value={query} disabled={busy}
          onChange={e=>{setQuery(e.target.value);setPending(null);}}/>
      </label>
      <label>Account filter<select value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setPending(null)}}>
        <option value="">All accounts</option>
        <option value="tester">Testers ({count})</option>
        <option value="disabled">Disabled</option>
        {[...new Set(rows.map(t=>t.status).filter(Boolean))].sort().map(status=>
          <option key={status} value={status}>{status[0].toUpperCase()+status.slice(1)}</option>)}
      </select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    <div role="status">{busy?"Updating access…":message}</div>
    {directory && !matches.length && <p>No matching users.</p>}
    <div className="testerList">
      {matches.map(t=>{
        const reviewing=pending===t;
        const locked=t.status==="admin"?"Administrator":t.incomplete?"Setup pending":
          t.disabled && !t.grant?"Disabled":null;
        return <div key={t.uid} className="userLine"><details className="userRecord" onToggle={e=>{
          if(!e.currentTarget.open && reviewing)setPending(null);
        }}>
          <summary><span><b>{t.name || t.email || "Unnamed user"}</b>
            {t.name && <small>{t.email || "No email"}</small>}</span>
            <span className="userStatus">{t.disabled?"Disabled":t.grant?"Tester":t.status || "Setup pending"}{t.status==="active" && t.plan?" · "+t.plan:""}</span>
          </summary>
          <dl>
            {[["Signed up",date(t.created)],["Last sign-in",date(t.last)],
              [t.trialEnd && t.trialEnd<=Date.now()?"Trial ended":"Trial end",date(t.trialEnd)],
              ["Subscription status",t.status || "Setup pending"],["Plan",t.status==="active"?t.plan || "Subscribed":"No active plan"]].map(([label,value])=>
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          {t.grant && <small>Tester access granted {date(t.grant.at)} by {t.grant.by}</small>}
          <div className="bizRow"><strong>Access</strong>
          {locked?<small>{locked}</small>:<select aria-label={"Access for "+t.email} disabled={busy}
            value={Boolean(t.grant)!==reviewing?"tester":"standard"}
            onChange={()=>{setPending(reviewing?null:t);setMessage("");setError("");}}>
            <option value="standard">Standard</option>
            <option value="tester">Tester</option>
          </select>}
          {reviewing && <div className="testerReview">
            {preview && <p><b>Preview uses real accounts. Access changes take effect immediately.</b></p>}
            {!t.grant && <p>Testers get all 20 tools until revoked. Admin privileges stay unchanged.</p>}
            {t.billing && <p>Stripe billing is linked. This change won’t cancel or pause payments.</p>}
            <p>{t.grant?"Restore the original trial or plan for ":"Grant free access indefinitely to "}{t.email}?</p>
            <div className="bizRow">
              <button className="primaryButton" disabled={busy} onClick={()=>save(t)}>
                {t.grant?"Revoke tester access":"Grant tester access"}
              </button>
              <button className="secondaryButton" disabled={busy} onClick={()=>setPending(null)}>Cancel</button>
            </div>
          </div>}
          </div>
        </details>
        {!locked && !t.disabled && t.uid!==user.uid &&
          <button className="userMail" title="Message user" aria-label={"Message "+t.email}
            aria-haspopup="dialog" onClick={()=>setRecipient(t)}><Mail size={20}/></button>}
        </div>;
      })}
    </div>
    </div>
    {recipient && <UserMessages user={user} recipient={recipient} preview={preview}
      refresh={refresh} close={()=>setRecipient(null)}/>}
  </details>;
}
