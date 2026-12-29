import { testerRow } from "./testers.js";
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
  const emails=new Map();
  let token;
  do {
    const page=await auth.listUsers(500,token);
    const refs=page.users.map(u=>db.collection("users").doc(u.uid).collection("account").doc("profile"));
    const profiles=refs.length ? await db.getAll(...refs,{fieldMask:[
      "displayName","testerGrant","trialStart","trialEnd","subscriptionStatus","subscriptionPlan","stripeSubscriptionId",
      "paidConfirmation","workspace.moduleDays","onboardingComplete"
    ]}) : [];
    page.users.forEach((u,i)=>{
      emails.set(u.uid,u.email);
      const profile=profiles[i].data();
      rows.push({uid:u.uid,last:Date.parse(u.metadata.lastSignInTime),created:Date.parse(u.metadata.creationTime),
        profile,tester:{...testerRow(u,profile || {}),
          email:u.email || "",created:Date.parse(u.metadata.creationTime),
          last:Date.parse(u.metadata.lastSignInTime),trialEnd:time(profile?.trialEnd),
          trialStart:time(profile?.trialStart),
          name:typeof profile?.displayName==="string" && profile.displayName.trim() || u.displayName || "",
          disabled:!!u.disabled, incomplete:!profile || !u.email}});
    });
    token=page.pageToken;
  } while(token);
  for(const {tester} of rows) {
    if(tester?.grant) tester.grant={...tester.grant,by:emails.get(tester.grant.by) || "former administrator"};
  }
  return rows;
}

// Never send Stripe customer details or unrelated subscriptions to the browser.
export async function billingSignals(stripe,now,prices) {
  let overdue=0,scheduled=0,recent=0;
  const rows=[];
  let checked=0;
  for await (const sub of stripe.subscriptions.list({status:"all",limit:100})) {
    if (++checked>2000) return null;
    if (sub.metadata?.verifiedCheckout!=="1") continue;
    const price=sub.items.data[0]?.price?.id;
    const plan=Object.keys(prices).find(k=>price && prices[k]===price);
    if (!plan) continue;
    if (["past_due","unpaid"].includes(sub.status)) overdue++;
    if (sub.status==="active") {
      if (sub.cancel_at_period_end || sub.cancel_at) scheduled++;
      if (sub.start_date*1000>=now-7*day) recent++;
    }
    if (sub.ended_at && sub.ended_at*1000>=now-30*day && (!sub.status || sub.status==="canceled")) rows.push({plan,end:sub.ended_at*1000});
  }
  return {overdue,scheduled,recent,ended:rows.sort((a,b)=>b.end-a.end)};
}

const linkedRate=p=>p?.subscriptionStatus==="active" && p.stripeSubscriptionId &&
  Object.hasOwn(rates,p.subscriptionPlan) ? rates[p.subscriptionPlan] : 0;

export function movement(before,after) {
  const a=linkedRate(before), b=linkedRate(after);
  if(a===b) return null;
  return {mrr:b-a, subscribers:Number(!!b)-Number(!!a)};
}

export const historyRef=(db,now)=>db.collection(process.env.VERCEL_ENV==="production" ?
  "businessHistory" : "businessHistoryPreview").doc(dateKey(now));

export async function history(db,now,summary) {
  const ref=historyRef(db,now);
  const totals=summary.subscriptions.reduce((v,p)=>({
    revenue:v.revenue+p.amount,active:v.active+p.count
  }),{revenue:0,active:0});
  await ref.set({...totals,date:ref.id},{merge:true});
  const result=await ref.parent.orderBy("date","desc").limit(30).get();
  return result.docs.map(doc=>{
    const {date,revenue,active,mrr=0,subscribers=0}=doc.data();
    return {date,revenue,active,mrr,subscribers};
  });
}

export function milestones(accounts,now) {
  const funnel={registered:0,setup:0,saved:0,returned:0,paid:0,unknown:0};
  const health={high:0,moderate:0,low:0,none:0,unknown:0,ending:0};
  for(const {created,last,profile:p,records} of accounts){
    if(p?.subscriptionStatus==="admin") continue;
    const start=Math.floor(created/day);
    const returned=(last<=now && Math.floor(last/day)>start) || modules.some(k=>{
      const seen=p?.workspace?.moduleDays?.[k];
      return Number.isInteger(seen) && seen>start && seen<=Math.floor(now/day);
    });
    const end=time(p?.trialEnd);
    if(p?.subscriptionStatus==="trial" && end>now){
      const level=records==null?"unknown":records===0?"none":records<3?"low":
        records>=10 && returned?"high":"moderate";
      health[level]++;
      if(level==="high" && end<=now+3*day) health.ending++;
    }
    if(created<now-30*day || created>now) continue;
    funnel.registered++;
    if(p?.onboardingComplete) funnel.setup++;
    if(records==null) funnel.unknown++;
    else if(records>0) funnel.saved++;
    if(returned) funnel.returned++;
    if(linkedRate(p) || p?.paidConfirmation) funnel.paid++;
  }
  return {health,funnel};
}
