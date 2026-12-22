// Run with node --experimental-test-module-mocks tests/integration/business.mjs
import {mock} from "node:test";
import assert from "node:assert/strict";
let role="trial", lists=0;
const auth={
  verifyIdToken:async()=>({uid:"verified",email:"admin@example.invalid"}),
  listUsers:async()=>{lists++;return {users:[]};}
};
const db={collection(name){
  if(name==="supportRequests")return {select:()=>({get:async()=>({docs:[]})})};
  assert.equal(name,"users");
  return {doc(uid){
    assert.equal(uid,"verified");
    return {collection:()=>({doc:()=>({get:async()=>({data:()=>({subscriptionStatus:role})})})})};
  }};
}};
mock.module("firebase-admin/app",{namedExports:{getApps:()=>[{}],cert:()=>{},initializeApp:()=>{}}});
mock.module("firebase-admin/auth",{namedExports:{getAuth:()=>auth}});
mock.module("firebase-admin/firestore",{namedExports:{getFirestore:()=>db}});
delete process.env.STRIPE_SECRET_KEY;
const {default:handler}=await import("../../api/business.js");
const req={method:"GET",headers:{},query:{uid:"spoofed",admin:true}};
const res={setHeader(k,v){assert.match(v,/no-store/)},status(code){this.code=code;return this;},end(){},json(data){this.body=data}};
await handler(req,res);
assert.equal(res.code,401);
req.headers.authorization="Bearer test";
for(role of ["trial","active","expired",undefined]){
  await handler(req,res);
  assert.equal(res.code,403);
}
assert.equal(lists,0);
role="admin";
await handler(req,res);
assert.equal(res.code,200);
assert.equal(lists,1);
assert.equal(res.body.ended,null);
assert.equal(res.body.total,0);
console.log("Business access and empty report passed");
