import { movement,historyRef } from "../server/business.js";
import Stripe from "stripe";
import { billingApp } from "../server/billingIdentity.js";
import { subscriptionChange } from "../server/plans.js";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

export const config = {
  api: {
    bodyParser: false
  }
};

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Missing STRIPE_SECRET_KEY");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(500).json({
      error: "Missing STRIPE_WEBHOOK_SECRET"
    });
  }

  const stripe = getStripe();


  const sig = req.headers["stripe-signature"];

  let event;

  try {
    const rawBody = await buffer(req);

    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);

    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    const checkout = event.type === "checkout.session.completed";
    const updated = event.type === "customer.subscription.updated";
    const deleted = event.type === "customer.subscription.deleted";
    if (checkout || updated || deleted) {
      const object = event.data.object;
      const id = checkout ? object.subscription : object.id;
      if (!id) return res.status(200).json({ received: true });
      const subscription = deleted ? object : await stripe.subscriptions.retrieve(id);
      const uid = subscription.metadata?.uid;
      if (!uid || uid.includes("/") || (checkout && object.client_reference_id !== uid)) {
        return res.status(200).json({ received: true });
      }
      const db = getFirestore(billingApp());
      const ref = db.collection("users").doc(uid).collection("account").doc("profile");
      await db.runTransaction(async tx => {
        const profile = (await tx.get(ref)).data();
        const changes = subscriptionChange(profile, subscription, checkout);
        if (changes && checkout && object.payment_status === "paid" && object.amount_total > 0 &&
            subscription.status === "active" && object.metadata?.confirmation) {
          changes.paidConfirmation = object.metadata.confirmation;
        }
        if (changes) {
          tx.update(ref, { ...changes, updatedAt: FieldValue.serverTimestamp() });
          const delta=movement(profile,{...profile,...changes});
          if(delta){
            const daily=historyRef(db,Date.now());
            tx.set(daily,{date:daily.id,mrr:FieldValue.increment(delta.mrr),
              subscribers:FieldValue.increment(delta.subscribers)},{merge:true});
          }
        }
      });
    }

    return res.status(200).json({
      received: true
    });
  } catch (error) {
    console.error("Stripe webhook processing error:", error);

    return res.status(500).json({
      error: "Webhook handler failed.",
      message: error.message
    });
  }
}

function buffer(readable) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    readable.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    readable.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    readable.on("error", reject);
  });
}
