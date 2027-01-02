// Plans a bake day around when it must be ready. Rise times stay fixed. Doughs slide
// in time until the baker, mixer and oven are each free when they are needed.
// Times are minutes from midnight at the start of the production date. Negative is the day before.
export const DAY=1440;
export const defaultBakeDay={
  mode:"ready", readyAt:"07:00", startAt:"06:00",
  rest:true, restFrom:"22:00", restTo:"04:00",
  packMin:10, preheatMin:45, fridge:{}, fridgeMin:8, fridgeMax:16
};
const clock=value=>{const [h,m]=String(value||"0:0").split(":").map(Number);return (h||0)*60+(m||0)};
const up5=n=>Math.ceil((Number(n)||0)/5)*5;
const near5=n=>n>0?Math.max(5,Math.round(n/5)*5):0;
const HEAT_CHANGE=15, OVEN_STAYS_HOT=60;

export function bakeDaySettings(settings={}) {
  const saved=settings.bakeDay || {};
  const next={...defaultBakeDay,startAt:settings.defaultStartTime || defaultBakeDay.startAt,...saved,
    fridge:{...saved.fridge}};
  for(const key of ["packMin","preheatMin"]) next[key]=Math.max(0,Number(next[key])||0);
  next.fridgeMin=Math.min(72,Math.max(1,Number(next.fridgeMin)||8));
  next.fridgeMax=Math.min(72,Math.max(next.fridgeMin,Number(next.fridgeMax)||next.fridgeMin));
  return next;
}
const number=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:0});
export function divideNote(count,unit,grams) {
  if(!(count>0)) return "";
  const name=count===1?unit.replace(/ves$/,"f").replace(/([^s])s$/,"$1"):unit;
  const weight=grams>0?`about ${number(grams)} g (${(grams/28.3495).toFixed(1)} oz)`:"";
  if(count===1) return `Makes 1 ${name}${weight?", "+weight:""}`;
  return `Divide into ${number(count)} ${name}${weight?", "+weight+" each":""}`;
}
export const canChill=plan=>!plan.tasks && plan.recipe.process.finalProofMin>0;

// kind: hands (baker), mix (baker + mixer), oven (baker + oven, door open), bake (oven), wait
const uses={hands:["baker"],mix:["baker","mixer"],oven:["baker","oven"],bake:["oven"],wait:[]};
export const handsOn=task=>uses[task.kind].includes("baker");

