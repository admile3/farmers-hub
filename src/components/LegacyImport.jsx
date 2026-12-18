import { useState } from "react";
import { findLegacyData, importLegacy } from "../services/legacyImport.js";

export default function LegacyImport({ user, path, GuardedLink }) {
  const [pending, setPending] = useState(() => {
    try { return findLegacyData(); } catch { return []; }
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hidden, setHidden] = useState(false);
  if (hidden || (!pending.length && !message)) return null;
  const account = user.email || user.uid;

  async function transfer(item, label) {
    if (!window.confirm(`Do these ${label} records belong to ${account}? This moves them to that Firebase account and removes the browser copy after a successful transfer. Existing cloud records will not be overwritten.`)) return;
    setBusy(true);
    try {
      const recovered = await importLegacy(user.uid, item);
      setPending(previous => previous.filter(other => other !== item));
      setMessage(recovered
        ? "Your saved planner differs. The browser version is preserved separately in Firebase and included in your account backup."
        : label + " transferred. Open the module to load your records.");
    } catch (error) {
      setMessage(error.message === "Herd conflict"
        ? "A herd record with the same ID differs in Firebase. Both copies were kept for review."
        : "Transfer could not finish. Check your connection and Firebase access, then retry. Keep this browser data until the transfer succeeds.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="workspacePanel legacyImport">
    {pending.length > 0 && <>
      <strong>Earlier records found in this browser</strong>
      <p>Only move records that belong to {account}. On a shared computer, sign in to the correct account first.</p>
      {path === "/" || path === "/account-settings" ? pending.map(item => {
        const label = item.kind === "herd" ? "Herd Tracker" : "Baking Planner";
        return <button key={item.kind} disabled={busy} className="primaryButton compactPrimary"
          onClick={() => transfer(item, label)}>Move {label}</button>;
      }) : <GuardedLink to="/account-settings">Review in Account Settings</GuardedLink>}
    </>}
    <button disabled={busy} className="secondaryButton compactButton" onClick={() => setHidden(true)}>Dismiss</button>
    <div role="status">{busy ? "Moving records to Firebase…" : message}</div>
  </section>;
}
