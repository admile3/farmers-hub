import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp, Compass, ListChecks, X } from "lucide-react";
import { usePreferences } from "../WorkspacePreferences.jsx";
import "./walkthrough.css";

export function getRoute(guide, route) {
  return route === "tour" ? guide.tour : guide.tasks.find(task => task[0] === route)?.slice(1);
}

export function useWalkthrough(guide, preview = false) {
  const { values, setPreference } = usePreferences();
  const [local, setLocal] = useState(null);
  const saved = preview ? local : values[guide.id];
  const [menu, setMenu] = useState("");
  const [current, setCurrent] = useState(null);
  const [notice, setNotice] = useState("");
  const sequence = current && getRoute(guide, current.route);
  const id = current?.id;
  const index = sequence?.indexOf(id);
  const resumable = saved && getRoute(guide, saved.route)?.includes(saved.id);
  function start(route = "tour", position = 0) {
    const next = { route, id: getRoute(guide, route)[position] };
    setNotice("");
    setCurrent(next);
    setMenu("");
    if (preview) setLocal(next);
    else setPreference(guide.id, next);
  }
  function pause() {
    setCurrent(null);
    setNotice("");
  }
  function advance() {
    if (index < sequence.length - 1) return start(current.route, index + 1);
    pause();
    if (preview) setLocal(null);
    else setPreference(guide.id, null);
    setMenu("end");
  }
  function signal(key, message) {
    if (key === id) setNotice(message || guide.steps[key].success);
  }
  return { guide, id, menu, setMenu, start, pause, advance, signal, notice, preview,
    index, count: sequence?.length, route: current?.route,
    resume: resumable ? () => start(saved.route, getRoute(guide, saved.route).indexOf(saved.id)) : null,
    resumeTitle: resumable && guide.steps[saved.id].title };
}

function GuideMenu({ flow, reference, dirty, setup }) {
  const { menu, setMenu, guide, start, resume, resumeTitle } = flow;
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => { dialog.current.scrollTop = 0; }, [menu]);
  const results = Object.values(guide.steps).filter(s =>
    (s.title + " " + s.text).toLowerCase().includes(query.trim().toLowerCase()));
  const heading = {home: guide.title + " guide", tasks:"Show me how to…", reference:"Reference guide", end:"Walkthrough ended"}[menu];
  return <dialog ref={dialog} className="walkMenu" aria-label={heading}
    onCancel={() => setMenu("")} onClick={e => { if (e.target === dialog.current) setMenu(""); }}>
    <div>
      <header>
        {menu !== "home" && <button aria-label="Guide menu" onClick={() => setMenu("home")}><ArrowLeft/></button>}
        <h2>{heading}</h2>
        <button aria-label="Close guide" onClick={() => setMenu("")}><X/></button>
      </header>
      <div className="walkBody">
        {menu === "home" && <>
          <p>{flow.preview ? "Try the controls with sample data. Changes and tour progress stay in this demo." :
            "Work in your own planner. Your place in the guide is remembered separately from your edits."}</p>
          {setup}
          {resume && <button className="walkChoice resume" onClick={resume}><Compass/><span>Resume walkthrough<small>{resumeTitle}</small></span><ArrowRight/></button>}
          <button className="walkChoice" onClick={() => start()}><Compass/><span>{resume ? "Restart guided tour" : "Take a guided tour"}<small>{guide.tour.length} steps · Explore the whole workflow</small></span><ArrowRight/></button>
          <button className="walkChoice" onClick={() => setMenu("tasks")}><ListChecks/><span>Show me how to…<small>Get help with a specific task</small></span><ArrowRight/></button>
          <button className="walkChoice" onClick={() => setMenu("reference")}><BookOpen/><span>Reference guide<small>Search instructions and terminology</small></span><ArrowRight/></button>
        </>}
        {menu === "tasks" && guide.tasks.map(([task,...steps]) =>
          <button className="walkChoice" key={task} onClick={() => start(task)}><span>{task}<small>{steps.length} {steps.length === 1 ? "step" : "steps"}</small></span><ArrowRight/></button>)}
        {menu === "reference" && <>
          <input type="search" placeholder="Search guide topics" aria-label="Search reference" value={query} onChange={e => setQuery(e.target.value)}/>
          {results.map(s => <details key={s.title}><summary>{s.title}</summary><p>{s.text}</p></details>)}
          {!results.length && <p>No matching topics. Try a shorter search.</p>}
          {reference && !query && <details><summary>Full handbook</summary>{reference}</details>}
        </>}
        {menu === "end" && <>
          <p>{flow.preview ? "Your changes are temporary in this sample." : dirty ? "You have unsaved changes. Use Save Changes in the planner to keep them." : "You can revisit any step from Guide whenever you need it."}</p>
          <button className="primaryButton" onClick={() => setMenu("")}>Return to {guide.title}</button>
        </>}
      </div>
    </div>
  </dialog>;
}

