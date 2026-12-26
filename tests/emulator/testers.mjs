// Run with the Firestore emulator on loopback, never a production project.
import assert from "node:assert/strict";
import {initializeApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {manageTester} from "../../server/testers.js";
import {getAccessStatus} from "../../src/lib/access.mjs";
import {trialWindow} from "../../src/lib/trialReminder.mjs";
import {loadAccounts} from "../../server/business.js";

assert.match(process.env.FIRESTORE_EMULATOR_HOST || "",/^127\.0\.0\.1:\d+$/);
const db=getFirestore(initializeApp({projectId:"demo-toolkit"}));
const id=Date.now().toString();
const user=name=>({uid:name+id,email:name+"@example.org",displayName:"Sample Baker",metadata:{}});
const admin=user("admin"),friend=user("friend");
const auth={getUserByEmail:async()=>friend,listUsers:async()=>({users:[friend]})};
const ref=u=>db.doc("users/"+u.uid+"/account/profile");
const read=async()=> (await ref(friend).get()).data();
const request=(action,extra={},actor=admin)=>manageTester({actor,auth,db,
  body:{action,email:friend.email,uid:friend.uid,...extra}});
await ref(admin).set({subscriptionStatus:"admin"});
await ref(friend).set({subscriptionStatus:"admin"});
await assert.rejects(request("grant"),{status:409});
for(const base of [
  {subscriptionStatus:"trial",trialEnd:new Date(Date.now()+86400000).toISOString()},
  {subscriptionStatus:"trial",trialEnd:"2020-01-01"},
  {subscriptionStatus:"expired"},
  {subscriptionStatus:"active",stripeSubscriptionId:"sub_example",subscriptionPlan:"basic",allowedModules:["sales"]}
]){
  const original={...base,onboardingComplete:true,settings:{name:"Farm"}};
  await ref(friend).set(original);
  await assert.rejects(request("grant",{},friend),{status:403});
  await assert.rejects(request("grant",{uid:"other"}),{status:409});
  if(base.stripeSubscriptionId) await assert.rejects(request("grant"),{status:409});
  const {grant}=await request("grant",{confirmBilling:true});
  const current=await read();
  assert.equal((await loadAccounts(auth,db))[0].tester.name,"Sample Baker");
  assert.deepEqual(current,{...original,testerGrant:grant});
  assert.equal(getAccessStatus(current).status,"tester");
  assert.equal(getAccessStatus(current).allowedModules,"all");
  assert.equal(trialWindow(current,Date.now()),null);
  assert.equal((await loadAccounts(auth,db))[0].tester.grant.id,grant.id);
  await assert.rejects(request("lookup",{},friend),{status:403});
  await assert.rejects(request("revoke",{grantId:"stale"}),{status:409});
  await request("revoke",{grantId:grant.id});
  assert.deepEqual(await read(),{...original,testerGrant:null});
  assert.deepEqual(getAccessStatus(await read()),getAccessStatus(original));
}
console.log("Tester permissions, grants, listing, reminders, revocation and billing preservation passed.");
await db.terminate();
