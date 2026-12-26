import { priceIds, limits, modules, cleanModules } from "../server/plans.js";
import { billingIdentity, billingProfile } from "../server/billingIdentity.js";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("Missing STRIPE_SECRET_KEY environment variable.");
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const PRICE_IDS = priceIds();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const { uid, email } = identity;
    const { plan, selectedModules: requested } = req.body || {};
    const selectedModules = cleanModules(requested);
    if (typeof plan !== "string" || !Object.hasOwn(PRICE_IDS, plan)) {
      return res.status(400).json({
        error: "Invalid plan selected.",
        validPlans: Object.keys(PRICE_IDS)
      });
    }

    if (plan !== "pro" && selectedModules.length !== limits[plan]) {
      return res.status(400).json({ error: "Choose " + limits[plan] + " modules for this plan." });
    }
    const finalSelectedModules = plan === "pro" ? modules : selectedModules;

    const priceId = PRICE_IDS[plan];

    if (!priceId) {
      return res.status(500).json({
        error: `Missing Stripe price ID for ${plan} plan.`
      });
    }

    const profile = (await billingProfile(uid).get()).data();
    if (!profile || profile.testerGrant || ["active", "admin"].includes(profile.subscriptionStatus)) {
      return res.status(409).json({ error: "Check your account settings before starting a new subscription." });
    }
    const baseUrl =
      process.env.SITE_URL || "https://marketvendortoolkit.com";

    const modulesMetadata = finalSelectedModules.join(",");

    const confirmation = req.body.measure === true ? randomUUID() : null;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: email,
      line_items: [
        {
          price: priceId,
          quantity: 1
        }
      ],
      client_reference_id: uid,
      metadata: {
        ...(confirmation ? { confirmation } : {}),
        uid,
        plan,
        selectedModules: modulesMetadata
      },
      subscription_data: {
        metadata: {
          verifiedCheckout: "1",
          uid,
          plan,
          selectedModules: modulesMetadata
        }
      },
      success_url: `${baseUrl}/?subscription=success`,
      cancel_url: `${baseUrl}/subscribe`
    });

    return res.status(200).json({
      confirmation,
      url: session.url
    });
  } catch (error) {
    console.error("Stripe checkout error:", error);

    return res.status(500).json({
      error: "Could not create Stripe checkout session."
    });
  }
}
