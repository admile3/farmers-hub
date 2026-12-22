import { useEffect, useState } from "react";
import { Sprout, X } from "lucide-react";
import { useAuth } from "../AuthContext";
import { loadTrialSummary } from "./TrialActivity";
import { trialWindow, reminderText } from "../lib/trialReminder.mjs";

import { usePreferences } from "../WorkspacePreferences";

export function useTrialReminder(user, previewDays) {
  const {values,setPreference} = usePreferences();
  const {accountProfile,isAdmin} = useAuth();
  const [now,setNow] = useState(Date.now);
  const [activity,setActivity] = useState(null);
  const [seen,setSeen] = useState({});
  const demo = isAdmin && [7,3,1].includes(previewDays);
  const period = user && (demo ? {days:previewDays,stage:previewDays,end:"demo"} : trialWindow(accountProfile,now));
  const key = period && ["mvt-trial",user.uid,period.end,period.stage].join(".");
  const status = demo ? seen[key] : values.trialReminder?.key === key ? values.trialReminder.status : "";
  useEffect(()=>{
    if (!user || accountProfile?.subscriptionStatus!=="trial") return;
    const refresh = ()=>setNow(Date.now());
    const timer = setInterval(refresh,60000);
    window.addEventListener("focus",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[user,accountProfile?.subscriptionStatus]);
  useEffect(()=>{
    if (!key || period.stage===1) return;
    let active=true;
    loadTrialSummary(user).then(summary=>{if(active)setActivity({key,summary});},()=>{if(active)setActivity({key,summary:null});});
    return ()=>{active=false;};
  },[key,user]);
  if (!key) return null;
  function save(value) {
    if (demo) setSeen(old=>({...old,[key]:value}));
    else setPreference("trialReminder",{key,status:value});
  }
  return {
    ...reminderText(period,activity?.key===key ? activity.summary : null),
    unread:!status, hidden:status==="dismissed",
    read:()=>{if(!status)save("read");}, dismiss:()=>save("dismissed"),
    to:demo?"/trial-preview/active?days="+previewDays:"/subscribe"
  };
}

export function TrialBanner({notice,Link}) {
  if (!notice || notice.hidden) return null;
  return <aside className="trialBanner" aria-label="Trial reminder">
    <div>
      <strong><Sprout size={19}/>{notice.title}</strong>
      <p>{notice.body}</p>
      {notice.highlights && <small>{notice.highlights.join(" · ")}</small>}
    </div>
    <Link className="secondaryButton" to={notice.to} onClick={notice.read}>Compare plans</Link>
    <button className="mvtDismiss" aria-label="Dismiss trial reminder" onClick={notice.dismiss}><X size={18}/></button>
  </aside>;
}