function buildChain(plan,opt) {
  const {recipe}=plan, p=recipe.process, tasks=[];
  let at=0, last=null;
  const add=(name,kind,dur,extra={})=>{
    const task={id:recipe.id+":"+tasks.length,recipeId:recipe.id,product:recipe.name,qty:plan.quantity,
      unit:recipe.unitsLabel || "units",name,kind,at,dur,after:last,lag:0,note:"",flex:0,...extra};
    tasks.push(task);
    if(!extra.side) {at+=dur; last=task.id;}
    return task;
  };
  const bake=(name,minutes,temp,note="")=>{
    add("Load oven","oven",5,{temp,note:[Math.round(temp)+"°F",note].filter(Boolean).join(" · ")});
    const time=Math.max(1,Math.round(minutes));
    add(name,"bake",time,{temp,note:Math.round(temp)+"°F"});
    // Keep the exact bake time and round off here, so other steps land on five-minute marks.
    add("Take out of oven","oven",5+(5-time%5)%5,{temp});
  };
  if(plan.tasks) {
    for(const step of plan.tasks) {
      const minutes=Math.round(Number(step.duration)||0);
      if(step.resource==="oven") bake(step.name,minutes,Number(step.temp)||plan.bakeTempF||350,(step.note||"").replace(/^\d+°F( · )?/,""));
      else add(step.name,step.resource==="mixer"?"mix":step.resource==="baker"?"hands":"wait",
        step.resource==="passive"?near5(minutes):up5(minutes),
        {note:step.note||"",...(step.divide?{divide:divideNote(plan.quantity,recipe.unitsLabel||"pieces",step.divide.each)}:{})});
    }
  } else {
    const rest=recipe.mixingMethod==="straight"?0:near5(p.autolyseMin);
    if(plan.preferment) {
      add("Mix "+plan.preferment.label+" by hand","hands",plan.preferment.mix,{note:plan.preferment.mixNote});
      add("Ferment "+plan.preferment.label,"wait",plan.preferment.ferment);
    }
    if(rest) {
      const names={fermentolyse:"Fermentolyse",saltolyse:"Saltolyse"};
      const label=names[recipe.mixingMethod] || "Autolyse";
      add(plan.preferment?"Prepare "+label.toLowerCase():"Mix flour and water","mix",5,
        {note:plan.preferment?.restNote || "Starts the "+label.toLowerCase()});
      add(label+" rest","wait",rest);
    }
    const batches=Math.max(1,plan.batchesByMixer);
    const mixName=plan.preferment?"Mix final dough":"Mix dough";
    for(let i=1;i<=batches;i++) add(batches>1?mixName+", batch "+i+" of "+batches:mixName,"mix",up5(p.mixMin),
      plan.preferment?{note:plan.preferment.finalNote}:
      {note:Math.round(plan.doughWeight/batches)+" g dough"});
    const mixed=last, start=at, bulk=near5(plan.bulkMin);
    if(bulk) add("Bulk rise","wait",bulk,{rise:true});
    const folds=Math.max(0,Math.floor(Number(p.foldCount)||0)), foldMin=up5(p.foldDurationMin)||5;
    // Warm rooms shorten the rise. Close up the folds so they still fit inside it.
    const gap=Math.min(Number(p.foldIntervalMin)||30,Math.floor((bulk-foldMin)/(folds+1)/5)*5);
    if(gap>=foldMin) for(let i=1;i<=folds;i++)
      add("Fold "+i,"hands",foldMin,{at:start+i*gap,after:mixed,lag:i*gap,flex:10,side:true});
    const divide=divideNote(plan.quantity,recipe.unitsLabel||"units",plan.doughWeight/plan.quantity);
    if(p.divideAndPreshapeMin>0) add("Divide and pre-shape","hands",up5(p.divideAndPreshapeMin),{divide});
    if(p.benchRestMin>0) add("Bench rest","wait",near5(p.benchRestMin));
    if(p.finalShapeMin>0) add(p.divideAndPreshapeMin>0?"Final shape":"Divide and shape","hands",up5(p.finalShapeMin),
      p.divideAndPreshapeMin>0?{}:{divide});
    const chill=canChill(plan) && opt.fridge[recipe.id];
    const proof=chill?opt.fridgeMin*60:near5(plan.finalProofMin);
    if(proof) add(chill?"Rise in the fridge":"Final rise","wait",proof,
      {rise:true,proof:!chill,...(chill?{stretch:(opt.fridgeMax-opt.fridgeMin)*60,least:proof}:{})});
    for(let i=1;i<=plan.ovenLoads;i++)
      bake(plan.ovenLoads>1?`Bake, load ${i} of ${plan.ovenLoads}`:"Bake",plan.bakeMin,plan.bakeTempF);
    if(p.coolMin>0) add("Cool","wait",near5(p.coolMin));
  }
  return {tasks,length:at,last,recipeId:recipe.id};
}

const overlaps=(a,b,c,d)=>a<d && b>c;
function restWindows(opt) {
  if(!opt.rest) return [];
  const from=clock(opt.restFrom); let to=clock(opt.restTo);
  if(from===to) return [];
  if(to<from) to+=DAY;
  return Array.from({length:12},(_,i)=>[from+(i-7)*DAY,to+(i-7)*DAY]);
}

function placeTasks(tasks,offset,busy,ctx) {
  const placed=[], booked=busy.filter(t=>t.kind!=="wait" && t.dur);
  for(const task of tasks) {
    let found=null;
    for(const nudge of task.flex?[0,5,-5,10,-10]:[0]) {
      const start=offset+task.at+nudge, end=start+task.dur;
      const needs=uses[task.kind];
      if(needs.includes("baker") && task.dur && ctx.rest.some(([a,b])=>overlaps(start,end,a,b))) continue;
      const clash=list=>list.some(other=>{
        if(!needs.length || !uses[other.kind].some(r=>needs.includes(r))) return false;
        const oven=needs.includes("oven") && uses[other.kind].includes("oven") && other.recipeId!==task.recipeId
          && Math.abs(other.temp-task.temp)>=25 ? HEAT_CHANGE : 0;
        if(overlaps(start,end,other.start,other.end)) return true;
        return oven && overlaps(start,end,other.start-oven,other.end+oven);
      });
      if(clash(booked) || clash(placed)) continue;
      found={...task,start,end}; break;
    }
    if(!found) return null;
    placed.push(found);
  }
  // Someone has to be awake to turn a cold oven on.
  const ovens=[...busy,...placed].filter(t=>t.kind==="oven");
  for(const load of placed.filter(t=>t.name==="Load oven")) {
    if(ovens.some(t=>t!==load && t.end<=load.start && load.start-t.end<=OVEN_STAYS_HOT)) continue;
    const on=load.start-ctx.preheat;
    if(ctx.rest.some(([a,b])=>on>a && on<b)) return null;
  }
  return placed;
}
export function peakProof(tasks) {
  const rises=tasks.filter(t=>t.proof);
  return Math.max(0,...rises.map(r=>rises.filter(t=>t.start<=r.start && t.end>r.start).reduce((n,t)=>n+t.qty,0)));
}

