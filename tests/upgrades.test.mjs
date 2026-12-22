import test from "node:test";
import assert from "node:assert/strict";
import { completeSelection, upgradeFlow } from "../server/upgrades.js";
import { subscriptionChange } from "../server/plans.js";
for (const plan of ["basic","growth","pro"]) process.env["STRIPE_"+plan.toUpperCase()+"_PRICE_ID"]="price_"+plan;
const profile = {stripeSubscriptionId:"sub",stripeCustomerId:"customer",subscriptionPlan:"basic",subscriptionStatus:"active",allowedModules:["orders","sales"]};
function subscription(plan="basic") {
  return {id:"sub",customer:"customer",metadata:{uid:"owner",selectedModules:"orders,sales"},status:"active",
    items:{data:[{id:"item",quantity:1,price:{id:"price_"+plan}}]}};
}
const flow = (target,sub=subscription(),p=profile) => upgradeFlow(p,sub,"owner",target,"https://example.com");
test("upgrade uses existing subscription and Stripe confirmation for three upward paths",()=>{
  for (const [from,to] of [["basic","growth"],["basic","pro"],["growth","pro"]]) {
    const result=flow(to,subscription(from),{...profile,subscriptionPlan:from});
    assert.equal(result.type,"subscription_update_confirm");
    assert.deepEqual(result.subscription_update_confirm,{subscription:"sub",items:[{id:"item",price:"price_"+to,quantity:1}]});
    assert.equal(result.after_completion.redirect.return_url,"https://example.com/?subscription=success&upgrade="+to);
  }
});
test("reject mismatched, scheduled and unsupported changes",()=>{
  for(const fields of [{id:"other"},{metadata:{uid:"other"}},{customer:"other"},{status:"past_due"},{schedule:"scheduled"},{cancel_at_period_end:true},{items:{data:[]}}])
    assert.equal(flow("pro",{...subscription(),...fields}),null);
  assert.equal(flow("pro",subscription("growth")),null);
  assert.equal(flow("basic"),null);
  assert.equal(flow("growth",subscription("pro"),{...profile,subscriptionPlan:"pro"}),null);
});
test("fill Growth only after verification, retain original tools and preserve additions on webhook replay",()=>{
  const sub=subscription("growth");
  const growth={...profile,...subscriptionChange(profile,sub,false)};
  const tools=["inventory","pricing","sales","orders"];
  assert.equal(completeSelection(profile,sub,"owner",tools),null);
  for(const bad of [["orders","sales"],["orders","sales","inventory","inventory"],["sales","pricing","inventory","lists"],[...tools,"lists"]])
    assert.equal(completeSelection(growth,sub,"owner",bad),null);
  const saved=completeSelection(growth,sub,"owner",tools);
  assert.deepEqual(saved,["orders","sales","inventory","pricing"]);
  const full={...growth,allowedModules:saved,completedSelection:{subscription:"sub",tools:saved}};
  assert.equal(completeSelection(full,sub,"owner",tools),null);
  assert.deepEqual(subscriptionChange(full,sub,false).allowedModules,saved);
  assert.deepEqual(subscriptionChange(full,subscription(),false).allowedModules,[]);
  assert.equal(subscriptionChange(full,subscription("pro"),false).allowedModules,"all");
});

import { scheduledChange, futureSelection } from "../server/upgrades.js";
for (const [from,target] of [["growth","basic"],["pro","basic"],["pro","growth"]]) {
  test(from+" to "+target+" applies only at verified renewal and survives retries",()=>{
    const tools=["inventory","pricing","orders","sales"].slice(0,target==="basic"?2:4);
    const current={...profile,subscriptionPlan:from,allowedModules:from==="pro"?"all":["orders","sales","inventory","pricing"]};
    const sub={...subscription(from),schedule:"sched",current_period_end:100};
    const schedule={id:"sched",subscription:"sub",status:"active",current_phase:{end_date:100},
      phases:[{start_date:100,items:[{price:"price_"+target,quantity:1}]}]};
    const change=scheduledChange(current,sub,"owner",schedule);
    assert.equal(change.target,target);
    assert.equal(scheduledChange(current,sub,"other",schedule),null);
    assert.equal(scheduledChange(current,sub,"owner",{...schedule,id:"other"}),null);
    assert.equal(futureSelection(current,change,["sales","sales"]),null);
    if(from==="growth") assert.equal(futureSelection(current,change,["sales","calendar"]),null);
    const prepared={...current,pendingSelection:futureSelection(current,change,tools)};
    if(from==="growth") prepared.completedSelection={subscription:"sub",tools:current.allowedModules};
    assert.deepEqual(subscriptionChange(prepared,sub,false).allowedModules,current.allowedModules);
    assert.equal(subscriptionChange(prepared,{...sub,schedule:null},false).pendingSelection,null);
    const renewal={...subscription(target),current_period_start:100};
    const delayed={...prepared,...subscriptionChange(prepared,{...renewal,status:"past_due"},false)};
    for(const before of [prepared,delayed]){
      const result=subscriptionChange(before,renewal,false);
      assert.deepEqual(result.allowedModules,tools);
      assert.equal(result.pendingSelection,null);
      assert.deepEqual(subscriptionChange({...before,...result},renewal,false).allowedModules,tools);
    }
    const missed=subscriptionChange(prepared,{...renewal,current_period_start:101},false);
    assert.deepEqual(missed.allowedModules,[]);
    assert.deepEqual(subscriptionChange({...prepared,...missed},renewal,false).allowedModules,[]);
    assert.deepEqual(completeSelection({...prepared,...missed},renewal,"owner",tools),tools);
  });
}
