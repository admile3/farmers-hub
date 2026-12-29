import { manageTester,TesterError } from "../server/testers.js";
import { activityReport } from "../server/businessActivity.js";
import { getAuth } from "firebase-admin/auth";
import { startConversation } from "../server/directMessages.js";
import { getFirestore,FieldValue } from "firebase-admin/firestore";
import Stripe from "stripe";
import { billingIdentity,billingProfile,billingApp } from "../server/billingIdentity.js";
import { businessSummary,loadAccounts,billingSignals,history } from "../server/business.js";
import { priceIds } from "../server/plans.js";

export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  if(!["GET","POST"].includes(req.method)) return res.status(405).end();
  try {
    const identity=await billingIdentity(req,res);
    if(!identity) return;
    if(req.method==="POST") {
      const app=billingApp();
      if(req.body?.action==="message") {
        const sent=await startConversation({actor:identity,auth:getAuth(app),db:getFirestore(app),
          body:req.body,preview:process.env.VERCEL_ENV!=="production",stamp:FieldValue.serverTimestamp});
        return sent.id ? res.status(201).json({ok:true,id:sent.id}) : res.status(sent).json({ok:false});
      }
      const result=await manageTester({auth:getAuth(app),db:getFirestore(app),actor:identity,body:req.body});
      return res.status(200).json(result);
    }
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
    const previewThreads=process.env.VERCEL_ENV!=="production" ? (await db.collection("previewDirectMessages").select("status","uid","bySupport").get()).docs : [];
    const open=[...tickets.docs,...previewThreads].filter(d=>d.get("uid")!==identity.uid && d.get("status")!=="Resolved");
    const directory=accounts.slice().sort((a,b)=>b.created-a.created).map(a=>a.tester).filter(Boolean);
    const customers=accounts.filter(a=>!a.profile?.testerGrant);
    const summary=businessSummary(customers,now);
    const [activity,points]=await Promise.all([
      activityReport(customers,db,now),history(db,now,summary).catch(()=>null)
    ]);
    const ended=signals?.ended ?? null;
    return res.status(200).json({...summary,directory,...activity,points,
      billing:signals && {scheduled:signals.scheduled,overdue:signals.overdue,recent:signals.recent},
      unanswered:open.filter(d=>!d.get("bySupport")).length,
      support:open.length,waiting:open.filter(d=>d.get("status")==="Awaiting reply").length,
      ended:ended && {count:ended.length,recent:ended.slice(0,5)},
      preview:process.env.VERCEL_ENV!=="production",testBilling:key?.includes("_test_")||false});
  } catch (error) {
    if(error instanceof TesterError) return res.status(error.status).json({error:error.message});
    return res.status(503).json({error:"Business figures are temporarily unavailable."});
  }
}
