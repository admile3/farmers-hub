import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  billingApp,
  billingIdentity,
  billingProfile,
} from "../server/billingIdentity.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const { uid, email } = identity;
    const db = getFirestore(billingApp());
    const inbox = db.collection("supportRequests");
    if (req.method === "GET") {
      if (
        (await billingProfile(uid).get()).data()?.subscriptionStatus !== "admin"
      )
        return res.status(403).end();
      let query = inbox.orderBy("createdAt", "desc");
      const cursor = req.query?.before;
      if (cursor) {
        if (!/^[a-zA-Z0-9]{20}$/.test(cursor)) return res.status(400).end();
        const prior = await inbox.doc(cursor).get();
        if (!prior.exists) return res.status(400).end();
        query = query.startAfter(prior);
      }
      const rows = await query.limit(26).get();
      return res.status(200).json({
        more: rows.size > 25,
        requests: rows.docs.slice(0, 25).map((doc) => {
          const { email, topic, subject, description, createdAt } = doc.data();
          return {
            id: doc.id,
            email,
            topic,
            subject,
            description,
            time: createdAt.toMillis(),
          };
        }),
      });
    }
    if (req.method !== "POST") return res.status(405).end();
    const { topic, subject, description } = req.body || {};
    if (
      !["Contact Us", "Report a Bug", "Suggest a Feature"].includes(topic) ||
      typeof subject !== "string" ||
      !subject.trim() ||
      subject.length > 120 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.length > 4000
    )
      return res.status(400).end();
    const rate = db.collection("supportRateLimits").doc(uid);
    const ticket = inbox.doc();
    const accepted = await db.runTransaction(async (tx) => {
      const last = (await tx.get(rate)).data()?.sentAt;
      if (last && Date.now() - last.toMillis() < 15000) return false;
      tx.set(rate, { sentAt: FieldValue.serverTimestamp() });
      tx.create(ticket, {
        uid,
        email,
        topic,
        subject: subject.trim(),
        description: description.trim(),
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!accepted) return res.status(429).end();
    return res.status(201).json({ id: ticket.id });
  } catch {
    return res.status(503).json({ error: "Support unavailable." });
  }
}
