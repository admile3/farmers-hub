import { essentials } from "../server/essentials.js";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  billingApp,
  billingIdentity,
  billingProfile,
} from "../server/billingIdentity.js";

const topics = ["Contact Us", "Report a Bug", "Suggest a Feature"];
const statuses = ["Submitted", "In progress", "Awaiting reply", "Resolved"];
const valid = (s, max) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= max;
const validId = (id) => typeof id === "string" && /^(?:preview-)?[A-Za-z0-9]{20}$/.test(id);
const stamp = FieldValue.serverTimestamp;
const version = (d) => d.version || 1;
const time = (d) => (d.updatedAt || d.createdAt).toMillis();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const { uid, email } = identity;
    const admin =
      (await billingProfile(uid).get()).data()?.subscriptionStatus === "admin";
    const db = getFirestore(billingApp());
    const tickets = db.collection("supportRequests");
    const preview = process.env.VERCEL_ENV !== "production";
    if (req.query?.area === "essentials") return await essentials(req,res,{db,admin,uid,preview});
    const news = db.collection(
      preview ? "previewAnnouncements" : "toolkitAnnouncements",
    );
    const reader = db.collection("supportReaders").doc(uid);
    const body = req.body || {};
    const get = req.method === "GET";
    if (!get && req.method !== "POST") return res.status(405).end();
    const id = get ? req.query?.id : body.id;
    const direct=db.collection("previewDirectMessages");
    const isDirect=typeof id==="string" && id.startsWith("preview-");
    if(isDirect && !preview) return res.status(404).end();
    const thread=()=>isDirect?direct.doc(id.slice(8)):tickets.doc(id);
    if (get && !id && req.query?.recipient !== undefined) {
      if (!admin) return res.status(403).end();
      const recipient=req.query.recipient;
      if (!valid(recipient,128) || recipient.includes("/")) return res.status(400).end();
      const rows=await (preview ? direct : tickets).where("uid","==",recipient)
        .select("subject","createdAt","updatedAt","status").get();
      return res.json({threads:rows.docs.map(doc=>{
        const data=doc.data();
        return {id:(preview?"preview-":"")+doc.id,subject:data.subject,time:time(data),status:data.status};
      }).sort((a,b)=>b.time-a.time)});
    }
    if (get && !id) {
      const [requests, posts, seen, privatePreview] = await Promise.all([
        (admin ? tickets : tickets.where("uid", "==", uid))
          .select(
            "uid",
            "topic",
            "subject",
            "status",
            "createdAt",
            "updatedAt",
            "version",
            "bySupport",
          )
          .get(),
        news.select("topic", "subject", "createdAt").get(),
        reader.get(),
        preview ? (admin ? direct : direct.where("uid","==",uid))
          .select("uid","topic","subject","status","createdAt","updatedAt","version","bySupport").get() : null,
      ]);
      const reads = seen.data() || {};
      const summarize = (doc, announcement, key=doc.id) => {
        const d = doc.data(),
          mine = d.uid === uid;
        const notify = announcement || (mine ? !!d.bySupport : !d.bySupport);
        return {
          id: key,
          topic: d.topic,
          subject: d.subject,
          status: announcement ? null : d.status || "Submitted",
          time: time(d),
          version: version(d),
          mine,
          announcement,
          notify,
          unread: notify && (reads[key] || 0) < version(d),
        };
      };
      return res.status(200).json({
        admin,
        preview,
        items: [
          ...(privatePreview?.docs || []).map(d=>summarize(d,false,"preview-"+d.id)),
          ...requests.docs.map((d) => summarize(d, false)),
          ...posts.docs.map((d) => summarize(d, true)),
        ].sort((a, b) => b.time - a.time),
      });
    }
    if (get) {
      if (!validId(id)) return res.status(400).end();
      const announcement = req.query.news === "1";
      const ref = announcement ? news.doc(id) : thread();
      const d = (await ref.get()).data();
      if (!d || (!announcement && !admin && d.uid !== uid))
        return res.status(404).end();
      const messages = announcement
        ? []
        : (await ref.collection("messages").orderBy("createdAt").get()).docs
            .map((m) => m.data())
            .filter((m) => m.version <= version(d))
            .map((m) => ({
              text: m.text,
              support: m.support,
              status: m.status,
              time: m.createdAt.toMillis(),
            }));
      return res.status(200).json({
        id,
        subject: d.subject,
        description: d.description,
        fromSupport: Boolean(d.startedBy),
        topic: d.topic,
        version: version(d),
        time: d.createdAt.toMillis(),
        status: announcement ? null : d.status || "Submitted",
        messages,
        ...(admin && !announcement && uid !== d.uid ? { email: d.email } : {}),
      });
    }
    const { action = "create", subject, topic, description, status } = body;
    if (action === "read") {
      if (
        !Array.isArray(body.items) ||
        !body.items.length ||
        body.items.length > 300 ||
        body.items.some(
          (i) =>
            !validId(i?.id) ||
            !Number.isSafeInteger(i.version) ||
            i.version < 1,
        )
      )
        return res.status(400).end();
      await db.runTransaction(async (tx) => {
        const prior = (await tx.get(reader)).data() || {};
        const patch = {};
        for (const item of body.items)
          patch[item.id] = Math.max(prior[item.id] || 0, item.version);
        tx.set(reader, patch, { merge: true });
      });
      return res.status(200).json({ ok: true });
    }
    const rate = db.collection(isDirect ? "previewDirectRate" : "supportRateLimits").doc(uid);
    if (action === "reply") {
      if (
        !validId(id) ||
        typeof description !== "string" ||
        description.length > 4000
      )
        return res.status(400).end();
      const ref = thread();
      const code = await db.runTransaction(async (tx) => {
        const d = (await tx.get(ref)).data();
        if (!d || (!admin && d.uid !== uid)) return 404;
        if (version(d) !== body.version) return 409;
        const support = admin && d.uid !== uid;
        if (!support && status !== undefined) return 403;
        const next = support ? status : "Submitted";
        if (
          !statuses.includes(next) ||
          (!description.trim() &&
            (!support || next === (d.status || "Submitted")))
        )
          return 400;
        if (!support) {
          const sent = (await tx.get(rate)).data()?.sentAt;
          if (sent && Date.now() - sent.toMillis() < 15000) return 429;
          tx.set(rate, { sentAt: stamp() });
        }
        const v = version(d) + 1;
        tx.create(ref.collection("messages").doc(), {
          text: description.trim(),
          support,
          status: next,
          createdAt: stamp(),
          version: v,
        });
        tx.update(ref, {
          status: next,
          bySupport: support,
          updatedAt: stamp(),
          version: v,
        });
        return 200;
      });
      return res.status(code).json({ ok: code === 200 });
    }
    if (!valid(subject, 120) || !valid(description, 4000))
      return res.status(400).end();
    const data = {
      topic,
      subject: subject.trim(),
      description: description.trim(),
      createdAt: stamp(),
    };
    if (action === "publish") {
      if (!admin) return res.status(403).end();
      if (!["Announcement", "New feature"].includes(topic))
        return res.status(400).end();
      const post = await news.add(data);
      return res.status(201).json({ id: post.id });
    }
    if (action !== "create" || !topics.includes(topic))
      return res.status(400).end();
    const ticket = tickets.doc();
    const accepted = await db.runTransaction(async (tx) => {
      const last = (await tx.get(rate)).data()?.sentAt;
      if (last && Date.now() - last.toMillis() < 15000) return false;
      tx.set(rate, { sentAt: stamp() });
      tx.create(ticket, {
        ...data,
        uid,
        email,
        status: "Submitted",
        version: 1,
      });
      return true;
    });
    if (!accepted) return res.status(429).end();
    return res.status(201).json({ id: ticket.id });
  } catch (error) {
    const code =
      error.message === "Firebase Admin is not configured"
        ? "firebase-setup"
        : error.code === 7 || error.code === "auth/insufficient-permission"
          ? "firebase-permission"
          : error.code === "app/invalid-credential" || error.code === 16
            ? "firebase-credential"
            : error.code === 8
              ? "firebase-quota"
              : "support-unavailable";
    console.error("Support request failed", code, error.code);
    return res.status(503).json({ code });
  }
}
