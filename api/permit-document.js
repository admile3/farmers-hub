import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { permitFilePath, maxPermitBytes } from "../src/lib/permitFiles.js";

// Forward the caller's credentials. Storage rules still authorize every read.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") return res.status(405).end();
  const authorization = req.headers.authorization || "";
  if (!/^Firebase [\w.-]+$/.test(authorization)) return res.status(401).end();
  const { uid, id, key } = req.query;
  if (![uid, id, key].every(v => typeof v === "string" && /^[\w.-]{1,200}$/.test(v) && !/^\.{1,2}$/.test(v))) {
    return res.status(400).end();
  }
  let path;
  try {
    path = permitFilePath(uid, id, key);
  } catch {
    return res.status(400).end();
  }
  const bucket = process.env.VITE_FIREBASE_STORAGE_BUCKET;
  if (!bucket) return res.status(503).end();
  try {
    const response = await fetch(
      'https://firebasestorage.googleapis.com/v0/b/' + encodeURIComponent(bucket) + '/o/' + encodeURIComponent(path) + '?alt=media',
      { headers: { authorization }, redirect: "error", signal: AbortSignal.timeout(25000) }
    );
    if (!response.ok) return res.status(response.status).end();
    const size = Number(response.headers.get("content-length"));
    if (!size || size > maxPermitBytes) return res.status(413).end();
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", "attachment");
    await pipeline(Readable.fromWeb(response.body), res);
  } catch {
    if (!res.headersSent) res.status(502).end();
    else res.destroy();
  }
}