function placeProduct(chain,deadline,busy,ctx) {
  let pack=null, latest=deadline;
  const fits=placed=>!placed || (ctx.proofCap && placed.some(t=>t.proof && t.qty<=ctx.proofCap)
    && peakProof([...busy,...placed])>ctx.proofCap) ? null : placed;
  const base=chain.tasks;
  const stretch=base.findIndex(t=>t.stretch!==undefined);
  for(let end=deadline;end>deadline-ctx.lookBack;end-=5) {
    if(ctx.packMin) {
      const box={id:chain.recipeId+":pack",recipeId:chain.recipeId,product:base[0].product,qty:base[0].qty,unit:base[0].unit,
        name:"Pack and label",kind:"hands",at:0,dur:ctx.packMin,after:chain.last,lag:0,flex:0,note:"",free:true};
      const got=placeTasks([box],end-ctx.packMin,busy,ctx);
      if(!got) continue;
      pack=got; latest=end-ctx.packMin;
    } else latest=end;
    break;
  }
  if(ctx.packMin && !pack) return null;
  const taken=pack?[...busy,...pack]:busy;
  for(let end=latest;end>latest-ctx.lookBack;end-=5) {
    if(stretch<0) {
      const got=fits(placeTasks(base,end-chain.length,taken,ctx));
      if(got) return pack?[...got,...pack]:got;
      continue;
    }
    const tail=placeTasks(base.slice(stretch+1),end-chain.length,taken,ctx);
    if(!tail) continue;
    for(let extra=0;extra<=base[stretch].stretch;extra+=15) {
      const head=placeTasks(base.slice(0,stretch),end-chain.length-extra,[...taken,...tail],ctx);
      if(!head) continue;
      const rise={...base[stretch],start:end-chain.length-extra+base[stretch].at,dur:base[stretch].dur+extra};
      rise.end=rise.start+rise.dur;
      return [...head,rise,...tail,...(pack||[])];
    }
  }
  return null;
}

function orderings(chains) {
  if(chains.length<=4) {
    const all=list=>list.length<2?[list]:list.flatMap((x,i)=>all([...list.slice(0,i),...list.slice(i+1)]).map(r=>[x,...r]));
    return all(chains);
  }
  const long=chains.slice().sort((a,b)=>b.length-a.length);
  const result=[long,long.slice().reverse(),chains];
  // Try each product first in turn, then keep the longest-first order for the rest.
  for(const c of long.slice(1,9)) result.push([c,...long.filter(x=>x!==c)]);
  return result;
}
function solve(chains,deadline,ctx,orders=orderings(chains)) {
  let best=null;
  for(const order of orders) {
    let busy=[];
    for(const chain of order) {
      const got=placeProduct(chain,deadline,busy,ctx);
      if(!got) {busy=null;break}
      busy=[...busy,...got];
    }
    if(!busy) continue;
    const start=Math.min(...busy.map(t=>t.start));
    const fresh=busy.filter(t=>t.kind==="bake").reduce((n,t)=>n+deadline-t.end,0);
    const score=deadline-start+fresh*.05;
    if(!best || score<best.score) best={score,start,tasks:busy,order};
  }
  return best;
}

export function sortTasks(tasks) {
  return tasks.slice().sort((a,b)=>a.start-b.start || a.end-b.end || a.product.localeCompare(b.product));
}

