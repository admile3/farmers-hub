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
  // Vite can load .env.local at build time without exposing it to Vercel functions.
  // Keep the default fixed server-side so callers cannot redirect credentials.
  const bucket = process.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || "farmers-hub2026.firebasestorage.app";
  // Keep each JSON response below the serverless response limit, even after base64 encoding.
  const chunk = 2 * 1024 * 1024;
  const offset = Number(req.query.offset ?? 0);
  if (!Number.isInteger(offset) || offset < 0 || offset >= maxPermitBytes || offset % chunk) {
    return res.status(400).end();
  }
  const url = "https://firebasestorage.googleapis.com/v0/b/" + encodeURIComponent(bucket)
    + "/o/" + encodeURIComponent(path);
  const signal = AbortSignal.timeout(25000);
  const options = { headers: { authorization }, redirect: "error", signal };
  const fail = (status, stage) => {
    res.setHeader("X-Permit-Stage", stage);
    return res.status(status).end();
  };
  let stage = "metadata";
  try {
    const metadata = await fetch(url, options);
    if (!metadata.ok) return fail(metadata.status, stage);
    const size = Number((await metadata.json()).size);
    if (!Number.isSafeInteger(size) || size <= 0 || size > maxPermitBytes) return fail(413, stage);
    if (offset >= size) return fail(416, stage);
    const end = Math.min(offset + chunk, size);
    stage = "media";
    const headers = { authorization };
    if (size > chunk) headers.range = "bytes=" + offset + "-" + (end - 1);
    const response = await fetch(url + "?alt=media", { ...options, headers });
    if (!response.ok) return fail(response.status, stage);
    const bytes = Buffer.from(await response.arrayBuffer());
    const part = response.status === 200 && bytes.length === size ? bytes.subarray(offset, end) : bytes;
    if (part.length !== end - offset) return fail(502, "incomplete");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ size, data: part.toString("base64") }));
  } catch {
    return fail(signal.aborted ? 504 : 502, stage);
  }
}
