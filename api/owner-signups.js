import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { authorized, summary } from "../tools/signup-summary.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") return res.status(405).end();
  if (!authorized(req.headers.authorization)) return res.status(401).end();
  try {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (projectId !== "farmers-hub2026" || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      return res.status(503).end();
    }
    const name = "owner-summary";
    const app = getApps().find(a => a.name === name) || initializeApp({
      projectId,
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    }, name);
    return res.status(200).json(await summary(getAuth(app)));
  } catch {
    return res.status(503).end();
  }
}