export function planBakeDay(plans,settings) {
  const opt=bakeDaySettings(settings);
  const active=plans.filter(p=>p.quantity>0 && (!p.tasks || p.tasks.length));
  if(!active.length) return {tasks:[],warnings:[],tip:"",start:null,ready:null,peak:0,preheats:[]};
  const chains=active.map(plan=>buildChain(plan,opt));
  const longest=Math.max(...chains.map(c=>c.length+(c.tasks.find(t=>t.stretch!==undefined)?.stretch||0)));
  const warnings=active.flatMap(p=>(p.preferment?.warnings || []).map(w=>p.recipe.name+": "+w));
  const cap=Math.max(0,Number(settings.proofingCapacityUnits)||0);
  const full={rest:restWindows(opt),preheat:opt.preheatMin,packMin:up5(opt.packMin),proofCap:cap,lookBack:3*DAY+longest};
  const attempts=[[full,""],
    [{...full,proofCap:0},"These doughs won’t all fit in your proofing space. Free up more room, chill a dough or make fewer."],
    [{...full,rest:[]},"This bake doesn’t fit around your sleep hours, so some steps land during them. Try a fridge rise or a later ready time."],
    [{...full,rest:[],proofCap:0},"This bake doesn’t fit around your sleep hours or your proofing space. Try a fridge rise, a later ready time or fewer items."]];
  let best=null;
  for(const [ctx,message] of attempts) {
    if(opt.mode==="start") {
      const from=clock(opt.startAt);
      // Without fixed hours one answer fits any time of day, so move it to the chosen start.
      const free=solve(chains,0,{...ctx,rest:[]});
      if(!free) continue;
      let deadline=from-free.start;
      if(ctx.rest.length) {
        const orders=[free.order];
        best=null;
        for(let tries=0;tries<200 && !best;tries++,deadline+=15) {
          const got=solve(chains,deadline,ctx,orders);
          if(got && got.start>=from) best={...got,deadline};
        }
      } else best={...free,start:from,deadline,tasks:free.tasks.map(t=>({...t,start:t.start+deadline,end:t.end+deadline}))};
    } else {
      const deadline=clock(opt.readyAt);
      const got=solve(chains,deadline,ctx);
      best=got && {...got,deadline};
    }
    if(best) {if(message) warnings.push(message); break;}
  }
  if(!best) return {tasks:[],warnings:["We couldn’t fit this bake together. Check the times in each recipe."],tip:"",start:null,ready:null,peak:0,preheats:[]};
  const tasks=sortTasks(best.tasks);
  if(cap) for(const plan of active) if(!plan.tasks && !opt.fridge[plan.recipe.id] && plan.quantity>cap)
    warnings.push(`${plan.recipe.name} needs room for ${plan.quantity} and you have space for ${cap}. Check your proofing space in Settings.`);
  for(const plan of active) if(!plan.tasks && plan.ovenLoads>1 && !opt.fridge[plan.recipe.id]) {
    const loads=tasks.filter(t=>t.recipeId===plan.recipe.id && t.name==="Load oven");
    const late=loads.at(-1).start-loads[0].start;
    if(late>=20) warnings.push(`${plan.recipe.name} takes ${plan.ovenLoads} oven loads, so the last one waits ${late} minutes after its rise. Chill it while it waits.`);
  }
  let tip="";
  if(opt.mode==="ready" && opt.rest && active.some(p=>canChill(p) && opt.fridge[p.recipe.id])) {
    const early=tasks.filter(t=>t.kind==="bake" && t.end<=clock(opt.restTo) && opt.fridge[t.recipeId]);
    if(early.length) for(const sooner of [30,60,90,120]) {
      const restTo=clock(opt.restTo)-sooner;
      if(restTo<0) break;
      const got=solve(chains,best.deadline,{...full,rest:restWindows({...opt,restTo:Math.floor(restTo/60)+":"+restTo%60})});
      if(got && early.every(t=>got.tasks.some(x=>x.id===t.id && x.start>=restTo))) {tip={restTo};break;}
    }
  }
  return {tasks,warnings,tip,start:tasks[0].start,ready:Math.max(...tasks.map(t=>t.end)),peak:peakProof(tasks),
    preheats:preheatTimes(tasks,opt.preheatMin)};
}

// Start a bake right away. If it can't fit around sleep from here, say so and use the sleep hours.
export function planFromNow(plans,settings,minute) {
  const bakeDay={...bakeDaySettings(settings),mode:"start",startAt:Math.floor(minute/60)+":"+minute%60};
  const rested=planBakeDay(plans,{...settings,bakeDay});
  if(rested.start!==null && rested.start<=minute+15 && !(bakeDay.rest && rested.warnings.some(w=>w.includes("sleep hours")))) {
    // Begin this minute, even if that nudges a step a few minutes into the sleep hours.
    const by=rested.start-minute, tasks=rested.tasks.map(t=>({...t,start:t.start-by,end:t.end-by}));
    const late=tasks.some(t=>handsOn(t) && t.dur && restWindows(bakeDay).some(([a,b])=>overlaps(t.start,t.end,a,b)));
    return {...rested,tasks,start:minute,ready:rested.ready-by,preheats:preheatTimes(tasks,bakeDay.preheatMin),late};
  }
  return {...planBakeDay(plans,{...settings,bakeDay:{...bakeDay,rest:false}}),late:bakeDay.rest};
}

