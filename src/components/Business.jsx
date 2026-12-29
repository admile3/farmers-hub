import BusinessUsers from "./BusinessUsers";
import BusinessInsights from "./BusinessInsights";
import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { RefreshCw, Users, Clock, CreditCard, TrendingUp, ShieldCheck } from "lucide-react";
import { useAuth } from "../AuthContext";
import catalog from "../catalog.mjs";
import { BusinessActions } from "./AccountSupport";
import "./business.css";

const money=n=>"$"+n.toLocaleString("en-US");
const name=s=>s[0].toUpperCase()+s.slice(1);
const stamp=(ms,opts)=>new Date(ms).toLocaleString("en-US",{timeZone:"America/New_York",...opts});
function Metric({icon:Icon,label,value,detail}) {
  return <section><div><Icon size={18}/>{label}</div><strong>{value}</strong><small>{detail}</small></section>;
}

function Report({data:d}) {
  const [all,setAll]=useState(false);
  const subs=d.subscriptions.reduce((sum,p)=>sum+p.count,0);
  const mrr=d.subscriptions.reduce((sum,p)=>sum+p.amount,0);
  const peak=Math.max(1,...Object.values(d.trend));
  const tools=catalog.map(t=>({...t,count:d.usage[t.key]||0})).sort((a,b)=>b.count-a.count || a.title.localeCompare(b.title));
  return <>
    <div className="bizStats">
      <Metric icon={Users} label="Registered users" value={d.total} detail={d.today+" new today"}/>
      <Metric icon={Clock} label="Active trials" value={d.trials} detail={d.expiring+" ending within 72 hours"}/>
      <Metric icon={CreditCard} label="Subscribers" value={subs} detail="Active Stripe-linked accounts"/>
      <Metric icon={TrendingUp} label="Estimated MRR" value={money(mrr)} detail="Monthly at current list prices"/>
    </div>
    <div className="bizGrid">
      <BusinessInsights data={d} mrr={mrr} subs={subs}/>
      <section>
        <h2>New accounts</h2>
        <div className="bizPeriods">{[["Today",d.today],["This week",d.week],["This month",d.month]].map(([label,n])=><div key={label}><strong>{n}</strong>{label}</div>)}</div>
        <div className="bizTrend" role="list" aria-label="Daily signups, last 14 days">{Object.entries(d.trend).map(([day,n],i)=>
          <div role="listitem" key={day} title={day+" · "+n} aria-label={day+", "+n+" signups"}>
            <b>{n}</b><i style={{height:n?75*n/peak:2}}/><small>{i%2===0?day.slice(-2):""}</small>
          </div>)}</div>
        <small>Last 14 days · Eastern time · Weeks start Monday</small>
      </section>
      <section>
        <h2>Subscriptions</h2>
        {d.subscriptions.map(p=><div className="bizRow" key={p.plan}><strong>{name(p.plan)}</strong><span>{p.count} active</span><b>{money(p.amount)}/mo</b></div>)}
        <div className="bizConversion"><strong>{d.eligible?(100*d.converted/d.eligible).toFixed(1)+"%":"—"}</strong> Trial-to-paid conversion</div>
        <small>{d.converted} of {d.eligible} accounts past their trial end have an active plan or a confirmed payment. Earlier cancellations without payment history may be missed.</small>
      </section>
      <section>
        <h2>Module use</h2>
        <small>Unique accounts opening each tool in the last 30 days · {d.reporting} participating</small>
        {d.reporting>0 ? <>
          {(all?tools:tools.slice(0,5)).map(t=><div className="bizTool" key={t.key}><span>{t.title}</span><meter min="0" max={d.reporting} value={t.count}/><b>{t.count}</b></div>)}
          <button className="textButton" onClick={()=>setAll(!all)}>{all?"Show top five":"Show all "+tools.length+" modules"}</button>
        </> : <p>No module opens recorded yet. Counts start when visitors opt in to module analytics on the live site.</p>}
      </section>
      <section>
        <h2>Recent cancellations</h2>
        {d.ended ? <>
          <p><strong>{d.ended.count}</strong> subscriptions ended in the last 30 days{d.testBilling?" · Stripe test data":""}</p>
          {d.ended.recent.map((r,i)=><div className="bizRow" key={i}><strong>{name(r.plan)}</strong><span>{stamp(r.end,{dateStyle:"medium"})}</span></div>)}
          <small>Up to five latest Stripe cancellations for verified Toolkit checkouts. Scheduled cancellations appear once access ends.</small>
        </> : <p>Stripe cancellation history is unavailable. Check the billing connection or refresh later.</p>}
      </section>
    </div>
    <small>Active testers are excluded from customer figures. Registrations include administrators. Trial and subscription figures exclude them. Estimated revenue excludes discounts, refunds, taxes and fees.</small>
  </>;
}

export default function Business({AppShell,SignIn}) {
  const {user,isAdmin,authLoading,accountLoading}=useAuth();
  const [data,setData]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(true);
  useEffect(()=>{
    if (!user || !isAdmin || accountLoading || authLoading) return;
    const controller=new AbortController();
    setBusy(true);
    setError("");
    async function load(){
      const token=await user.getIdToken();
      const response=await fetch("/api/business",{headers:{Authorization:"Bearer "+token},signal:controller.signal,cache:"no-store"});
      if(!response.ok) throw Error();
      const report=await response.json();
      if (!report.subscriptions) throw Error();
      if(!controller.signal.aborted)setData({user,report});
    }
    load().catch(()=>{if(!controller.signal.aborted)setError("Couldn’t load business figures. Refresh to try again.");})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[user,isAdmin,authLoading,accountLoading,refresh]);
  if(authLoading || accountLoading)return <p role="status">Checking administrator access…</p>;
  if(!user)return <AppShell><SignIn initialMode="signin" accountEntry /></AppShell>;
  if(!isAdmin)return <Navigate to="/" replace/>;
  const d=data?.user===user?data.report:null;
  return <AppShell><div className="biz">
    <header>
      <div><div className="eyebrow"><ShieldCheck size={17}/> Administrator {d?.preview?"· Preview":""}</div>
      <h1>Business overview</h1>
      <small>Market Vendor Toolkit {d && " · Updated "+stamp(d.asOf,{dateStyle:"medium",timeStyle:"short"})+" ET"}</small></div>
      <button className="secondaryButton" disabled={busy} onClick={()=>setRefresh(r=>r+1)}><RefreshCw size={16}/> {busy?"Loading…":"Refresh"}</button>
    </header>
    <BusinessActions data={d} onReply={()=>setRefresh(r=>r+1)}/>
    {error && <p role="alert">{error}</p>}
    <BusinessUsers key={user.uid} user={user} directory={d?.directory} preview={d?.preview} refresh={()=>setRefresh(r=>r+1)}/>
    {d && <Report data={d}/>}
    <Link to="/">Back to vendor dashboard</Link>
  </div></AppShell>;
}
