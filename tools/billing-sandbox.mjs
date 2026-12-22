// Standalone Node 24 process only. No deployed routes or production credentials.
import assert from "node:assert/strict";
import { mock } from "node:test";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import Stripe from "stripe";

const connected=process.argv.includes("--stripe");
const uid="qa-"+randomUUID(), email=uid+"@example.com";
const base="http://127.0.0.1:8796", projectId="demo-mvt-billing";
const secret="whsec_"+randomUUID();
if(process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV==="production")
  throw Error("Local test process required");
for(const key of Object.keys(process.env))
  if(/^(STRIPE_|FIREBASE_|GOOGLE_APPLICATION_CREDENTIALS)/.test(key)) delete process.env[key];
Object.assign(process.env,{FIRESTORE_EMULATOR_HOST:"127.0.0.1:8795",GCLOUD_PROJECT:projectId,
  SITE_URL:base,STRIPE_WEBHOOK_SECRET:secret,STRIPE_SECRET_KEY:"sk_test_fixture"});
const db=getFirestore(initializeApp({projectId}));
const user=db.collection("users").doc(uid), ref=user.collection("account").doc("profile");
const record=user.collection("products").doc("fixture");
const profile=async()=> (await ref.get()).data();
const plans={basic:500,growth:1000,pro:1500}, ids={};
const tools=["sales","orders","inventory","pricing"];
let configuration, current, schedule, checkout, portal, clock, customer;
const fixture=new Stripe("sk_test_fixture");
const local={
  webhooks:fixture.webhooks,
  checkout:{sessions:{create:async opts=>({url:base+"/checkout"})}},
  billingPortal:{sessions:{create:async opts=>({url:base+"/portal"})}},
  subscriptions:{retrieve:async id=>{assert.equal(id,current.id);return current}},
  subscriptionSchedules:{retrieve:async id=>{assert.equal(id,schedule.id);return schedule}}
};
let client=local;
async function connect(){
  let key="";
  for await(const chunk of process.stdin) key+=chunk;
  key=key.trim();
  if(!/^sk_test_[a-zA-Z0-9]{20,}$/.test(key)) throw Error("Expected a sandbox-only secret");
  const stripe=new Stripe(key,{httpClient:Stripe.createFetchHttpClient(),timeout:15000,maxNetworkRetries:1});
  const account=await stripe.accounts.retrieve();
  assert.equal(account.id,"acct_1QwPUnPT489hIalu","Wrong Stripe sandbox");
  const products=[];
  const prices=await stripe.prices.list({active:true,type:"recurring",limit:100,expand:["data.product"]});
  for(const [plan,amount] of Object.entries(plans)){
    const matches=prices.data.filter(p=>p.livemode===false && p.currency==="usd" &&
      p.recurring.interval==="month" && p.recurring.interval_count===1 && p.unit_amount===amount &&
      p.product.active && p.product.name.toLowerCase()==="market vendor toolkit "+plan);
    assert.equal(matches.length,1,"Check "+plan+" sandbox price");
    ids[plan]=matches[0].id;
    products.push({product:matches[0].product.id,prices:[ids[plan]]});
  }
  const options={business_profile:{headline:"Market Vendor Toolkit sandbox"},
    metadata:{purpose:"mvt-billing-check"},features:{
      payment_method_update:{enabled:true},
      subscription_cancel:{enabled:true,mode:"at_period_end"},
      subscription_update:{enabled:true,default_allowed_updates:["price"],products,
        proration_behavior:"always_invoice",schedule_at_period_end:{conditions:[{type:"decreasing_item_amount"}]}}
    }};
  const configs=stripe.billingPortal.configurations;
  const previous=(await configs.list({limit:100})).data.find(c=>!c.is_default && c.metadata?.purpose==="mvt-billing-check");
  configuration=(previous?await configs.update(previous.id,options):await configs.create(options)).id;
  client=stripe;
  console.log("Verified Default sandbox and three monthly prices");
}
async function handlers(){
  for(const plan of Object.keys(plans)){
    ids[plan]??="price_"+plan;
    process.env["STRIPE_"+plan.toUpperCase()+"_PRICE_ID"]=ids[plan];
  }
  mock.module("firebase-admin/auth",{namedExports:{getAuth:()=>({verifyIdToken:async token=>{
    if(token!==uid) throw Object.assign(Error(),{code:"auth/invalid"});
    return {uid,email};
  }})}});
  mock.module("stripe",{defaultExport:class {
    constructor(){
      return {webhooks:client.webhooks,subscriptions:client.subscriptions,subscriptionSchedules:client.subscriptionSchedules,
        checkout:{sessions:{create:opts=>client.checkout.sessions.create(checkout=opts)}},
        billingPortal:{sessions:{create:opts=>client.billingPortal.sessions.create(portal={...opts,configuration})}}};
    }
  }});
  const load=async name=>(await import("../api/"+name+".js")).default;
  return Promise.all(["create-checkout-session","create-billing-portal-session","stripe-webhook"].map(load));
}
async function invoke(handler,body,expected=200,hook=false){
  const raw=JSON.stringify(body);
  const req=Readable.from([Buffer.from(raw)]);
  req.method="POST";req.body=body;
  req.headers=hook?{"stripe-signature":fixture.webhooks.generateTestHeaderString({payload:raw,secret})}:{authorization:"Bearer "+uid};
  const res={setHeader(){},status(code){this.code=code;return this},json(value){this.body=value},send(){}};
  await handler(req,res);
  assert.equal(res.code,expected,handler.name+" response");
  return res.body;
}
async function run(){
  await ref.set({subscriptionStatus:"trial",onboardingComplete:true});
  await record.set({name:"Isolation check"});
  if(connected) await connect();
  const [start,manage,webhook]=await handlers();
  await invoke(start,{plan:"basic",selectedModules:tools},400);
  await invoke(start,{plan:"basic",selectedModules:tools.slice(0,2),measure:true});
  assert.equal(checkout.line_items[0].price,ids.basic);
  assert.equal(checkout.client_reference_id,uid);
  assert.ok(checkout.success_url.startsWith(base+"/"));
  console.log("PASS trial checkout request and module validation");
  const metadata=checkout.subscription_data.metadata;
  const sync=async(type="customer.subscription.updated")=>{
    const object=type==="checkout.session.completed"?{subscription:current.id,client_reference_id:uid,
      metadata:checkout.metadata,payment_status:"paid",amount_total:500}:current;
    await invoke(webhook,{type,livemode:false,data:{object}},200,true);
    return profile();
  };
  if(connected){
    clock=await client.testHelpers.testClocks.create({frozen_time:Math.floor(Date.now()/1000),name:uid});
    customer=await client.customers.create({name:uid,test_clock:clock.id,payment_method:"pm_card_visa"});
    const cards=await client.customers.listPaymentMethods(customer.id,{type:"card"});
    await client.customers.update(customer.id,{invoice_settings:{default_payment_method:cards.data[0].id}});
    current=await client.subscriptions.create({customer:customer.id,items:[{price:ids.basic}],metadata,payment_behavior:"error_if_incomplete"});
    assert.equal(current.livemode,false);
  }else current={id:"sub_fixture",customer:"cus_fixture",status:"active",metadata,
    items:{data:[{id:"si_fixture",price:{id:ids.basic},quantity:1,current_period_end:100}]}};
  assert.equal(current.status,"active");
  for(let n=0;n<2;n++)assert.deepEqual((await sync("checkout.session.completed")).allowedModules,tools.slice(0,2));
  await invoke(start,{plan:"pro"},409);
  await invoke(manage,{action:"upgrade",target:"growth"},403);
  // Simulate the deployment flag only inside this isolated test process.
  process.env.VERCEL_ENV="production";
  console.log("PASS Basic, duplicate delivery, duplicate checkout and preview lock");
  for(const target of ["growth","pro"]){
    await invoke(manage,{action:"upgrade",target});
    const items=portal.flow_data.subscription_update_confirm.items;
    assert.equal(items[0].price,ids[target]);
    if(connected){
      current=await client.subscriptions.update(current.id,{items,proration_behavior:"always_invoice",payment_behavior:"error_if_incomplete",expand:["latest_invoice"]});
      assert.equal(current.latest_invoice.status,"paid");
      assert.ok(current.latest_invoice.lines.data.some(line=>line.amount<0));
    }else current.items.data[0].price.id=ids[target];
    await sync();
    if(target==="growth")await invoke(manage,{action:"complete",modules:tools});
    assert.deepEqual((await sync()).allowedModules,target==="growth"?tools:"all");
    console.log("PASS "+target+" upgrade and access");
  }
  if(connected){
    schedule=await client.subscriptionSchedules.create({from_subscription:current.id});
    const {start_date,end_date}=schedule.current_phase;
    schedule=await client.subscriptionSchedules.update(schedule.id,{phases:[
      {start_date,end_date,items:[{price:ids.pro,quantity:1}]},
      {start_date:end_date,items:[{price:ids.basic,quantity:1}],iterations:1}]});
    current=await client.subscriptions.retrieve(current.id);
  }else{
    current.schedule="sched_test";
    schedule={id:current.schedule,status:"active",subscription:current.id,current_phase:{end_date:100},
      phases:[{start_date:100,items:[{quantity:1,price:ids.basic}]}]};
  }
  const {change}=await invoke(manage,{action:"schedule"});
  assert.equal(change.target,"basic");
  await invoke(manage,{action:"retain",change,modules:tools.slice(2)});
  assert.equal((await profile()).allowedModules,"all");
  if(connected){
    await client.testHelpers.testClocks.advance(clock.id,{frozen_time:change.start+30});
    for(let i=0;i<60;i++){
      await sleep(2000);
      if((await client.testHelpers.testClocks.retrieve(clock.id)).status==="ready")break;
    }
    current=await client.subscriptions.retrieve(current.id);
    await sync();
    await client.subscriptionSchedules.release(schedule.id);
  }else Object.assign(current.items.data[0],{price:{id:ids.basic},current_period_start:100});
  assert.deepEqual((await sync()).allowedModules,tools.slice(2));
  console.log("PASS scheduled downgrade and retained tools");
  for(const cancel_at_period_end of [true,false]){
    if(connected)current=await client.subscriptions.update(current.id,{cancel_at_period_end});
    else current.cancel_at_period_end=cancel_at_period_end;
    assert.equal((await sync()).subscriptionStatus,"active");
  }
  console.log("PASS schedule and undo cancellation");
  if(connected){
    const declined=await client.paymentMethods.attach("pm_card_chargeCustomerFail",{customer:customer.id});
    const original=(await client.customers.retrieve(customer.id)).invoice_settings.default_payment_method;
    // The downgrade invoice can still be a draft 30s into the new period.
    // Settle that invoice before testing a decline on the following renewal.
    const previousId=current.latest_invoice;
    const previous=await client.invoices.retrieve(previousId);
    if(previous.status==="draft"){
      await client.invoices.finalizeInvoice(previousId,{auto_advance:false});
    }
    if((await client.invoices.retrieve(previousId)).status==="open"){
      await client.invoices.pay(previousId,{payment_method:original});
    }
    assert.equal((await client.invoices.retrieve(previousId)).status,"paid");
    console.log("PASS downgrade invoice settled before testing renewal");
    // Leave the customer's good default intact. Decline only the target invoice.
    // Stop at the renewal boundary. Advancing hours can exhaust sandbox retries.
    const renewal=current.items.data[0].current_period_end;
    await client.testHelpers.testClocks.advance(clock.id,{frozen_time:renewal+10});
    let ready=false;
    for(let i=0;i<60;i++){
      await sleep(2000);
      if((await client.testHelpers.testClocks.retrieve(clock.id)).status==="ready"){ready=true;break}
    }
    assert.ok(ready,"Renewal clock timed out");
    current=await client.subscriptions.retrieve(current.id,{expand:["latest_invoice"]});
    const invoice=current.latest_invoice;
    assert.notEqual(invoice.id,previousId);
    assert.equal(invoice.period_end,renewal);
    assert.equal(invoice.billing_reason,"subscription_cycle");
    assert.equal(invoice.amount_due,500);
    if(invoice.status==="draft"){
      await client.invoices.finalizeInvoice(invoice.id,{auto_advance:false});
    }
    const open=await client.invoices.retrieve(invoice.id);
    assert.equal(open.status,"open");
    assert.equal(open.attempted,false);
    await assert.rejects(client.invoices.pay(invoice.id,{payment_method:declined.id}),e=>e.type==="StripeCardError");
    for(let i=0;i<10;i++){
      current=await client.subscriptions.retrieve(current.id);
      if(current.status!=="active")break;
      await sleep(1000);
    }
    console.log("Renewal status",current.status);
    if(current.status==="canceled"){
      assert.equal(current.cancellation_details.reason,"payment_failed");
      assert.equal((await sync("customer.subscription.deleted")).subscriptionStatus,"expired");
      assert.equal((await record.get()).get("name"),"Isolation check");
      console.log("PASS failed renewal cancellation and saved work. Recovery untested.");
      throw Error("Recovery requires a recoverable invoice");
    }
    assert.equal(current.status,"past_due");
    assert.equal((await sync()).subscriptionStatus,"expired");
    assert.equal(current.latest_invoice,invoice.id);
    const recovered=await client.invoices.pay(invoice.id,{payment_method:original});
    assert.equal(recovered.status,"paid");
    assert.equal(recovered.amount_paid,500);
    current=await client.subscriptions.retrieve(current.id);
    assert.equal((await sync()).subscriptionStatus,"active");
  }else{
    current.status="past_due";
    assert.equal((await sync()).subscriptionStatus,"expired");
    current.status="active";
    assert.equal((await sync()).subscriptionStatus,"active");
  }
  assert.deepEqual((await profile()).allowedModules,tools.slice(2));
  console.log("PASS failed payment recovery and module retention");
  if(connected)current=await client.subscriptions.cancel(current.id);
  else current.status="canceled";
  assert.equal((await sync("customer.subscription.deleted")).subscriptionStatus,"expired");
  assert.equal((await record.get()).get("name"),"Isolation check");
  console.log("PASS cancellation and saved work");
}
const report=console.error;
console.error=()=>{}; // Do not log Stripe response bodies or session URLs.
try{await run()}
catch(e){report("Failed",e.type||e.code||e.name,e.statusCode||"",e.stack?.split("\n").find(l=>l.includes("at ")&&l.includes("billing-sandbox.mjs"))?.trim());process.exitCode=1}
finally{
  if(clock)try{await client.testHelpers.testClocks.del(clock.id)}catch{report("Sandbox clock cleanup pending",uid);process.exitCode=1}
  await db.terminate();
}
