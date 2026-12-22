import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { choice, choose, cookie, page, paid, syncConsent } from "./metrics.mjs";
import "./privacy.css";

export default function Privacy() {
  const { user, authLoading } = useAuth();
  const { pathname } = useLocation();
  const [value, setValue] = useState(choice);
  const [dismissed, setDismissed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const dialog = useRef(null);
  const open = () => dialog.current.showModal();
  useEffect(() => {
    function refresh() { syncConsent(); setValue(choice()); }
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("mvt-privacy",open);
    window.addEventListener("focus",refresh);
    window.addEventListener("pageshow",refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("mvt-privacy",open);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("pageshow",refresh);
    };
  }, []);
  useEffect(() => {
    if (!authLoading) page(pathname, Boolean(user));
  }, [pathname, user, authLoading, value]);
  useEffect(() => {
    if (!user || value !== "yes" || !cookie("mvt_pending")) return;
    // A Stripe return can arrive before the signed webhook updates the profile.
    const stop = onSnapshot(doc(db,"users",user.uid,"account","profile"), snap => {
      if (!snap.metadata.fromCache && paid(snap.data())) stop();
    }, () => {});
    const timer = setTimeout(stop,120000);
    return () => { clearTimeout(timer); stop(); };
  }, [user,value]);
  function save(next) {
    choose(next);
    setBlocked(choice() !== next);
    setValue(choice());
    dialog.current.close();
  }
  const actions = <div className="mvtChoices">
    <button onClick={() => save("no")}>Decline</button>
    <button onClick={() => save("yes")}>Allow analytics</button>
  </div>;
  return <>
    {!value && !blocked && !dismissed && <aside className="mvtCookieNotice" aria-label="Cookie preferences">
      <button className="mvtClose" aria-label="Dismiss and keep analytics off" onClick={() => setDismissed(true)}>×</button>
      <strong>Help improve the toolkit</strong>
      <p>May we use Google Analytics cookies to measure visits, module tours, signups and paid subscriptions? The toolkit works either way.</p>
      <button className="mvtPrivacyLink" onClick={open}>Privacy &amp; cookies</button>
      {actions}
    </aside>}
    <dialog ref={dialog} className="mvtPolicy" aria-labelledby="mvtPolicyTitle">
      <button className="mvtClose" aria-label="Close privacy settings" onClick={() => dialog.current.close()}>×</button>
      <h2 id="mvtPolicyTitle">Privacy &amp; cookies</h2>
      <p>Optional analytics are <b>{value === "yes" ? "on" : "off"}</b> in this browser. Change your choice here or in Account Settings. We remember it for 180 days.</p>
      {actions}
      <h3>Running your workspace</h3>
      <p>Market Vendor Toolkit uses your sign-in details, preferences and business records to provide your workspace and answer support requests. We use Firebase for authentication and data storage, Vercel for hosting, Stripe for billing and Square for sales imports if you connect it. These services may process technical information such as IP addresses for security and operation. Essential sign-in storage works independently of analytics.</p>
      <h3>Optional Google Analytics</h3>
      <p>If you allow analytics, Google receives a browser identifier, device and network information, public page and module tour views, referring sites, trial signups and confirmed paid plan types. Google uses IP addresses to estimate location. We use these reports to improve the toolkit. We exclude account identifiers, business records, form entries and URL query strings from our event fields. Advertising features are disabled.</p>
      <p>Analytics cookies last up to 180 days. A one-hour cookie matches a checkout with a payment confirmation stored on your profile. We do not send that code to Google Analytics. Declining stops future collection and clears these cookies here. It does not erase past reports.</p>
      <h3>Your choices</h3>
      <p>Use Account Settings to export your records or request account deletion. We may retain billing and security records as required by law or to resolve disputes. For access, correction, retention or deletion questions, contact marketvendortoolkit@gmail.com.</p>
      <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">How Google uses data</a>
    </dialog>
  </>;
}
