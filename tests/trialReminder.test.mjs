import test from "node:test";
import assert from "node:assert/strict";
import {trialWindow,reminderText} from "../src/lib/trialReminder.mjs";
import {summarize} from "../src/lib/trialSummary.mjs";
const day=86400000;
const trial={subscriptionStatus:"trial",onboardingComplete:true,trialEnd:{toMillis:()=>15*day}};
test("only the latest reminder is due and expires at trial end",()=>{
 for(const [left,expected] of [[8,null],[7,7],[4,7],[3,3],[2,3],[1,1],[0.2,1],[0,null],[-1,null]])
   assert.equal(trialWindow(trial,(15-left)*day)?.stage??null,expected);
 for(const changes of [{subscriptionStatus:"admin"},{subscriptionStatus:"active"},{stripeSubscriptionId:"sub"},{onboardingComplete:false},{trialEnd:"bad"}])
   assert.equal(trialWindow({...trial,...changes},14*day),null);
});
test("actual saved work determines recommendations and fallback makes no activity claims",()=>{
 const keys=["sales","orders","pricing","inventory","lists"];
 for(const [n,plan] of [[1,"Basic"],[3,"Growth"],[5,"Pro"]]){
   const summary=summarize(keys.slice(0,n).map(key=>({key,label:key,count:4})));
   assert.ok(reminderText({days:3,stage:3},summary).body.includes(plan));
   assert.equal(reminderText({days:7,stage:7},summary).highlights[0],"sales (4)");
 }
 assert.match(reminderText({days:2,stage:3},null).title,/2 days/);
 assert.match(reminderText({days:1,stage:1},null).body,/stay saved/);
});
