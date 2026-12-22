import { modules } from "./plans.js";

const day = 86400000;
const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"
});
const dateKey = ms => eastern.format(new Date(ms));
const time = value => value?.toMillis?.() ?? Date.parse(value);
const rates = {basic:5,growth:10,pro:15};

export function businessSummary(accounts, now) {
  const today = dateKey(now);
  const midnight = Date.parse(today+"T00:00:00Z");
  const monday = new Date(midnight - ((new Date(midnight).getUTCDay()+6)%7)*day).toISOString().slice(0,10);
  const dates = Array.from({length:14},(_,i)=>new Date(midnight-(13-i)*day).toISOString().slice(0,10));
  const trend = Object.fromEntries(dates.map(k=>[k,0]));
  const usage = Object.fromEntries(modules.map(k=>[k,0]));
  const plans = {basic:0,growth:0,pro:0};
  let week=0,month=0,trials=0,expiring=0,eligible=0,converted=0,reporting=0;
  for (const {created,profile:p} of accounts) {
    const date = dateKey(created);
    if (Object.hasOwn(trend,date)) trend[date]++;
    if (date>=monday && date<=today) week++;
    if (date.slice(0,7)===today.slice(0,7)) month++;
    if (!p || p.subscriptionStatus==="admin") continue;
    const end = time(p.trialEnd);
    if (p.subscriptionStatus==="trial" && end>now) {
      trials++;
      if (end<=now+3*day) expiring++;
    }
    const paid = p.subscriptionStatus==="active" && Object.hasOwn(plans,p.subscriptionPlan) && !!p.stripeSubscriptionId;
    if (paid) plans[p.subscriptionPlan]++;
    if (end<=now && time(p.trialStart)<end) {
      eligible++;
      if (paid || p.paidConfirmation) converted++;
    }
    let used=false;
    for (const key of modules) {
      const seen = p.workspace?.moduleDays?.[key];
      if (Number.isInteger(seen) && seen<=Math.floor(now/day) && seen>Math.floor(now/day)-30) {
        usage[key]++;
        used=true;
      }
    }
    if (used) reporting++;
  }
  const subscriptions=Object.entries(plans).map(([plan,count])=>({plan,count,amount:count*rates[plan]}));
  return {asOf:now,total:accounts.length,today:trend[today],week,month,trend,trials,expiring,
    eligible,converted,subscriptions,reporting,usage};
}

export async function loadAccounts(auth,db) {
  const rows=[];
  let token;
  do {
    const page=await auth.listUsers(500,token);
    const refs=page.users.map(u=>db.collection("users").doc(u.uid).collection("account").doc("profile"));
    const profiles=refs.length ? await db.getAll(...refs,{fieldMask:[
      "trialStart","trialEnd","subscriptionStatus","subscriptionPlan","stripeSubscriptionId",
      "paidConfirmation","workspace.moduleDays"
    ]}) : [];
    page.users.forEach((u,i)=>rows.push({created:Date.parse(u.metadata.creationTime),profile:profiles[i].data()}));
    token=page.pageToken;
  } while(token);
  return rows;
}

// Never send Stripe customer details or unrelated subscriptions to the browser.
export async function cancellations(stripe,now,prices) {
  const rows=[];
  let checked=0;
  for await (const sub of stripe.subscriptions.list({status:"canceled",limit:100})) {
    if (++checked>2000) return null;
    if (!sub.ended_at || sub.ended_at*1000<now-30*day || sub.metadata?.verifiedCheckout!=="1") continue;
    const price=sub.items.data[0]?.price?.id;
    const plan=Object.keys(prices).find(k=>price && prices[k]===price);
    if (plan) rows.push({plan,end:sub.ended_at*1000});
  }
  return rows.sort((a,b)=>b.end-a.end);
}
