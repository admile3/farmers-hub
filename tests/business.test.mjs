import test from "node:test";
import assert from "node:assert/strict";
import {businessSummary,loadAccounts,cancellations} from "../server/business.js";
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
 assert.deepEqual(await cancellations(stripe,now,{basic:"price"}),[{plan:"basic",end:now}]);
 assert.deepEqual(await cancellations(stripe,now,{basic:"other"}),[]);
});
