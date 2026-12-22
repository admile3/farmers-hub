import React from "react";

const usd=n=>n.toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:2});
const signed=(n,format=String)=>(n>0?"+":"")+format(n);

export default function BusinessInsights({data:d,mrr,subs}){
  const {funnel:f,health:h,billing:b,points}=d;
  if(!f || !h) return null;
  return <>
    <section>
      <h2>Needs attention</h2>
      <div className="bizRow"><strong>Waiting on support</strong><span>{d.unanswered}</span></div>
      <div className="bizRow"><strong>Highly engaged trials ending within 72 hours</strong><a href="#trial-health">{h.ending} · Review</a></div>
      {b ? <>
        <div className="bizRow"><strong>Past due or unpaid</strong><span>{b.overdue}</span></div>
        <div className="bizRow"><strong>Scheduled cancellations</strong><span>{b.scheduled}</span></div>
        <div className="bizConversion">{b.recent} active subscriptions started in the last 7 days</div>
        <a href={d.testBilling?"https://dashboard.stripe.com/test/subscriptions":"https://dashboard.stripe.com/subscriptions"} target="_blank" rel="noreferrer">Review {d.testBilling?"test ":""}subscriptions in Stripe ↗</a>
      </> : <p>Stripe alerts unavailable.</p>}
    </section>
    <section id="trial-health">
      <h2>Trial engagement</h2>
      {[["High","10+ records and a return visit",h.high],["Moderate","3+ records without meeting both high criteria",h.moderate],["Low","1–2 records",h.low],["No saved work","0 records",h.none]].map(([label,detail,n])=>
        <div className="bizRow" key={label}><strong>{label}<small>{detail}</small></strong><b>{n}</b></div>)}
      {h.unknown>0 && <p>Activity unavailable for {h.unknown} trials.</p>}
      <small>Current saved work excludes samples. Counts can take five minutes to refresh.</small>
    </section>
    <section>
      <h2>Signup to paid</h2>
      <small>Non-admin signups in the last 30 days · Each milestone is a share of all signups. Customers can skip steps.</small>
      {[["Signed up",f.registered],["Completed setup",f.setup],["Has saved work",f.unknown?null:f.saved],["Returned on a later day",f.returned],["Paid or subscribed",f.paid]].map(([label,n])=>
        <div className="bizRow" key={label}><strong>{label}</strong><span>{n??"Incomplete"}</span><b>{f.registered && n!=null?Math.round(100*n/f.registered)+"%":"—"}</b></div>)}
      {f.unknown>0 && <p>{f.saved} confirmed with saved work · {f.unknown} unchecked</p>}
      <small>Returns use later sign-ins or opt-in tool opens on another UTC day. Persistent sessions can be missed.</small>
      <a href="https://analytics.google.com/analytics/web/#/p571256580/reports/intelligenthome" target="_blank" rel="noreferrer">View website traffic in Google Analytics ↗</a>
    </section>
    <section>
      <h2>Revenue history</h2>
      <div className="bizPeriods bizRates"><div><strong>{usd(mrr*12)}</strong>Estimated annual run rate</div><div><strong>{subs?usd(mrr/subs):"—"}</strong>Monthly per subscriber</div></div>
      {points?.length ? <>
        <p>Latest observations · Eastern time</p>
        <div className="bizHistory">
          <strong>Date</strong><strong>Active</strong><strong>Est. MRR</strong>
          {points.slice(0,5).map(p=><React.Fragment key={p.date}>
            <span>{p.date.slice(5).replace("-","/")}</span>
            <span>{p.active??"—"}<small>{signed(p.subscribers)}</small></span>
            <span>{p.revenue==null?"—":usd(p.revenue)}<small>{signed(p.mrr,usd)}</small></span>
          </React.Fragment>)}
        </div>
        <small>Totals update when you open this report. Figures below each total show net changes recorded by Stripe webhooks that day. Dashes indicate no snapshot. History begins with tracking.</small>
      </> : <p>History is temporarily unavailable.</p>}
    </section>
  </>;
}