export function preheatTimes(tasks,minutes) {
  const out=[], ovens=tasks.filter(t=>t.kind==="oven").sort((a,b)=>a.start-b.start);
  let previous=null;
  for(const t of ovens) {
    if(t.name==="Load oven") {
      if(!previous || t.start-previous.end>OVEN_STAYS_HOT) out.push({at:t.start-minutes,temp:t.temp,cold:true});
      else if(Math.abs(previous.temp-t.temp)>=1) out.push({at:previous.end,temp:t.temp,cold:false});
    }
    previous=t;
  }
  return out;
}

// During the bake: keep the order, start each step when the one before it really finished.
// done: {taskId: minute finished}. started: {taskId: minute the baker began it}. extra: {taskId: minutes added to a rise}. hold: nothing new starts before this minute.
export function liveTasks(planned,{done={},started={},extra={},hold=null}={},now) {
  // Starting the next step ends the rise or bake before it, even if the timer had time left.
  const closed=new Map();
  for(const t of planned) if(t.after && !t.lag) {
    const when=started[t.id] ?? done[t.id];
    if(when!==undefined) closed.set(t.after,when);
  }
  const free={baker:-Infinity,mixer:-Infinity,oven:-Infinity}, byId=new Map();
  const original=new Map(planned.map(t=>[t.id,t]));
  const result=[];
  for(const task of sortTasks(planned)) {
    const before=byId.get(task.after), was=original.get(task.after);
    const needs=uses[task.kind], active=needs.includes("baker") && task.dur>0;
    let start=task.start;
    if(before) {
      const slack=task.start-(was.end+task.lag);
      start=task.free?Math.max(task.start,before.end):before.end+task.lag+slack;
      if(!task.free && task.flex===0) start=Math.max(start,before.end);
    }
    const finished=Object.hasOwn(done,task.id);
    const ready=start;
    if(finished) {
      const end=done[task.id];
      start=Math.min(Math.max(start,before && !task.lag?before.end:-Infinity),end-Math.min(task.dur,1));
      const row={...task,start,end,done:true,ready,late:0};
      byId.set(task.id,row); result.push(row);
      for(const r of needs) free[r]=Math.max(free[r],end);
      continue;
    }
    for(const r of needs) start=Math.max(start,free[r]);
    const begun=active && Object.hasOwn(started,task.id);
    if(begun) start=started[task.id];
    else if(active) start=Math.max(start,now,hold??-Infinity);
    let dur=task.dur+(extra[task.id]||0);
    // A fridge rise can absorb a late start, down to its shortest time.
    if(task.least) dur=Math.max(task.least,task.end-start)+(extra[task.id]||0);
    let end=active?Math.max(start+dur,now):start+dur;
    if(!active && closed.has(task.id)) end=Math.max(start,Math.min(end,closed.get(task.id)));
    // Rises, rests and baking pass by themselves once the step before them is ticked off.
    const passed=!active && (!before || before.done) && (end<=now || closed.has(task.id));
    const row={...task,start,end,dur,done:passed,begun,ready,late:before && active?Math.round(start-ready):0};
    byId.set(task.id,row); result.push(row);
    for(const r of needs) free[r]=Math.max(free[r],end);
  }
  return sortTasks(result);
}

export function nowMinute(date,time=Date.now()) {
  const at=new Date(time);
  const [y,m,d]=String(date).split("-").map(Number);
  return Math.round((Date.UTC(at.getFullYear(),at.getMonth(),at.getDate())-Date.UTC(y,m-1,d))/60000)+at.getHours()*60+at.getMinutes();
}
export function minuteTime(date,minute) {
  const [y,m,d]=String(date).split("-").map(Number);
  return new Date(y,m-1,d,0,minute).getTime();
}
export function dayLabel(date,minute) {
  const [y,m,d]=String(date).split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d+Math.floor(minute/DAY))).toLocaleDateString("en-US",
    {weekday:"long",month:"short",day:"numeric",timeZone:"UTC"});
}
