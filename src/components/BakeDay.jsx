import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2, ChevronDown, Flame, Minus, Package, Pause, Play, Plus, Snowflake, Undo2, Volume2, VolumeX } from "lucide-react";
import { minutesToClock, minutesToLabel } from "../lib/bakingCalculations.mjs";
import { bakeDaySettings, canChill, dayLabel, handsOn, liveTasks, minuteTime, nowMinute, planFromNow, preheatTimes, DAY } from "../lib/bakeDay.mjs";
import "./bakeDay.css";

const at = minute => minutesToClock(minute);
const shortDay = (date, minute) => dayLabel(date, minute).split(",")[0];
const kindClass = task => task.kind === "wait" ? "wait" : task.kind === "bake" ? "heat" : "hands";
const isStep = task => handsOn(task) || (task.kind === "wait" && !task.dur && task.note);

// What the dough does by itself after a step, shown on the same line.
function thenText(task, tasks) {
  const next = tasks.find(t => t.after === task.id && !handsOn(t) && t.dur > 0 && !t.lag);
  if (!next) return "";
  return `${next.name === "Cool" ? "Cools" : next.name} until ${at(next.end)}`;
}

export function BakeSteps({ tasks, preheats, date }) {
  const rows = [
    ...tasks.filter(isStep).map(task => ({ at: task.start, key: task.id, task })),
    ...preheats.map(p => ({ at: p.at, key: "heat" + p.at, heat: p }))
  ].sort((a, b) => a.at - b.at || (a.heat ? -1 : 1));
  const days = [...new Set(rows.map(row => Math.floor(row.at / DAY)))];
  return days.map(day => <section className="bakeDaySteps" key={day}>
    <h4>{dayLabel(date, day * DAY)}</h4>
    <ol>
      {rows.filter(row => Math.floor(row.at / DAY) === day).map(({ key, at: when, task, heat }) =>
        <li key={key} className={heat ? "heatStep" : ""}>
          <time>{at(when)}</time>
          <div>{heat
            ? <strong>{heat.cold ? `Turn the oven on to ${Math.round(heat.temp)}°F` : `Set the oven to ${Math.round(heat.temp)}°F`}</strong>
            : <><strong>{task.name}</strong> <span>{task.product}</span>
              {task.divide && <em>{task.divide}</em>}
              {(task.note || thenText(task, tasks)) &&
                <small>{[task.note, thenText(task, tasks)].filter(Boolean).join(" · ")}</small>}</>}
          </div>
          <span className="stepLength">{task?.dur ? minutesToLabel(task.dur) : ""}</span>
        </li>)}
    </ol>
  </section>);
}

function Timeline({ tasks, date, now }) {
  const start = Math.floor(Math.min(...tasks.map(t => t.start)) / 60) * 60;
  const end = Math.ceil(Math.max(...tasks.map(t => t.end)) / 60) * 60;
  const span = end - start;
  const left = minute => (minute - start) / span * 100;
  const step = span > 30 * 60 ? 360 : span > 16 * 60 ? 240 : span > 8 * 60 ? 120 : 60;
  const marks = [];
  for (let m = Math.ceil(start / step) * step; m <= end; m += step) marks.push(m);
  const products = [...new Set(tasks.map(t => t.recipeId))];
  return <figure className="bakeTimeline">
    <figcaption>
      <span><i className="hands" /> Hands-on</span><span><i className="wait" /> Rising, resting or cooling</span>
      <span><i className="heat" /> Baking</span>
    </figcaption>
    <div className="bakeRows" role="img" aria-label={products.map(id => {
      const own = tasks.filter(t => t.recipeId === id);
      return `${own[0].product}: starts ${dayLabel(date, own[0].start)} ${at(own[0].start)}, ready ${dayLabel(date, own.at(-1).end)} ${at(own.at(-1).end)}`;
    }).join(". ")}>
      {products.map(id => {
        const own = tasks.filter(t => t.recipeId === id && t.dur > 0);
        return <div className="bakeRow" key={id}>
          <span>{own[0]?.product}</span>
          <div className="bakeTrack">
            {marks.map(m => <b key={m} style={{ left: left(m) + "%" }} />)}
            {own.slice().sort((a, b) => handsOn(a) - handsOn(b)).map(t =>
              <i key={t.id} title={`${t.name} · ${at(t.start)} to ${at(t.end)}`} className={kindClass(t) + (t.done ? " past" : "")}
                style={{ left: left(t.start) + "%", width: `max(3px, ${(t.end - t.start) / span * 100}%)` }} />)}
            {now >= start && now <= end && <em style={{ left: left(now) + "%" }} />}
          </div>
        </div>;
      })}
      <div className="bakeRow bakeAxis"><span /><div className="bakeTrack">
        {marks.map(m => <small key={m} className={left(m) < 4 ? "first" : left(m) > 96 ? "last" : undefined} style={{ left: left(m) + "%" }}>
          {at(m).replace(":00", "")}{((m % DAY) + DAY) % DAY === 0 && <><br />{shortDay(date, m)}</>}
        </small>)}
      </div></div>
    </div>
  </figure>;
}

