import { billingIdentity, billingProfile, portalCustomer } from "../server/billingIdentity.js";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const profile = (await billingProfile(identity.uid).get()).data();
    const customer = await portalCustomer(identity.uid, profile, stripe);
    if (!customer) return res.status(403).json({ error: "No verified billing account is linked to this sign-in." });
    const baseUrl = process.env.SITE_URL || "https://farmers-hub-inky.vercel.app";

    const session = await stripe.billingPortal.sessions.create({
      customer,
      return_url: `${baseUrl}/account-settings`
    });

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
