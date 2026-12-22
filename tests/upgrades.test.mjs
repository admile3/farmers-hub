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
  assert.deepEqual(subscriptionChange(full,subscription(),false).allowedModules,profile.allowedModules);
  assert.equal(subscriptionChange(full,subscription("pro"),false).allowedModules,"all");
});