// 1:04:09, with days in front when a step is a long way off.
function countdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400), hours = Math.floor(total % 86400 / 3600);
  const two = n => String(n).padStart(2, "0");
  const rest = two(Math.floor(total % 3600 / 60)) + ":" + two(total % 60);
  return (days ? days + (days === 1 ? " day " : " days ") : "") + (days || hours ? hours + ":" : "") + rest;
}

function useKeepAwake(enabled) {
  useEffect(() => {
    if (!enabled) return;
    let lock = null, closed = false;
    const ask = async () => {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (closed) next.release(); else lock = next;
      } catch { /* Low battery mode can refuse. The timer still works. */ }
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => { closed = true; document.removeEventListener("visibilitychange", ask); lock?.release(); };
  }, [enabled]);
}

function useChime(ringing, on) {
  const audio = useRef(null);
  const play = () => {
    try {
      audio.current ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.current.resume();
      [0, .35, .7].forEach((delay, i) => {
        const tone = audio.current.createOscillator(), volume = audio.current.createGain();
        const start = audio.current.currentTime + delay;
        tone.frequency.value = [660, 660, 880][i];
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(.3, start + .03);
        volume.gain.exponentialRampToValueAtTime(.0001, start + .3);
        tone.connect(volume).connect(audio.current.destination);
        tone.start(start); tone.stop(start + .32);
      });
    } catch { /* No sound available. The card still changes. */ }
  };
  useEffect(() => {
    if (!ringing || !on) return;
    play();
    const again = setInterval(play, 30000);
    return () => clearInterval(again);
  }, [ringing, on]);
  useEffect(() => () => { audio.current?.close(); }, []);
  return play;
}

function MoreTime({ label, onAdd }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  function add(event) {
    event.preventDefault();
    const minutes = Number(text);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) { setError("Enter 1 to 720 minutes."); return; }
    onAdd(minutes); setOpen(false); setText(""); setError("");
  }
  return <div className="bakeMoreTime">
    <span>{label}</span>
    <div className="button-row">
      <button type="button" className="secondaryButton" onClick={() => onAdd(5)}>+5 min</button>
      <button type="button" className="secondaryButton" onClick={() => onAdd(15)}>+15 min</button>
      <button type="button" className="secondaryButton" aria-expanded={open} onClick={() => setOpen(!open)}>Other</button>
    </div>
    {open && <form onSubmit={add} noValidate>
      <label>Minutes to add <input autoFocus type="number" inputMode="numeric" min="1" max="720" value={text}
        aria-describedby="bakeTimeError" onChange={e => { setText(e.target.value); setError(""); }} /></label>
      <button type="submit" className="secondaryButton">Add time</button>
      <small id="bakeTimeError" aria-live="polite">{error}</small>
    </form>}
  </div>;
}

function newBake(date, plan, preheatMin, beginNow) {
  const next = { date, preheatMin, tasks: plan.tasks, done: {}, startedAt: {}, extra: {}, hold: null, order: [] };
  return beginNow ? beginDueStep(next) : next;
}
const liveState = progress => ({ ...progress,
  started: Object.fromEntries(Object.entries(progress.startedAt || {}).map(([id, time]) => [id, nowMinute(progress.date, time)])) });
