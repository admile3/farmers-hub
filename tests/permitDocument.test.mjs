import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/permit-document.js";

test("permit viewer restricts paths and preserves Firebase access denials", async t => {
  const req = { method: "GET", headers: {}, query: { uid: "account", id: "permit", key: "a".repeat(36) + ".pdf" } };
  const res = {
    setHeader(name, value) { this[name] = value; },
    status(n) { this.statusCode = n; return this; },
    end() { return this.statusCode; }
  };
  assert.equal(await handler(req, res), 401);
  assert.match(res["Cache-Control"], /no-store/);
  req.headers.authorization = "Firebase test.token.value";
  assert.equal(await handler({ ...req, query: { ...req.query, id: "../other" } }, res), 400);
  process.env.VITE_FIREBASE_STORAGE_BUCKET = "demo.test";
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  assert.equal(await handler(req, res), 403);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://firebasestorage.googleapis.com/v0/b/demo.test/o/users%2Faccount%2Fpermit-documents%2Fpermit%2F" + req.query.key);
  assert.equal(options.headers.authorization, req.headers.authorization);
});

test("preview reads metadata and returns JSON without requiring media content-length", async t => {
  process.env.VITE_FIREBASE_STORAGE_BUCKET = "demo.test";
  const req = { method: "GET", headers: { authorization: "Firebase test.token.value" },
    query: { uid: "account", id: "permit", key: "a".repeat(36) + ".pdf" } };
  const res = {
    setHeader(name, value) { this[name] = value; },
    end(body) { this.body = JSON.parse(body); }
  };
  const bytes = Buffer.from("%PDF-1.7");
  t.mock.method(globalThis, "fetch", async url => url.endsWith("?alt=media")
    ? new Response(bytes, { headers: { "content-disposition": "attachment" } })
    : Response.json({ size: String(bytes.length) }));
  await handler(req, res);
  assert.equal(res["Content-Type"], "application/json");
  assert.equal(res["Content-Disposition"], undefined);
  assert.deepEqual(Buffer.from(res.body.data, "base64"), bytes);
});

test("preview uses the toolkit bucket when Vercel has no runtime bucket setting", async t => {
  const previous = process.env.VITE_FIREBASE_STORAGE_BUCKET;
  delete process.env.VITE_FIREBASE_STORAGE_BUCKET;
  t.after(() => {
    if (previous === undefined) delete process.env.VITE_FIREBASE_STORAGE_BUCKET;
    else process.env.VITE_FIREBASE_STORAGE_BUCKET = previous;
  });
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  const req = { method: "GET", headers: { authorization: "Firebase test.token.value" },
    query: { uid: "account", id: "permit", key: "a".repeat(36) + ".pdf", bucket: "ignored.test" } };
  const res = { setHeader() {}, status(n) { this.code = n; return this; }, end() { return this.code; } };
  assert.equal(await handler(req, res), 403);
  assert.equal(new URL(request.mock.calls[0].arguments[0]).pathname.split("/")[3],
    "farmers-hub2026.firebasestorage.app");
});