// Keep the form interactive. The outline tracks the real control during scrolling,
// window resizing and changes to the form layout.
function Coach({ flow, step, root, view, changeView }) {
  const { id, index, count, route, notice } = flow;
  const [compact, setCompact] = useState(false);
  const [position, setPosition] = useState(0);
  const card = useRef(null);
  const ring = useRef(null);
  const target = step.target || id;
  useLayoutEffect(() => {
    if (view !== step.view) { changeView(step.view); return; }
    const el = step.element || root.current?.querySelector('[data-walk="' + target + '"]');
    if (!el) return;
    const panel = card.current;
    const border = ring.current;
    const draw = () => {
      const r = el.getBoundingClientRect();
      Object.assign(border.style, { left:r.left-4+"px", top:r.top-4+"px", width:r.width+8+"px", height:r.height+8+"px" });
      const beside = r.left > panel.offsetWidth + 32 && innerWidth > 880;
      panel.classList.toggle("walkLeft", beside);
      root.current.style.paddingBottom = panel.offsetHeight + 48 + "px";
    };
    draw();
    const top = innerWidth <= 760 ? 132 : 82;
    const anchor = el.querySelector('[data-walk="' + id + '"]') || el;
    const rect = anchor.getBoundingClientRect();
    window.scrollBy({ top: rect.top - top, behavior:"instant" });
    draw();
    // Keep the first editable row and newly appended rows above the guide.
    let rowCount = 0;
    const resize = new ResizeObserver(() => {
      draw();
      const rows = el.querySelectorAll("[data-walk-anchor]");
      const row = rows[rowCount ? rows.length - 1 : 0];
      if (rows.length > rowCount && row) {
        const bounds = row.getBoundingClientRect();
        const coach = panel.getBoundingClientRect();
        const limit = bounds.right > coach.left && bounds.left < coach.right
          ? coach.top : window.innerHeight;
        const delta = Math.min(bounds.bottom - limit + 16, bounds.top - top);
        if (delta > 0) window.scrollBy({ top: delta, behavior: "instant" });
      }
      rowCount = rows.length;
    });
    resize.observe(panel);
    resize.observe(el);
    window.addEventListener("scroll",draw,true);
    window.addEventListener("resize",draw);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll",draw,true);
      window.removeEventListener("resize",draw);
      if (root.current) root.current.style.removeProperty("padding-bottom");
    };
  }, [view, step.view, step.element, id, target, position, changeView, root]);
  useEffect(() => {
    const escape = e => { if (e.key === "Escape" && !e.defaultPrevented) flow.pause(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [flow]);
  return <>
    <div ref={ring} aria-hidden="true" className="walkRing"/>
    <aside ref={card} className="walkCoach" aria-label="Walkthrough">
      <header>
        <button className="walkLocate" title="Show highlighted area" onClick={() => {setCompact(false);setPosition(n => n+1);}}>
          <Compass size={17}/> {index+1} of {count} · Show me
        </button>
        <button aria-label={compact ? "Expand instructions" : "Minimize instructions"} onClick={() => setCompact(!compact)}>{compact ? <ChevronUp/> : <ChevronDown/>}</button>
        <button aria-label="Pause walkthrough" title="Pause and exit" onClick={flow.pause}><X/></button>
      </header>
      {!compact && <>
        <div aria-live="polite"><h3>{step.title}</h3>
          {notice ? <p className="walkDone"><CheckCircle2 size={18}/>{notice}</p> : <p>{step.text}</p>}
        </div>
        <footer>
          <button disabled={!index} onClick={() => flow.start(route,index-1)}>Back</button>
          <button onClick={() => {flow.pause(); flow.setMenu("home");}}>Guide</button>
          <button className="walkNext" onClick={flow.advance}>{index+1 === count ? "Finish" : step.success && !notice && !flow.preview ? "Skip step" : "Next"}<ArrowRight size={15}/></button>
        </footer>
      </>}
    </aside>
  </>;
}

export default function Walkthrough({ flow, step, root, view, changeView, reference, dirty, suspended, setup }) {
  if (suspended) return null;
  return createPortal(flow.menu ? <GuideMenu setup={setup} flow={flow} reference={reference} dirty={dirty}/> :
    flow.id ? <Coach key={flow.id} flow={flow} step={step} root={root} view={view} changeView={changeView}/> : null, document.body);
}
