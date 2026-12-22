import test from "node:test";
import assert from "node:assert/strict";
import {businessSummary,loadAccounts,billingSignals} from "../server/business.js";
const now=Date.parse("2026-03-09T04:30:00Z");
const day=86400000;
const base={trialStart:new Date(now-20*day),trialEnd:new Date(now-day),subscriptionStatus:"trial"};
test("Eastern Monday, DST, trial boundaries and linked subscribers",()=>{
 const rows=[
  {...base,subscriptionStatus:"admin"},
  {...base,trialEnd:new Date(now+3*day)},
  {...base,trialEnd:new Date(now+4*day)},
  {...base,trialEnd:new Date(now)},
  {...base,subscriptionStatus:"active",subscriptionPlan:"growth",stripeSubscriptionId:"sub",workspace:{moduleDays:{sales:Math.floor(now/day),orders:Math.floor(now/day)-30}}},
  {...base,subscriptionStatus:"expired",paidConfirmation:"private"}
 ].map((profile,i)=>({profile,created:now-i*3600000}));
 const d=businessSummary(rows,now);
 assert.deepEqual([d.total,d.today,d.week,d.month,d.trials,d.expiring,d.eligible,d.converted],[6,1,1,6,2,1,3,2]);
 assert.equal(d.subscriptions[1].amount,10);
 assert.equal(d.usage.sales,1);
 assert.equal(d.usage.orders,0);
 assert.equal(Object.keys(d.trend).length,14);
 assert.ok(!JSON.stringify(d).includes("private"));
});
test("pagination and missing profiles count signups without granting subscriptions",async()=>{
 const auth={listUsers:async(_,t)=>({users:[{uid:"u",metadata:{creationTime:new Date(now).toISOString()}}],pageToken:t?undefined:"next"})};
 const db={collection:()=>db,doc:()=>db,getAll:async()=>[{data:()=>undefined}]};
 const d=businessSummary(await loadAccounts(auth,db),now);
 assert.equal(d.today,2);
 assert.equal(d.eligible,0);
 assert.equal(d.reporting,0);
});
test("only verified matching cancellations within 30 days are reported",async()=>{
 const sub={ended_at:now/1000,metadata:{verifiedCheckout:"1"},items:{data:[{price:{id:"price"}}]}};
 const stripe={subscriptions:{list:()=>[sub,{...sub,metadata:{}},{...sub,ended_at:(now-31*day)/1000}]}};
 assert.deepEqual((await billingSignals(stripe,now,{basic:"price"})).ended,[{plan:"basic",end:now}]);
 assert.deepEqual((await billingSignals(stripe,now,{basic:"other"})).ended,[]);
});
import {milestones,movement,history} from "../server/business.js";
test("trial health and independent milestones exclude admins and separate unavailable reads",()=>{
 const profile={...base,trialEnd:new Date(now+3*day),onboardingComplete:true};
 const rows=[0,1,2,3,9,10,11,undefined].map(records=>({profile,records,created:now-day,last:records===11?now:now-day}));
 rows.push({profile:{subscriptionStatus:"admin"},created:now});
 const {health,funnel}=milestones(rows,now);
 assert.deepEqual(health,{none:1,low:2,moderate:3,high:1,ending:1,unknown:1});
 assert.deepEqual(funnel,{registered:8,setup:8,saved:6,returned:1,paid:0,unknown:1});
});
test("linked transitions record net movement only once",()=>{
 const paid={subscriptionStatus:"active",subscriptionPlan:"basic",stripeSubscriptionId:"s"};
 const pro={...paid,subscriptionPlan:"pro"};
 assert.deepEqual(movement(base,paid),{subscribers:1,mrr:5});
 assert.equal(movement(paid,paid),null);
 assert.deepEqual(movement(paid,pro),{subscribers:0,mrr:10});
 assert.deepEqual(movement(pro,paid),{subscribers:0,mrr:-10});
 assert.deepEqual(movement(pro,base),{subscribers:-1,mrr:-15});
});
test("snapshots preserve daily movement and overwrite same-day totals",async()=>{
 let data={mrr:5,subscribers:1};
 const db={collection:()=>db,doc:()=>db,id:"2026-03-09",parent:null,set:async(v,o)=>{assert.ok(o.merge);Object.assign(data,v)},orderBy:()=>db,limit:()=>db,get:async()=>({docs:[{data:()=>data}]})};
 db.parent=db;
 for(const n of [1,2]) assert.deepEqual(await history(db,now,{subscriptions:[{amount:n*5,count:n}]}),[{date:db.id,revenue:n*5,active:n,mrr:5,subscribers:1}]);
});
test("billing signals ignore unrelated checkouts",async()=>{
 const sub={status:"active",start_date:now/1000,cancel_at_period_end:true,metadata:{verifiedCheckout:"1"},items:{data:[{price:{id:"price"}}]}};
 const stripe={subscriptions:{list:()=>[sub,{...sub,status:"past_due"},{...sub,metadata:{}}]}};
 assert.deepEqual(await billingSignals(stripe,now,{basic:"price"}),{recent:1,scheduled:1,overdue:1,ended:[]});
});
