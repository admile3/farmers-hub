import { useState } from "react";

export default function TesterAccess({user,testers,refresh}) {
  const [email,setEmail]=useState("");
  const [selected,setSelected]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  async function request(action) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token=await user.getIdToken();
      const response=await fetch("/api/business",{
        method:"POST", headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:JSON.stringify({action,email:email.trim(),uid:selected?.uid,
          confirmBilling:selected?.billing,grantId:selected?.grant?.id})
      });
      const row=await response.json();
      if(!response.ok) throw new Error(row.error || "Check administrator access.");
      setSelected(row);
      setEmail(row.email);
      if(action!=="lookup") {
        setMessage(row.grant ? "Tester access granted." : "Tester access revoked. Normal plan and trial rules apply.");
        refresh();
      }
    } catch(err) {
      setSelected(null);
      setError(err instanceof SyntaxError ? "Refresh and check this account again." : err.message);
    } finally { setBusy(false); }
  }
  return <section className="testerPanel">
    <h2>Tester access {testers && <span>({testers.length})</span>}</h2>
    <small>Give a registered user all 20 tools for free until you revoke access. Admin permissions stay separate.</small>
    <form className="bizRow" onSubmit={e=>{e.preventDefault();request("lookup");}}>
      <label>Account email
        <input type="email" required autoComplete="off" disabled={busy} value={email}
          onChange={e=>{setEmail(e.target.value);setSelected(null);setError("");setMessage("");}}/>
      </label>
      <button disabled={busy} className="secondaryButton">Find account</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <div role="status">{busy?"Checking account…":message}</div>
    {selected && <div className="testerReview">
      <strong>{selected.email}</strong>
      <small>Underlying plan · {selected.status} {selected.plan || ""}</small>
      {selected.billing && <p>Stripe billing is linked. Changing tester access will not cancel or pause any payments.</p>}
      <p>{selected.grant?"Revoking restores the original trial or plan. Saved work stays intact.":"Grant full access indefinitely without requiring a card?"}</p>
      <div className="bizRow">
        <button className="primaryButton" disabled={busy} onClick={()=>request(selected.grant?"revoke":"grant")}>
          {selected.grant?"Revoke tester access":"Grant tester access"}
        </button>
        <button className="secondaryButton" disabled={busy} onClick={()=>{setSelected(null);setMessage("");}}>Close</button>
      </div>
    </div>}
    {testers?.length>0 && <details>
      <summary>Active testers ({testers.length})</summary>
      {testers.map(t=><div key={t.uid} className="bizRow">
        <strong>{t.email}<small>Granted {new Date(t.grant.at).toLocaleDateString()} by {t.grant.by}</small></strong>
        <button className="secondaryButton" disabled={busy} aria-label={"Review "+t.email}
          onClick={()=>{setEmail(t.email);setSelected(t);setMessage("");setError("");}}>Review</button>
      </div>)}
    </details>}
  </section>;
}
