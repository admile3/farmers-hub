import { useState, useEffect } from "react";
import { CheckCircle2, Circle, Sprout } from "lucide-react";
import { collection, getDocs, query, limit, startAfter } from "firebase/firestore";
import { db } from "../firebase";
import { tasks, taskPath, hasRecord } from "../lib/vendorSetup.js";

async function checkTask(uid, key) {
  const ref = collection(db, "users", uid, tasks[key][1]);
  let cursor;
  do {
    const page = await getDocs(query(ref, ...(cursor ? [startAfter(cursor)] : []), limit(4)));
    if (hasRecord(key, page.docs.map(d => ({ ...d.data(), id: d.id })))) return true;
    cursor = page.size === 4 && page.docs.at(-1);
  } while (cursor);
  return false;
}

export default function SetupChecklist({ uid, steps, modules, canAccess, Link, dismiss }) {
  const selected = modules.filter(m => steps.includes(m.key) && canAccess(m.key) && Object.hasOwn(tasks,m.key))
    .sort((a,b) => steps.indexOf(a.key) - steps.indexOf(b.key));
  const keys = selected.map(m => m.key).join(",");
  const [done, setDone] = useState(null);
  useEffect(() => {
    if (!keys) return;
    let active = true;
    const ids = keys.split(",");
    Promise.all(ids.map(key => checkTask(uid, key))).then(results => {
      if (active) setDone(ids.filter((_,i) => results[i]));
    }).catch(() => { if (active) setDone(null); });
    return () => { active = false; };
  }, [uid, keys]);

  if (!done || done.length === selected.length || !keys) return null;
  return <ProgressCard selected={selected} done={done} Link={Link} dismiss={dismiss} />;
}

export function ProgressCard({ selected, done, Link, dismiss, preview = false }) {
  return <section className="workspacePanel setupChecklist">
    <div className="setupRow">
      <strong><Sprout size={20}/> Getting started · {2 + done.length} of {2 + selected.length} complete</strong>
      {!preview && <button className="textButton" onClick={dismiss}>Dismiss</button>}
    </div>
    <progress value={2 + done.length} max={2 + selected.length} aria-label="Setup progress"/>
    <div className="setupTasks">
      {["Create account","Personalize toolkit"].map(label => <span key={label}><CheckCircle2 size={17}/>{label}</span>)}
      {selected.map(tool => done.includes(tool.key) ?
        <span key={tool.key}><CheckCircle2 size={17}/>{tasks[tool.key][0]}</span> :
        <Link key={tool.key} to={preview ? "/welcome" + tool.path : taskPath(tool)}><Circle size={17}/>{tasks[tool.key][0]} →</Link>)}
    </div>
  </section>;
}
