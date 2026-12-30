import test from "node:test";
import assert from "node:assert/strict";
import { choose, page, paid, rememberCheckout, trialStarted } from "../src/metrics.mjs";

const jar = new Map(), scripts = [];
globalThis.window = {};
globalThis.location = {origin:"https://preview.vercel.app",protocol:"https:"};
globalThis.document = {
  get cookie(){return [...jar].map(([k,v])=>k+"="+v).join("; ");},
  set cookie(line){
    const [k,v]=line.split(";")[0].split("=");
    if (v) jar.set(k,v); else jar.delete(k);
  },
  referrer:"https://example.com/private?token=secret",
  createElement:()=>({}),head:{append:s=>scripts.push(s)}
};
const events = () => window.dataLayer.filter(x=>x[0]==="event").map(x=>x[1]);
test("preview, undecided and declined visits never load Google",()=>{
  choose("yes");
  page("/welcome/sales",false);
  trialStarted();
  jar.clear();
  location.origin="https://marketvendortoolkit.com";
  page("/",false);
  choose("no");
  trialStarted();
  assert.equal(scripts.length,0);
});
test("allowlisted public pages only, no identifiers or duplicate events",()=>{
  choose("yes");
  page("/",true);
  page("/private",true);
  page("/welcome/sales",false);
  page("/welcome/sales",false);
  trialStarted();
  assert.equal(scripts.length,1);
  const commands = window.dataLayer.map(args => args[0]);
  assert.deepEqual(commands.slice(0,4), ["consent","set","js","config"]);
  assert.equal(window.dataLayer[1][1].send_page_view,false);
  assert.equal(window.dataLayer[3][2].send_page_view,false);
  assert.deepEqual(events(),["page_view","module_interest","sign_up"]);
  assert.doesNotMatch(JSON.stringify(window.dataLayer),/private|secret/);
});
test("paid conversion requires matching active confirmation and consumes it once",()=>{
  const token="12345678-1234-1234-1234-123456789123";
  const profile={subscriptionPlan:"basic",subscriptionStatus:"active",paidConfirmation:token};
  assert.equal(paid(profile),false);
  rememberCheckout(token);
  assert.equal(paid({...profile,subscriptionStatus:"trial"}),false);
  assert.equal(paid({...profile,paidConfirmation:"other"}),false);
  assert.equal(paid(profile),true);
  assert.equal(paid(profile),false);
  assert.equal(events().at(-1),"paid_subscription");
  assert.ok(!JSON.stringify(window.dataLayer).includes(token));
});
test("withdrawal clears cookies and stops subsequent events",()=>{
  jar.set("_ga","id");
  const count=events().length;
  choose("no");
  page("/",false);
  trialStarted();
  assert.equal(events().length,count);
  assert.equal(window["ga-disable-G-XZXM7P6566"],true);
  assert.equal(jar.has("_ga"),false);
});

test("the public baker tour is allowlisted and variants are excluded",()=>{
  location.origin="https://marketvendortoolkit.com";
  choose("yes");
  const before=events().length;
  page("/for-bakers",false);
  page("/for-bakers",false);
  page("/for-bakers/private",false);
  assert.deepEqual(events().slice(before),["page_view"]);
  assert.equal(window.dataLayer.at(-1)[2].page_location,location.origin+"/for-bakers");
});
