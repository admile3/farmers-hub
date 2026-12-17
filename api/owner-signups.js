const { timingSafeEqual } = require("node:crypto");

function authorized(header) {
  const key = process.env.OWNER_WIDGET_KEY;
  if (!key || !/^[A-Za-z0-9_-]{43,128}$/.test(key)) return false;
  const expected = Buffer.from("Bearer " + key);
  const provided = Buffer.from(header || "");
  return provided.length === expected.length && timingSafeEqual(expected, provided);
}

async function summary(auth, now = new Date()) {
  const calendar = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  });
  const day = calendar.format(now);
  let total = 0, today = 0, latest = 0;
  let token;
  do {
    const page = await auth.listUsers(1000, token);
    for (const user of page.users) {
      const time = Date.parse(user.metadata.creationTime);
      if (!Number.isFinite(time)) throw new Error("Missing creation time");
      total++;
      if (calendar.format(time) === day) today++;
      latest = Math.max(latest, time);
    }
    token = page.pageToken;
  } while (token);
  return { total, today, latest: latest || null, asOf: now.getTime(), day };
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") return res.status(405).end();
  if (!authorized(req.headers.authorization)) return res.status(401).end();
  try {
    const { cert, getApps, initializeApp } = require("firebase-admin/app");
    const { getAuth } = require("firebase-admin/auth");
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

module.exports = handler;
module.exports.authorized = authorized;
module.exports.summary = summary;
