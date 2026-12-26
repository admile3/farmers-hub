import { pricingPlans } from "./trialSummary.mjs";

export function trialWindow(profile, now) {
  if (profile?.testerGrant || profile?.subscriptionStatus !== "trial" || !profile.onboardingComplete || profile.stripeSubscriptionId) return null;
  const end = profile.trialEnd?.toMillis?.() ?? new Date(profile.trialEnd).getTime();
  const days = Math.ceil((end - now) / 86400000);
  if (!(days >= 1 && days <= 7)) return null;
  return { end, days, stage: days === 1 ? 1 : days <= 3 ? 3 : 7 };
}

export function reminderText({days, stage}, summary) {
  const title = days === 1 ? "Your trial ends within 24 hours" : days+" days left in your trial";
  const plan = pricingPlans.find(p=>p.plan===summary?.plan);
  const count = summary?.tools.length;
  let body;
  if (stage === 1) body = "Your work will stay saved. Choose a plan to keep using your tools after the trial ends.";
  else if (stage === 3) body = plan ?
    `${plan.eyebrow} (${plan.price}) covers ${count === 1 ? summary.tools[0].title : "all "+count+" tools where you’ve saved work"}.` :
    "Compare plans starting at $5/month and choose the tools you want to keep using.";
  else if (summary) {
    const highlights = summary.rows.slice(0,3).map(r=>r.label+" ("+r.count.toLocaleString()+")");
    const names = summary.tools.slice(0,2).map(t=>t.title).join(" and ");
    body = count>2 ? `You’ve saved work in ${count} tools, including ${names}.` : `You’ve saved work in ${names}.`;
    return {title,body,highlights};
  } else body = "Try adding a product or recording a sale. You can explore all 20 tools during your trial.";
  return {title,body};
}
