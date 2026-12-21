import { billingIdentity, billingProfile } from "../server/billingIdentity.js";
import { trialActivity } from "../server/trialActivity.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  try {
    const identity = await billingIdentity(req, res);
    if (!identity) return;
    const ref = billingProfile(identity.uid);
    const profile = (await ref.get()).data();
    if (!profile || !["trial","admin"].includes(profile.subscriptionStatus)) {
      return res.status(403).end();
    }
    const rows = await trialActivity(ref.parent.parent);
    return res.status(200).json({ rows });
  } catch {
    return res.status(503).json({ error: "Could not load saved activity." });
  }
}