// Moving straight from one step to the next starts its timer without another tap.
function beginDueStep(progress) {
  const now = nowMinute(progress.date);
  const next = liveTasks(progress.tasks, liveState(progress), now).find(t => handsOn(t) && t.dur > 0 && !t.done);
  if (!next || next.begun || next.start > now) return progress;
  return { ...progress, startedAt: { ...progress.startedAt, [next.id]: Date.now() } };
}

function LiveBake({ progress, onProgress, onFinish, onStartNow, saveError, sample, saveStatus, demo = false }) {
  const { date, tasks: planned } = progress;
  const [clock, setClock] = useState(Date.now);
  const [sound, setSound] = useState(false);
  useKeepAwake(!demo);
  useEffect(() => {
    const tick = () => setClock(Date.now());
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const now = nowMinute(date, clock);
  // A pause freezes the baker's current step. Doughs that are rising or baking carry on.
  const pausedAt = progress.paused?.at || null;
  const pausedMinutes = pausedAt ? Math.max(0, Math.floor((clock - pausedAt) / 60000)) : 0;
  const tasks = useMemo(() => {
    const state = liveState(progress);
    if (progress.paused) state.extra = { ...state.extra, [progress.paused.id]: (state.extra[progress.paused.id] || 0) + pausedMinutes };
    return liveTasks(planned, state, now);
  }, [planned, progress, now, pausedMinutes]);
  const steps = tasks.filter(t => handsOn(t) && t.dur > 0);
  const left = steps.filter(t => !t.done);
  const next = left.find(t => t.begun) || left[0];
  const byId = id => tasks.find(t => t.id === id);
  const going = tasks.filter(t => !handsOn(t) && t.dur > 0 && !t.done && t.start <= now && (!t.after || byId(t.after)?.done));
  const alsoDue = left.filter(t => t !== next && t.ready <= now && byId(t.after)?.done && !handsOn(byId(t.after)));
  const heats = preheatTimes(tasks, progress.preheatMin).filter(p => p.at > now - 20);
  const ready = Math.max(...tasks.map(t => t.end));
  const plannedReady = Math.max(...planned.map(t => t.end));

  const begun = !!next?.begun;
  const paused = begun && progress.paused?.id === next.id;
  const base = next && planned.find(t => t.id === next.id).dur;
  const ringAt = task => progress.ringAt?.[task.id] ?? progress.startedAt[task.id] + (base + (progress.extra[task.id] || 0)) * 60000;
  const target = !next ? 0 : begun ? ringAt(next) + (paused ? clock - pausedAt : 0) : minuteTime(date, next.start);
  // An unstarted step that is due stays at the current minute, so it always reads as due.
  const due = !!next && (begun ? clock >= target : next.start <= now);
  const over = next && (begun ? Math.floor((clock - target) / 60000) : Math.max(0, now - Math.max(next.ready, progress.hold ?? -Infinity)));
  const early = next && !begun && !progress.order.length && next.start - now > 60;
  const play = useChime(due || alsoDue.length > 0, sound);
  const status = !next ? "" : due ? (begun ? `Time’s up: ${next.name}, ${next.product}` : `Time to start: ${next.name}, ${next.product}`) : "";

  const update = patch => onProgress({ ...progress, ...patch });
  function start(task) {
    update({ hold: null, startedAt: { ...progress.startedAt, [task.id]: Date.now() } });
  }
  function finish(task) {
    const { [task.id]: _, ...others } = progress.startedAt || {};
    onProgress(beginDueStep({ ...progress, hold: null, paused: task.id === progress.paused?.id ? null : progress.paused || null, startedAt: task === next ? progress.startedAt : others,
      done: { ...progress.done, [task.id]: nowMinute(date) }, order: [...progress.order, task.id] }));
  }
  function undo() {
    const last = progress.order.at(-1), done = { ...progress.done };
    delete done[last];
    const startedAt = Object.fromEntries(Object.entries(progress.startedAt || {}).filter(([id]) => id === last || Object.hasOwn(done, id)));
    update({ done, startedAt, paused: null, order: progress.order.slice(0, -1) });
  }
  function addTime(task, minutes) {
    update({ extra: { ...progress.extra, [task.id]: (progress.extra[task.id] || 0) + minutes } });
  }
  // The countdown keeps exact seconds. The schedule rounds up to whole minutes.
  function ringPatch(task, ring) {
    return { ringAt: { ...progress.ringAt, [task.id]: ring },
      extra: { ...progress.extra, [task.id]: Math.max(0, Math.ceil((ring - progress.startedAt[task.id]) / 60000) - base) } };
  }
  function togglePause() {
    if (!paused) { update({ paused: { id: next.id, at: Date.now() } }); return; }
    update({ paused: null, ...ringPatch(next, ringAt(next) + Date.now() - pausedAt) });
  }
  function wait(minutes) {
    if (!begun) { update({ hold: Math.max(now, next.start) + minutes }); return; }
    // Once time is up, count the extra minutes from now.
    update(ringPatch(next, (due ? Date.now() : ringAt(next)) + minutes * 60000));
  }
  function end() {
    if (left.length && !window.confirm("End this bake day? Your checked-off steps will be cleared. Your recipes and plan stay the same.")) return;
    onProgress(null);
  }

  return <div className="bakeLive">
    {saveError && <p role="alert" className="notice warning-box">{saveError}</p>}
    {demo ? null : sample ? <p className="notice warning-box"><strong>This is a practice bake.</strong> Refreshing or leaving the page clears it.
      To save your progress, sign in and <a href="/baking-planner">open your own planner</a>.</p>
      : <p className="bakeSaved">{saveStatus || "Progress saved"}</p>}
    {early && <div className="bakeChoice">
      <h3>You don’t need to start yet</h3>
      <p>This bake begins {dayLabel(date, next.start)} at {at(next.start)}. You can leave this page and come back.</p>
      {onStartNow && <button type="button" className="secondaryButton" onClick={onStartNow}>Start baking now instead</button>}
    </div>}
    <p className="bakeStatus" aria-live="assertive">{status}</p>
    <div className={"bakeNext" + (due ? " due" : "")}>
      {next ? <>
        <p className="bakeWhen">{due && <BellRing size={18} />}{paused && <Pause size={18} />}{begun ? (paused ? "Paused" : due ? "Time’s up" : "Working on") : due ? "Time to start" : "Up next"}</p>
        <h3>{next.name}</h3>
        <p>{next.product} · {next.qty} {next.unit}{next.note ? " · " + next.note : ""}</p>
        {next.divide && <p className="bakeDivide">{next.divide}</p>}
        <div className="bakeTimer" role="timer" aria-label={begun ? "Time left on this step" : "Time until this step"}>
          <strong>{due ? (over > 0 ? `${minutesToLabel(over)} over` : begun ? "0:00" : "Now") : countdown(target - clock)}</strong>
          <span>{begun ? `Began at ${at(next.start)}, ${due ? "ended" : "ends"} at ${at(nowMinute(date, target))}` :
            due ? `Allow ${minutesToLabel(next.dur)}` :
            `Starts ${next.start - now >= 720 ? dayLabel(date, next.start) + " " : ""}at ${at(next.start)}, ends at ${at(next.end)}`}</span>
          {paused && <span>Doughs that are rising or baking keep going.</span>}
        </div>
        <div className="button-row">
          {!begun && <button type="button" className="primaryButton" onClick={() => start(next)}><Play size={18} /> {due ? "Start step" : "Start early"}</button>}
          {begun && <button type="button" className="primaryButton" onClick={() => finish(next)}><CheckCircle2 size={18} /> Done</button>}
          {begun && !due && <button type="button" className="secondaryButton" onClick={togglePause}>
            {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? "Resume" : "Pause"}</button>}
          {!begun && due && <button type="button" className="secondaryButton" onClick={() => finish(next)}><CheckCircle2 size={16} /> Already done</button>}
          {!!progress.order.length && <button type="button" className="secondaryButton" onClick={undo}><Undo2 size={16} /> Undo last</button>}
        </div>
        {!early && <MoreTime key={next.id} label={begun ? "Need longer?" : "Not ready yet?"} onAdd={wait} />}
      </> : <>
        <h3>That’s everything. Nice bake!</h3>
        <div className="button-row">
          <button type="button" className="primaryButton" onClick={onFinish}>{demo ? "Restart practice bake" : "Record what you baked"}</button>
          <button type="button" className="secondaryButton" onClick={undo}><Undo2 size={16} /> Undo last</button>
        </div>
      </>}
    </div>
    {alsoDue.map(t => <div className="bakeAlso" key={t.id}>
      <BellRing size={18} /><p><strong>{t.name}: {t.product}</strong> is ready too{t.divide ? ". " + t.divide : ""}.</p>
      <button type="button" className="secondaryButton" onClick={() => finish(t)}>Done</button>
    </div>)}
    <div className="bakeReady"><p><strong>Ready {dayLabel(date, ready)} at {at(ready)}</strong>
      {ready - plannedReady >= 5 && ` · ${minutesToLabel(ready - plannedReady)} later than planned`}</p>
      <button type="button" className="secondaryButton" aria-pressed={sound} onClick={() => { if (!sound) play(); setSound(!sound); }}>
        {sound ? <Volume2 size={16} /> : <VolumeX size={16} />} {sound ? "Sound on" : "Sound off"}</button></div>
    {heats[0] && next && heats[0].at - now < 60 && <p className="notice bakeHeat"><Flame size={16} />
      {heats[0].cold ? "Turn the oven on" : "Change the oven"} to {Math.round(heats[0].temp)}°F {heats[0].at <= now ? "now" : "at " + at(heats[0].at)}.</p>}
    {!!going.length && <div className="bakeRising">
      <h4>Going now</h4>
      {going.map(t => <div key={t.id}>
        <span><strong>{t.product}</strong><small>{t.name} · until {at(t.end)}</small></span>
        <b className="bakeSmallTimer">{countdown(minuteTime(date, t.end) - clock)}</b>
        {t.kind === "wait" && <span className="button-row">
          <button type="button" aria-label={`Move ${t.product} ${t.name} along 15 minutes sooner`} disabled={t.end - now < 15} onClick={() => addTime(t, -15)}><Minus size={14} /> 15 min</button>
          <button type="button" aria-label={`Give ${t.product} ${t.name} 15 more minutes`} onClick={() => addTime(t, 15)}><Plus size={14} /> 15 min</button>
        </span>}
      </div>)}
    </div>}
    <Timeline tasks={tasks} date={date} now={now} />
    {left.length > 1 && <details open={!demo} className="bakeUpNext"><summary>Still to do ({left.length - 1})</summary>
      <BakeSteps tasks={tasks.filter(t => !t.done && t.id !== next.id)} preheats={[]} date={date} /></details>}
    {!demo && <button type="button" className="secondaryButton" onClick={end}>End bake day</button>}
  </div>;
}

function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function startNow(plans, settings) {
  const date = today(), plan = planFromNow(plans, settings, nowMinute(date));
  return { date, plan };
}

// The public tour uses the same clock and schedule as a bake in progress.
// Keep all demo changes in memory and never acquire a screen wake lock.
export function PracticeBake({ plans, settings }) {
  function begin() {
    const { date, plan } = startNow(plans, settings);
    return newBake(date, plan, bakeDaySettings(settings).preheatMin, true);
  }
  const [progress, setProgress] = useState(begin);
  const [session, setSession] = useState(0);
  function restart() {
    setProgress(begin());
    setSession(value => value + 1);
  }
  return <div className="bakingPlanner bakingPlannerShared">
    <div className="card panel bakeDay">
      <div className="section-head">
        <h3>Bake day in progress</h3>
        <button type="button" className="secondaryButton" onClick={restart}>Restart practice bake</button>
      </div>
      <LiveBake key={session} demo progress={progress} onProgress={setProgress} onFinish={restart}/>
    </div>
  </div>;
}

function StartChoice({ plans, plan, settings, date, onKeep, onStart }) {
  const [instead] = useState(() => startNow(plans, settings));
  const box = useRef(null);
  useEffect(() => { box.current.focus(); }, []);
  const wait = plan.start - nowMinute(date);
  return <div className="bakeChoice" ref={box} tabIndex={-1} role="group" aria-labelledby="bakeChoiceTitle">
    <h3 id="bakeChoiceTitle">{wait > 0 ? `It’s ${minutesToLabel(wait)} too early for this plan` : "This plan’s start time has passed"}</h3>
    <p>To be ready {dayLabel(date, plan.ready)} at {at(plan.ready)}, you {wait > 0 ? "start" : "needed to start"} {dayLabel(date, plan.start)} at {at(plan.start)}.</p>
    <div className="bakeChoices">
      <button type="button" className="primaryButton" onClick={() => onStart(instead)}>
        <strong>Start baking now</strong><span>Ready {dayLabel(instead.date, instead.plan.ready)} at {at(instead.plan.ready)}</span></button>
      <button type="button" className="secondaryButton" onClick={onKeep}>
        <strong>{wait > 0 ? "Keep my plan" : "Choose another time"}</strong><span>{wait > 0 ? `Come back ${dayLabel(date, plan.start)}` : "Go back to the planner"}</span></button>
    </div>
    {instead.plan.late && <p>Starting now means some steps fall during your sleep hours.</p>}
  </div>;
}

function Options({ icon: Icon, title, value, defaultOpen, children }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return <section className="bakeOptions">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Icon size={20} /><span><strong>{title}</strong><small>{value}</small></span>
      <b>{open ? "Close" : "Change"} <ChevronDown size={16} /></b></button>
    {open && <div>{children}</div>}
  </section>;
}

export default function BakeDay({ plans, plan, settings, date, onDate, onSettings, onEditItems, progress, onProgress, onFinish, saveError, sample, saveStatus }) {
  const opt = bakeDaySettings(settings);
  const change = patch => onSettings({ ...opt, ...patch });
  const chillable = plans.filter(canChill);
  const chilled = chillable.some(p => opt.fridge[p.recipe.id]);
  const now = nowMinute(date);
  const [choosing, setChoosing] = useState(false);
  const begin = ({ date: day, plan: from }) => { setChoosing(false); onProgress(newBake(day, from, opt.preheatMin, true)); };
  function startDay() {
    // Close to the planned time, go straight in. Otherwise ask what they meant.
    if (plan.start - now > 60 || now - plan.start > 5) setChoosing(true);
    else onProgress(newBake(date, plan, opt.preheatMin, true));
  }
  const missed = plan.start !== null && now - plan.start > 5;

  if (progress) return <div className="card panel bakeDay"><div className="section-head"><div><h2>Bake day in progress</h2>
    <p>Check off each step. If you’re early or late, the rest of the day moves with you.</p></div></div>
    <LiveBake progress={progress} onProgress={onProgress} onFinish={onFinish}
      onStartNow={plans.length ? () => begin(startNow(plans, settings)) : null} saveError={saveError} sample={sample} saveStatus={saveStatus} /></div>;

  if (!plans.length) return <div className="card panel bakeDay"><h2>Plan your bake day</h2>
    <p>Choose what you’re baking first. Then we’ll work out when to start each dough.</p>
    <button type="button" className="primaryButton" onClick={onEditItems}>Choose what to bake</button></div>;

  return <div className="card panel bakeDay">
    <div className="section-head"><div><h2>Plan your bake day</h2>
      <p>Tell us when it needs to be ready. We’ll work back to when to start each dough.</p></div>
      <button type="button" className="secondaryButton" onClick={onEditItems}>Change what you’re baking</button></div>

    <div className="bakeSetup">
      <fieldset className="bakeMode"><legend>Plan from</legend>
        {[["ready", "When it must be ready"], ["start", "When I can start"]].map(([mode, label]) =>
          <label key={mode}><input type="radio" name="bakeMode" checked={opt.mode === mode} onChange={() => change({ mode })} /><span>{label}</span></label>)}
      </fieldset>
      <label className="field"><span>{opt.mode === "ready" ? "Ready on" : "Start on"}</span>
        <input className="text-field" type="date" value={date} onChange={e => e.target.value && onDate(e.target.value)} /></label>
      <label className="field"><span>{opt.mode === "ready" ? "Ready by" : "Start at"}</span>
        <input className="text-field" type="time" value={opt.mode === "ready" ? opt.readyAt : opt.startAt}
          onChange={e => e.target.value && change(opt.mode === "ready" ? { readyAt: e.target.value } : { startAt: e.target.value })} /></label>
    </div>

    <div className="bakeSleep">
      <label className="bakeCheck"><input type="checkbox" checked={opt.rest} onChange={e => change({ rest: e.target.checked })} /><span>Plan around my sleep</span></label>
      {opt.rest && <><label className="field"><span>In bed</span><input className="text-field" type="time" value={opt.restFrom} onChange={e => e.target.value && change({ restFrom: e.target.value })} /></label>
        <label className="field"><span>Up at</span><input className="text-field" type="time" value={opt.restTo} onChange={e => e.target.value && change({ restTo: e.target.value })} /></label></>}
    </div>

    {!!chillable.length && <Options icon={Snowflake} title="Overnight fridge rise" defaultOpen={chilled}
      value={chilled ? chillable.filter(p => opt.fridge[p.recipe.id]).map(p => p.recipe.name).join(", ") + ` · ${opt.fridgeMin} to ${opt.fridgeMax} hours` : "None. Choose a dough to chill and bake in the morning."}>
      <p className="muted small">Pick doughs whose recipe allows a cold final rise. They bake straight from the fridge.</p>
      <div className="bakeChill">{chillable.map(p => <label className="bakeCheck" key={p.recipe.id}>
        <input type="checkbox" checked={!!opt.fridge[p.recipe.id]} onChange={e => change({ fridge: { ...opt.fridge, [p.recipe.id]: e.target.checked } })} /><span>{p.recipe.name}</span></label>)}</div>
      {chilled && <div className="bakeHours"><NumberField label="Shortest fridge rise (hours)" value={opt.fridgeMin} min={1} max={72} onChange={fridgeMin => change({ fridgeMin, fridgeMax: Math.max(fridgeMin, opt.fridgeMax) })} />
        <NumberField label="Longest fridge rise (hours)" value={opt.fridgeMax} min={opt.fridgeMin} max={72} onChange={fridgeMax => change({ fridgeMax })} /></div>}
    </Options>}
    <Options icon={Package} title="Packing and oven warm-up" value={`${opt.packMin} min to pack each product · ${opt.preheatMin} min to heat the oven`}>
      <div className="bakeHours"><NumberField label="Packing, minutes per product" value={opt.packMin} min={0} max={240} onChange={packMin => change({ packMin })} />
        <NumberField label="Oven warm-up, minutes" value={opt.preheatMin} min={0} max={180} onChange={preheatMin => change({ preheatMin })} /></div>
      <p className="muted small">Set oven space in each recipe, and mixer size and proofing space in Settings.</p></Options>

    {plan.start !== null && <div className="bakeAnswer" aria-live="polite">
      <p>Start <strong>{dayLabel(date, plan.start)} at {at(plan.start)}</strong></p>
      <p>Ready <strong>{dayLabel(date, plan.ready)} at {at(plan.ready)}</strong></p>
    </div>}
    {missed && <p className="notice warning-box"><AlertTriangle size={16} /> That start time has already passed. Pick a later {opt.mode === "ready" ? "ready" : "start"} time, or bake less.</p>}
    {plan.warnings.map(text => <p key={text} className="notice warning-box">{text}</p>)}
    {plan.tip && <p className="notice good-box">Get up at {at(plan.tip.restTo)} and you could bake from the fridge that morning, instead of the day before.{" "}
      <button type="button" className="secondaryButton" onClick={() => change({ restTo: `${String(Math.floor(plan.tip.restTo / 60)).padStart(2, "0")}:${String(plan.tip.restTo % 60).padStart(2, "0")}` })}>Plan it that way</button></p>}

    {!!plan.tasks.length && <>
      <div data-walk="schedule"><Timeline tasks={plan.tasks} date={date} now={now} /></div>
      {choosing ? <StartChoice key={date + plan.start} plans={plans} plan={plan} settings={settings} date={date} onKeep={() => setChoosing(false)} onStart={begin} />
        : <button type="button" className="primaryButton bakeStart" onClick={startDay}><Play size={17} /> Start bake day</button>}
      <p className="muted small">You’ll get a countdown for each step, and the times move with you if you run early or late.</p>
      <BakeSteps tasks={plan.tasks} preheats={plan.preheats} date={date} />
      <p className="muted small">Times are estimates from your recipes and room temperature. Go by how the dough looks and feels.</p>
    </>}
  </div>;
}

function NumberField({ label, value, min, max, onChange }) {
  const [text, setText] = useState(null);
  function commit() {
    if (text !== null && text !== "" && Number.isFinite(Number(text))) onChange(Math.min(max, Math.max(min, Number(text))));
    setText(null);
  }
  return <label className="field"><span>{label}</span><input className="text-field" type="number" inputMode="numeric" min={min} max={max}
    value={text ?? value} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => e.key === "Enter" && commit()} /></label>;
}
