import test from "node:test";
import assert from "node:assert/strict";
import { confirmedProfile, resetRequestStatus } from "../src/lib/accountJourney.mjs";

const snapshot = (status, metadata = {}) => ({
  id: "profile", metadata, exists: () => Boolean(status),
  data: () => ({ subscriptionStatus: status, allowedModules: ["sales", "inventory"] })
});

test("checkout ignores stale, uncommitted and other-account updates", () => {
  for (const metadata of [{fromCache:true}, {hasPendingWrites:true}]) {
    assert.equal(confirmedProfile(snapshot("active",metadata),"a","a"), null);
  }
  for (const uid of [undefined, "b"]) {
    assert.equal(confirmedProfile(snapshot("active"),"a",uid), null);
  }
});

test("only an active server profile confirms checkout and preserves module selection", () => {
  for (const status of [null, "expired", "trial", "admin"]) {
    assert.equal(confirmedProfile(snapshot(status),"a","a"), null);
  }
  assert.deepEqual(confirmedProfile(snapshot("active"),"a","a").allowedModules, ["sales","inventory"]);
});

test("password reset keeps unknown addresses private and distinguishes retryable errors", () => {
  assert.equal(resetRequestStatus("auth/user-not-found"), "sent");
  assert.equal(resetRequestStatus("auth/too-many-requests"), "limited");
  assert.equal(resetRequestStatus("auth/network-request-failed"), "failed");
});
