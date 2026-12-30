import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Flame, Minus, Play, Plus, Undo2 } from "lucide-react";
import { minutesToClock, minutesToLabel } from "../lib/bakingCalculations.mjs";
import { bakeDaySettings, canChill, dayLabel, handsOn, liveTasks, nowMinute, preheatTimes, DAY } from "../lib/bakeDay.mjs";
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

function until(minutes) {
  if (minutes < 1) return "now";
  return "in " + minutesToLabel(minutes);
}

function LiveBake({ progress, onProgress, onFinish, saveError }) {
  const { date, tasks: planned } = progress;
  const [now, setNow] = useState(() => nowMinute(date));
  useEffect(() => {
    const tick = () => setNow(nowMinute(date));
    tick();
    const timer = setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [date]);
  const tasks = useMemo(() => liveTasks(planned, progress, now), [planned, progress, now]);
  const steps = tasks.filter(t => handsOn(t) && t.dur > 0);
  const left = steps.filter(t => !t.done);
  const next = left[0];
  const rising = tasks.filter(t => !handsOn(t) && t.dur > 0 && !t.done && t.start <= now &&
    (!t.after || tasks.find(x => x.id === t.after)?.done));
  const heats = preheatTimes(tasks, progress.preheatMin).filter(p => p.at > now - 20);
  const ready = Math.max(...tasks.map(t => t.end));
  const plannedReady = Math.max(...planned.map(t => t.end));
  const over = next && tasks.find(t => t.id === next.after);
  const waiting = over?.rise ? Math.round(Math.max(now, next.start) - over.end) : 0;

  function finish(task) {
    onProgress({ ...progress, hold: null, done: { ...progress.done, [task.id]: nowMinute(date) }, order: [...progress.order, task.id] });
  }
  function undo() {
    const order = progress.order.slice(0, -1), done = { ...progress.done };
    delete done[progress.order.at(-1)];
    onProgress({ ...progress, done, order });
  }
  function addTime(task, minutes) {
    const total = (progress.extra[task.id] || 0) + minutes;
    onProgress({ ...progress, extra: { ...progress.extra, [task.id]: total } });
  }
  function end() {
    if (left.length && !window.confirm("End this bake day? Your checked-off steps will be cleared. Your recipes and plan stay the same.")) return;
    onProgress(null);
  }

  return <div className="bakeLive">
    {saveError && <p role="alert" className="notice warning-box">{saveError}</p>}
    <div className="bakeNext" aria-live="polite">
      {next ? <>
        <p className="bakeWhen">{next.start <= now ? "Do this now" : `Next, ${until(next.start - now)}`}</p>
        <h3>{next.name}</h3>
        <p>{next.product} · {next.qty} {next.unit}{next.note ? " · " + next.note : ""}</p>
        <p className="bakeClock">{at(next.start)} · {minutesToLabel(next.dur)}</p>
        {waiting >= 10 && <p className="notice warning-box">This dough is {waiting} minutes past its rise. Do it next, or chill it.</p>}
        <div className="button-row">
          <button type="button" className="primaryButton" onClick={() => finish(next)}><CheckCircle2 size={18} /> Done</button>
          <button type="button" className="secondaryButton"
            onClick={() => onProgress({ ...progress, hold: Math.max(now, next.start) + 15 })}><Clock size={16} /> I need 15 more minutes</button>
          {!!progress.order.length && <button type="button" className="secondaryButton" onClick={undo}><Undo2 size={16} /> Undo last</button>}
        </div>
      </> : <>
        <h3>That’s everything. Nice bake!</h3>
        <div className="button-row">
          <button type="button" className="primaryButton" onClick={onFinish}>Record what you baked</button>
          <button type="button" className="secondaryButton" onClick={undo}><Undo2 size={16} /> Undo last</button>
        </div>
      </>}
    </div>
    <p className="bakeReady"><strong>Ready {dayLabel(date, ready)} at {at(ready)}</strong>
      {ready - plannedReady >= 5 && ` · ${minutesToLabel(ready - plannedReady)} later than planned`}</p>
    {heats[0] && next && heats[0].at - now < 60 && <p className="notice bakeHeat"><Flame size={16} />
      {heats[0].cold ? "Turn the oven on" : "Change the oven"} to {Math.round(heats[0].temp)}°F {heats[0].at <= now ? "now" : "at " + at(heats[0].at)}.</p>}
    {!!rising.length && <div className="bakeRising">
      <h4>Going now</h4>
      {rising.map(t => <div key={t.id}>
        <span><strong>{t.product}</strong><small>{t.name} · until {at(t.end)}{t.end > now ? `, ${minutesToLabel(t.end - now)} left` : ""}</small></span>
        {t.kind === "wait" && <span className="button-row">
          <button type="button" aria-label={`Move ${t.product} ${t.name} along 15 minutes sooner`} disabled={t.end - now < 15} onClick={() => addTime(t, -15)}><Minus size={14} /> 15 min</button>
          <button type="button" aria-label={`Give ${t.product} ${t.name} 15 more minutes`} onClick={() => addTime(t, 15)}><Plus size={14} /> 15 min</button>
        </span>}
      </div>)}
    </div>}
    <Timeline tasks={tasks} date={date} now={now} />
    {left.length > 1 && <details open className="bakeUpNext"><summary>Still to do ({left.length - 1})</summary>
      <BakeSteps tasks={tasks.filter(t => !t.done && t.id !== next.id)} preheats={[]} date={date} /></details>}
    <button type="button" className="secondaryButton" onClick={end}>End bake day</button>
  </div>;
}

export default function BakeDay({ plans, plan, settings, date, onDate, onSettings, onEditItems, progress, onProgress, onFinish, saveError }) {
  const opt = bakeDaySettings(settings);
  const change = patch => onSettings({ ...opt, ...patch });
  const chillable = plans.filter(canChill);
  const chilled = chillable.some(p => opt.fridge[p.recipe.id]);
  const now = nowMinute(date);
  const missed = plan.start !== null && now - plan.start > 5;

  if (progress) return <div className="card panel bakeDay"><div className="section-head"><div><h2>Bake day in progress</h2>
    <p>Check off each step. If you’re early or late, the rest of the day moves with you.</p></div></div>
    <LiveBake progress={progress} onProgress={onProgress} onFinish={onFinish} saveError={saveError} /></div>;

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

    {!!chillable.length && <details className="bakeMore" open={chilled || undefined}><summary>Let a dough rise overnight in the fridge</summary>
      <p className="muted small">Pick doughs whose recipe allows a cold final rise. They bake straight from the fridge.</p>
      <div className="bakeChill">{chillable.map(p => <label className="bakeCheck" key={p.recipe.id}>
        <input type="checkbox" checked={!!opt.fridge[p.recipe.id]} onChange={e => change({ fridge: { ...opt.fridge, [p.recipe.id]: e.target.checked } })} /><span>{p.recipe.name}</span></label>)}</div>
      {chilled && <div className="bakeHours"><NumberField label="Shortest fridge rise (hours)" value={opt.fridgeMin} min={1} max={72} onChange={fridgeMin => change({ fridgeMin, fridgeMax: Math.max(fridgeMin, opt.fridgeMax) })} />
        <NumberField label="Longest fridge rise (hours)" value={opt.fridgeMax} min={opt.fridgeMin} max={72} onChange={fridgeMax => change({ fridgeMax })} /></div>}
    </details>}
    <details className="bakeMore"><summary>Packing and oven time</summary>
      <div className="bakeHours"><NumberField label="Packing, minutes per product" value={opt.packMin} min={0} max={240} onChange={packMin => change({ packMin })} />
        <NumberField label="Oven warm-up, minutes" value={opt.preheatMin} min={0} max={180} onChange={preheatMin => change({ preheatMin })} /></div>
      <p className="muted small">Set oven space in each recipe, and mixer size and proofing space in Settings.</p></details>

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
      <button type="button" className="primaryButton bakeStart" onClick={() => onProgress({ date, preheatMin: opt.preheatMin, tasks: plan.tasks, done: {}, extra: {}, hold: null, order: [] })}>
        <Play size={17} /> Start bake day</button>
      <p className="muted small">Starting lets you check off steps and adjusts the times as you go.</p>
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
