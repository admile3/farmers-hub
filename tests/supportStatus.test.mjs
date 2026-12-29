import test from "node:test";
import assert from "node:assert/strict";
import {statusLabel,statusTone,inboxOrder,supportTotals} from "../src/lib/supportStatus.js";

test("a support message asks the member to reply and a member reply reverses the roles",()=>{
  for(const [status,mine,waiting] of [["Awaiting reply",true,"Waiting on user"],["Submitted",false,"Waiting on support"]]){
    assert.equal(statusLabel(status,mine),"Needs your reply");
    assert.equal(statusTone(status,mine),"action");
    assert.equal(statusLabel(status,!mine),waiting);
    assert.equal(statusTone(status,!mine),"waiting");
  }
});
test("read receipts never remove a request from the reply queue",()=>{
  for(const mine of [false,true]){
    const action=mine?"Awaiting reply":"Submitted";
    const waiting=mine?"Submitted":"Awaiting reply";
    const rows=[waiting,action,"Resolved","In progress",action].map((status,i)=>({mine,status,time:i,unread:i!==1}));
    assert.deepEqual(rows.sort(inboxOrder).map(i=>i.time),[4,1,3,0,2]);
  }
});
test("outbound messages count as waiting on user and statuses are exclusive",()=>{
  assert.deepEqual(supportTotals(["Awaiting reply"]),{unanswered:0,waiting:1,inProgress:0,resolved:0,support:1});
  assert.deepEqual(supportTotals(["In progress","Resolved","Submitted","Awaiting reply",undefined]),
    {unanswered:2,waiting:1,inProgress:1,resolved:1,support:4});
});
