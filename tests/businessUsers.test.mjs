import test from "node:test";
import assert from "node:assert/strict";
import {startConversation} from "../server/directMessages.js";
import {loadAccounts} from "../server/business.js";

const actor={uid:"admin"};
const body={uid:"customer",email:"member@example.org",subject:" Check in ",description:" How is setup going? "};
function fixture({admin=true,disabled=false,revoked=false,recipient="expired",preview=true}={}) {
  const records=new Map();
  const profile="users/admin/account/profile";
  const user={uid:body.uid,email:body.email,disabled};
  const snapshot=value=>({data:()=>value});
  const auth={getUser:async()=>{assert.ok(admin);return user}};
  const db={
    doc:path=>({path,get:async()=>snapshot({subscriptionStatus:admin?"admin":"trial"})}),
    collection:name=>({doc:(id="ticket")=>({path:name+"/"+id,id})}),
    runTransaction:async fn=>fn({
      get:async ref=>snapshot(ref.path===profile?{subscriptionStatus:revoked?"expired":"admin"}:
        ref.path.startsWith("users/")?{subscriptionStatus:recipient}:records.get(ref.path)),
      set:(ref,value)=>records.set(ref.path,value),create:(ref,value)=>records.set(ref.path,value)
    })
  };
  return {records,send:(payload=body)=>startConversation({actor,auth,db,body:payload,preview,stamp:()=>({toMillis:()=>Date.now()})})};
}

test("outreach requires current admin rights and matching active identity",async()=>{
  assert.equal(await fixture({admin:false}).send(),403);
  assert.equal(await fixture({revoked:true}).send(),403);
  assert.equal(await fixture({disabled:true}).send(),409);
  assert.equal(await fixture({recipient:"admin"}).send(),409);
  assert.equal(await fixture().send({...body,email:"changed@example.org"}),409);
  assert.equal(await fixture().send({...body,description:" "}),400);
  assert.equal(await fixture().send({...body,uid:"admin"}),400);
});

test("private outreach creates one replyable support thread in the correct environment",async()=>{
  for(const preview of [false,true]){
    const {records,send}=fixture({preview});
    assert.deepEqual(await send(),{id:preview?"preview-ticket":"ticket"});
    assert.equal(await send(),429);
    const ticket=records.get((preview?"previewDirectMessages":"supportRequests")+"/ticket");
    assert.equal(ticket.uid,body.uid);
    assert.equal(ticket.startedBy,actor.uid);
    assert.equal(ticket.subject,"Check in");
    assert.equal(ticket.bySupport,true);
    assert.equal(ticket.status,"Awaiting reply");
    assert.equal(ticket.version,1);
    assert.equal(records.size,2);
  }
});

test("admin directory separates sign-in, trial, paid plan and tester grant",async()=>{
  const auth={listUsers:async()=>({users:[{...body,metadata:{creationTime:"2026-01-01",lastSignInTime:"2026-02-01"}}]})};
  const profile={subscriptionPlan:"growth",subscriptionStatus:"active",trialStart:"2026-01-02",
    trialEnd:{toMillis:()=>12345},testerGrant:{id:"tester"},stripeSubscriptionId:"private-id"};
  const db={collection:()=>db,doc:()=>db,getAll:async()=>[{data:()=>profile}]};
  const [{tester}]=await loadAccounts(auth,db);
  assert.equal(tester.created,Date.parse("2026-01-01"));
  assert.equal(tester.last,Date.parse("2026-02-01"));
  assert.equal(tester.trialEnd,12345);
  assert.equal(tester.plan,"growth");
  assert.equal(tester.grant.id,"tester");
  assert.ok(!JSON.stringify(tester).includes("private-id"));
});
