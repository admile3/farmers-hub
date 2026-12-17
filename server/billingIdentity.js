import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function billingApp() {
  if (getApps().length) return getApps()[0];
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) throw new Error("Firebase Admin is not configured");
  return initializeApp({ projectId, credential: cert({ projectId, clientEmail, privateKey }) });
}

export async function billingIdentity(req, res, verify = token => getAuth(billingApp()).verifyIdToken(token, true)) {
  res.setHeader("Cache-Control", "private, no-store");
  const token = /^Bearer ([^\s]+)$/.exec(req.headers.authorization || "")?.[1];
  if (token) {
    try {
      const { uid, email } = await verify(token);
      if (uid && !uid.includes("/") && email) return { uid, email };
    } catch (error) {
      if (!error.code?.startsWith("auth/")) throw error;
    }
  }
  res.status(401).json({ error: "Sign in again to manage billing." });
  return null;
}

export function billingProfile(uid) {
  return getFirestore(billingApp()).collection("users").doc(uid).collection("account").doc("profile");
}

export async function portalCustomer(uid, profile, stripe) {
  const { stripeSubscriptionId, stripeCustomerId } = profile || {};
  if (!stripeSubscriptionId || !stripeCustomerId) return null;
  // A stored customer ID alone isn't proof of ownership, especially for legacy profiles.
  const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
  return subscription.metadata?.uid === uid && subscription.customer === stripeCustomerId
    ? stripeCustomerId : null;
}
