import { billingIdentity, billingProfile, portalCustomer } from "../server/billingIdentity.js";
import { completeSelection, upgradeFlow, scheduledChange, futureSelection, matchesSubscription } from "../server/upgrades.js";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const ref = billingProfile(identity.uid);
    const profile = (await ref.get()).data();
    const base = (process.env.SITE_URL || "https://marketvendortoolkit.com").replace(/\/$/, "");
    const options = { return_url: base + "/account-settings" };
    const { action, target, modules } = req.body || {};
    if (action) {
      if (process.env.VERCEL_ENV !== "production") {
        return res.status(403).json({ error: "Plan changes are disabled in preview." });
      }
      if (!profile?.stripeSubscriptionId || !profile.stripeCustomerId) {
        return res.status(409).json({ error: "Contact support to verify your subscription." });
      }
      const subscription = await stripe.subscriptions.retrieve(profile.stripeSubscriptionId);
      if (action === "schedule" || action === "retain") {
        if (!matchesSubscription(profile, subscription, identity.uid))
          return res.status(409).json({ error: "Your plan changed. Reload to check your access." });
        const schedule = subscription.schedule && await stripe.subscriptionSchedules.retrieve(subscription.schedule);
        const change = scheduledChange(profile, subscription, identity.uid, schedule);
        const same = value => change && Object.keys(change).every(k => value?.[k] === change[k]);
        if (action === "schedule") {
          const saved = same(profile.pendingSelection) ? profile.pendingSelection.tools : [];
          return res.status(200).json({ change: change && { ...change, tools: saved } });
        }
        const saved = same(req.body.change) && await ref.firestore.runTransaction(async tx => {
          const latest = (await tx.get(ref)).data();
          if (!matchesSubscription(latest, subscription, identity.uid)) return false;
          const selection = futureSelection(latest, change, modules);
          if (!selection) return false;
          tx.update(ref, { pendingSelection: selection });
          return true;
        });
        return saved ? res.status(200).json({ saved }) :
          res.status(409).json({ error: "Check your scheduled change and tool choices, then reload." });
      }
      if (action === "complete") {
        const saved = await ref.firestore.runTransaction(async tx => {
          const latest = (await tx.get(ref)).data();
          const allowedModules = completeSelection(latest, subscription, identity.uid, modules);
          if (!allowedModules) return false;
          tx.update(ref, { allowedModules, completedSelection: { subscription: subscription.id, tools: allowedModules } });
          return true;
        });
        return saved ? res.status(200).json({ saved }) :
          res.status(409).json({ error: "Your access changed. Refresh the page to check your tools." });
      }
      const flow = action === "upgrade" && upgradeFlow(profile, subscription, identity.uid, target, base);
      if (!flow) return res.status(409).json({ error: "This change isn’t available. Check Manage Billing or contact support." });
      options.customer = profile.stripeCustomerId;
      options.flow_data = flow;
    } else {
      options.customer = await portalCustomer(identity.uid, profile, stripe);
      if (!options.customer) return res.status(403).json({ error: "No verified billing account is linked to this sign-in." });
    }
    if (!action && ["growth","pro"].includes(profile?.subscriptionPlan)) options.return_url = base + "/subscribe";
    const session = await stripe.billingPortal.sessions.create(options);

    return res.status(200).json({
      url: session.url
    });
  } catch (error) {
    console.error("Stripe billing portal error:", error);

    return res.status(500).json({
      error: "Could not create billing portal session."
    });
  }
}
