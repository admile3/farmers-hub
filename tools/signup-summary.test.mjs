import test from "node:test";
import assert from "node:assert/strict";
import { authorized, summary } from "../api/owner-signups.js";

test("requires configured bearer token", () => {
  delete process.env.OWNER_WIDGET_KEY;
  assert.equal(authorized("Bearer undefined"), false);
  process.env.OWNER_WIDGET_KEY = "a".repeat(64);
  assert.equal(authorized("Bearer " + "b".repeat(64)), false);
  assert.equal(authorized("Bearer " + "a".repeat(64)), true);
  delete process.env.OWNER_WIDGET_KEY;
});
test("pages, uses Eastern midnight, ignores repeat logins and omits identifiers", async () => {
  const now = new Date("2026-06-01T04:05:00Z");
  const listUsers = async (_size, token) => ({
    users: [{email:"test@example.org", metadata:{
      creationTime: token ? "2026-06-01T04:00:00Z" : "2026-06-01T03:59:59Z",
      lastSignInTime: now.toISOString()
    }}],
    pageToken: token ? undefined : "next"
  });
  assert.deepEqual(await summary({listUsers},now), {
    total:2,today:1,latest:Date.parse("2026-06-01T04:00:00Z"),asOf:now.getTime(),day:"2026-06-01"
  });
});

test("entrypoint rejects requests before Firebase initialization", async () => {
  const { default: handler } = await import("../api/owner-signups.js");
  const res = {setHeader(){}, status(code){this.code=code;return this}, end(){}};
  await handler({method:"GET",headers:{}},res);
  assert.equal(res.code,401);
});
