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
  assert.equal(url, "https://firebasestorage.googleapis.com/v0/b/demo.test/o/users%2Faccount%2Fpermit-documents%2Fpermit%2F" + req.query.key + "?alt=media");
  assert.equal(options.headers.authorization, req.headers.authorization);
});
