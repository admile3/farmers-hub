import test from "node:test";
import assert from "node:assert/strict";
import {normalizeRecipe,calculateRecipePlan,defaultSettings} from "../src/lib/bakingCalculations.mjs";
import {planBakeDay,planFromNow,divideNote,liveTasks,bakeDaySettings,nowMinute,dayLabel,handsOn} from "../src/lib/bakeDay.mjs";

const bread=(id,process={},rest={})=>normalizeRecipe({id,name:id,unitsLabel:"loaves",preBakeUnitWeight:800,hydrationPct:75,starterPct:20,saltPct:2,
  ovenCapacityUnits:8,batchMaxDoughG:7000,...rest,process:{autolyseMin:30,mixMin:12,bulkMin:300,foldCount:4,foldIntervalMin:30,foldDurationMin:5,
    divideAndPreshapeMin:12,benchRestMin:20,finalShapeMin:18,finalProofMin:180,bakeTempF:475,bakeMin:42,coolMin:120,...process}});
const sour=bread("sourdough");
const pan=bread("pan",{autolyseMin:0,bulkMin:240,foldCount:2,finalProofMin:150,bakeTempF:385,bakeMin:38});
const baguette=bread("baguette",{autolyseMin:25,bulkMin:210,foldCount:3,finalProofMin:75,bakeTempF:480,bakeMin:22,coolMin:45},{preBakeUnitWeight:350,ovenCapacityUnits:18});
const ciabatta=bread("ciabatta",{bulkMin:240,divideAndPreshapeMin:0,benchRestMin:0,finalProofMin:60,bakeTempF:460,bakeMin:24},{preBakeUnitWeight:320,ovenCapacityUnits:30});
const day=(items,bakeDay={},tempF=72)=>{
  const settings={...defaultSettings,proofingCapacityUnits:40,bakeDay};
  return planBakeDay(items.map(([r,q])=>calculateRecipePlan(r,q,{tempF,humidityPct:55},settings)),settings);
};
const four=[[sour,8],[pan,6],[baguette,12],[ciabatta,12]];
const equipment={hands:["baker"],mix:["baker","mixer"],oven:["baker","oven"],bake:["oven"],wait:[]};
function sound(tasks) {
  for(const tool of ["baker","mixer","oven"]) {
    const used=tasks.filter(t=>t.dur && equipment[t.kind].includes(tool)).sort((a,b)=>a.start-b.start);
    used.slice(1).forEach((t,i)=>assert.ok(t.start>=used[i].end,`${tool}: ${used[i].name} overlaps ${t.name}`));
  }
  for(const t of tasks) {
    const before=tasks.find(x=>x.id===t.after);
    if(!before) continue;
    if(t.free) assert.ok(t.start>=before.end);
    else if(!t.lag) assert.equal(t.start,before.end,`${t.product} waits before ${t.name}`);
    else assert.ok(Math.abs(t.start-before.end-t.lag)<=10);
  }
}
test("finishes on time with no double booking and no dough left waiting",()=>{
  for(const tempF of [60,72,85]) for(const options of [{},{rest:false},{fridge:{sourdough:true}},{mode:"start"}]) {
    const plan=day(four,options,tempF);
    assert.ok(plan.tasks.length);
    sound(plan.tasks);
    if(options.mode!=="start") assert.equal(plan.ready,420);
    else assert.ok(plan.start>=360);
  }
});
test("keeps hands-on work out of sleep hours",()=>{
  const plan=day(four,{restFrom:"22:00",restTo:"04:00",fridge:{sourdough:true}});
  assert.deepEqual(plan.warnings,[]);
  for(const t of plan.tasks.filter(t=>handsOn(t) && t.dur)) for(const base of [-1440,0])
    assert.ok(t.end<=base-120 || t.start>=base+240,`${t.name} at ${t.start}`);
});
test("a fridge rise allows a morning bake",()=>{
  const plan=day([[sour,8]],{fridge:{sourdough:true},restTo:"03:00"});
  const rise=plan.tasks.find(t=>t.name==="Rise in the fridge"), bake=plan.tasks.find(t=>t.kind==="bake");
  assert.ok(rise.dur>=480 && rise.dur<=960);
  assert.ok(bake.start>=180);
  assert.ok(day([[sour,8]],{fridge:{sourdough:true},restTo:"04:00"}).tip.restTo<240);
});
test("each mixer batch and oven load gets its own time",()=>{
  const {tasks,warnings}=day([[sour,24]],{rest:false});
  assert.equal(tasks.filter(t=>t.kind==="mix" && t.name.startsWith("Mix dough")).length,3);
  assert.equal(tasks.filter(t=>t.kind==="bake").length,3);
  assert.ok(warnings.some(w=>w.includes("3 oven loads")));
});
test("folds stay inside a short warm rise",()=>{
  const {tasks}=day([[bread("fast",{bulkMin:90,foldCount:4}),4]],{rest:false},85);
  const bulk=tasks.find(t=>t.name==="Bulk rise"), folds=tasks.filter(t=>t.name.startsWith("Fold"));
  assert.equal(folds.length,4);
  assert.ok(folds.every(f=>f.start>=bulk.start && f.end<=bulk.end));
});
test("an impossible sleep plan still gives a schedule and says so",()=>{
  const plan=day([[sour,8]],{restFrom:"08:00",restTo:"06:00"});
  assert.ok(plan.tasks.length);
  assert.match(plan.warnings.join(),/sleep hours/);
});
test("live day follows late, early and slow-dough changes",()=>{
  const {tasks,start}=day([[pan,6]],{rest:false});
  const mix=tasks.find(t=>t.kind==="mix"), find=(list,name)=>list.find(t=>t.name===name);
  const same=liveTasks(tasks,{},start-60);
  assert.deepEqual(same.map(t=>[t.id,t.start,t.end]),tasks.map(t=>[t.id,t.start,t.end]));
  const late=liveTasks(tasks,{done:{[mix.id]:mix.end+20}},mix.end+20);
  assert.equal(find(late,"Divide and pre-shape").start,find(tasks,"Divide and pre-shape").start+20);
  assert.equal(find(late,"Bake").start,find(tasks,"Bake").start+20);
  const early=liveTasks(tasks,{done:{[mix.id]:mix.end-5}},mix.end-5);
  assert.equal(find(early,"Divide and pre-shape").start,find(tasks,"Divide and pre-shape").start-5);
  const bulk=find(tasks,"Bulk rise");
  const slow=liveTasks(tasks,{done:{[mix.id]:mix.end},extra:{[bulk.id]:30}},mix.end);
  assert.equal(find(slow,"Final rise").start,find(tasks,"Final rise").start+30);
  const forgotten=liveTasks(tasks,{},mix.end+90);
  assert.equal(find(forgotten,"Mix dough").start,mix.end+90);
  const held=liveTasks(tasks,{hold:mix.start+15},mix.start);
  assert.equal(find(held,"Mix dough").start,mix.start+15);
});
test("a live day with several doughs never double books the baker",()=>{
  const {tasks}=day(four,{rest:false}), first=tasks.find(t=>handsOn(t));
  const live=liveTasks(tasks,{done:{[first.id]:first.end+40}},first.end+40);
  for(const tool of ["baker","oven"]) {
    const used=live.filter(t=>t.dur && !t.done && equipment[t.kind].includes(tool));
    used.slice(1).forEach((t,i)=>assert.ok(t.start>=used[i].end));
  }
});
test("dates and older settings work",()=>{
  assert.equal(bakeDaySettings({defaultStartTime:"05:30"}).startAt,"05:30");
  assert.equal(nowMinute("2027-01-02",new Date(2027,0,1,23,30).getTime()),-30);
  assert.equal(dayLabel("2027-01-01",-30),"Thursday, Dec 31");
  assert.deepEqual(day([]).tasks,[]);
});
test("dividing shows how many and how heavy each piece is",()=>{
  assert.equal(divideNote(6,"loaves",850),"Divide into 6 loaves, about 850 g (30.0 oz) each");
  assert.equal(divideNote(1,"loaves",850),"Makes 1 loaf, about 850 g (30.0 oz)");
  const {tasks}=day([[pan,6]],{rest:false});
  assert.match(tasks.find(t=>t.name==="Divide and pre-shape").divide,/^Divide into 6 loaves, about 800 g/);
  const noDivide=day([[ciabatta,12]],{rest:false}).tasks;
  assert.match(noDivide.find(t=>t.name==="Divide and shape").divide,/12 loaves, about 320 g/);
});
test("a started step keeps its start and an early start ends the rise",()=>{
  const {tasks}=day([[pan,6]],{rest:false}), find=(list,name)=>list.find(t=>t.name===name);
  const mix=find(tasks,"Mix dough"), bulk=find(tasks,"Bulk rise"), divide=find(tasks,"Divide and pre-shape");
  const running=liveTasks(tasks,{started:{[mix.id]:mix.start+3}},mix.start+5);
  assert.equal(find(running,"Mix dough").end,mix.end+3);
  const folds=Object.fromEntries(tasks.filter(t=>t.name.startsWith("Fold")).map(t=>[t.id,t.end]));
  const early=liveTasks(tasks,{done:{[mix.id]:mix.end,...folds},started:{[divide.id]:divide.start-30}},divide.start-30);
  assert.equal(find(early,"Bulk rise").end,bulk.end-30);
  assert.ok(find(early,"Bulk rise").done);
  assert.equal(find(early,"Bake").start,find(tasks,"Bake").start-30);
});
test("starting now begins now, and says when that runs into sleep",()=>{
  const settings={...defaultSettings,bakeDay:{readyAt:"07:00"}};
  const plans=[calculateRecipePlan(pan,6,{tempF:72,humidityPct:55},settings)];
  const morning=planFromNow(plans,settings,367);
  assert.equal(morning.start,367); assert.equal(morning.late,false);
  for(let minute=300;minute<1440;minute+=7) {
    const plan=planFromNow(plans,settings,minute);
    assert.equal(plan.start,minute);
    sound(plan.tasks);
  }
  const evening=planFromNow(plans,settings,20*60);
  assert.equal(evening.start,20*60); assert.equal(evening.late,true);
});
