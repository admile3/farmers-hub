import { activityReport } from "../server/businessActivity.js";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import Stripe from "stripe";
import { billingIdentity,billingProfile,billingApp } from "../server/billingIdentity.js";
import { businessSummary,loadAccounts,billingSignals,history } from "../server/business.js";
import { priceIds } from "../server/plans.js";

export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  if(req.method!=="GET") return res.status(405).end();
  try {
    const identity=await billingIdentity(req,res);
    if(!identity) return;
    const profile=(await billingProfile(identity.uid).get()).data();
    if(profile?.subscriptionStatus!=="admin") return res.status(403).end();
    const app=billingApp(), db=getFirestore(app), now=Date.now();
    const prices=priceIds();
    const key=process.env.STRIPE_SECRET_KEY;
    const [accounts,tickets,signals]=await Promise.all([
      loadAccounts(getAuth(app),db),
      db.collection("supportRequests").select("status","uid","bySupport").get(),
      key && Object.values(prices).every(Boolean) ?
        billingSignals(new Stripe(key,{timeout:4500,maxNetworkRetries:0}),now,prices).catch(()=>null) : null
    ]);
    const open=tickets.docs.filter(d=>d.get("uid")!==identity.uid && d.get("status")!=="Resolved");
    const summary=businessSummary(accounts,now);
    const [activity,points]=await Promise.all([
      activityReport(accounts,db,now),history(db,now,summary).catch(()=>null)
    ]);
    const ended=signals?.ended ?? null;
    return res.status(200).json({...summary,...activity,points,
      billing:signals && {scheduled:signals.scheduled,overdue:signals.overdue,recent:signals.recent},
      unanswered:open.filter(d=>!d.get("bySupport")).length,
      support:open.length,waiting:open.filter(d=>d.get("status")==="Awaiting reply").length,
      ended:ended && {count:ended.length,recent:ended.slice(0,5)},
      preview:process.env.VERCEL_ENV!=="production",testBilling:key?.includes("_test_")||false});
  } catch {
    return res.status(503).json({error:"Business figures are temporarily unavailable."});
  }
}
