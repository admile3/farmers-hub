// Start Firestore with --rules firestore.rules --project_id demo-toolkit --port 8794.
import { initializeApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, updateDoc,
  deleteDoc, deleteField, serverTimestamp } from "firebase/firestore/lite";
import assert from "node:assert/strict";

const uid = "owner" + Date.now();
function client(sub) {
  const db = getFirestore(initializeApp({ projectId: "demo-toolkit" }, sub));
  connectFirestoreEmulator(db, "127.0.0.1", Number(process.env.TEST_FIRESTORE_PORT || 8794), { mockUserToken: { sub, email: "test@example.com" } });
  return db;
}
const db = client(uid);
const profile = doc(db, "users", uid, "account", "profile");
const denied = promise => assert.rejects(promise, { code: "permission-denied" });
const start = Date.now() - 5000;
const end = new Date(start + 15 * 86400000);
const trial = {
  email: "test@example.com", displayName: "", photoURL: "",
  subscriptionStatus: "trial", subscriptionPlan: null, allowedModules: "all",
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  trialStart: serverTimestamp(), trialEnd: end,
  stripeCustomerId: null, stripeSubscriptionId: null
};
const legacy = { ...trial, trialStart: new Date(start).toISOString(), trialEnd: end.toISOString() };
const forbidden = [
  { testerGrant: {id:"forged"} },
  { subscriptionStatus: "admin" }, { subscriptionStatus: "active" }, { isAdmin: true },
  { subscriptionPlan: "pro" }, { allowedModules: ["sales"] }, { stripeCustomerId: "cus_other" },
  { stripeSubscriptionId: "sub_other" }, { trialEnd: new Date(start + 30 * 86400000) },
  { trialStart: new Date(0) }, { role: "admin" }
];
for (const fields of forbidden) await denied(setDoc(profile, { ...trial, ...fields }));
await denied(setDoc(profile, { ...legacy, trialEnd: "2099-01-01T00:00:00.000Z" }));
await setDoc(profile, legacy);
console.log("Production signup passed");
for (const fields of forbidden) await denied(updateDoc(profile, { ...fields, displayName: "Edited" }));
await denied(updateDoc(profile, { subscriptionStatus: deleteField() }));
await denied(deleteDoc(profile));
await denied(setDoc(profile, { displayName: "Replacement" }));
await updateDoc(profile, { displayName: "Owner", settings: { dashboardDensity: "compact" },
  workspace: { stats: [] }, onboardingComplete: true, sampleDataImported: true, updatedAt: serverTimestamp() });
assert.equal((await getDoc(profile)).data().subscriptionStatus, "trial");
await setDoc(doc(db, "users", uid, "orders", "one"), { total: 1 });
const other = "other" + uid;
const second = client(other);
await denied(getDoc(doc(second, profile.path)));
await denied(updateDoc(doc(second, profile.path), { displayName: "Other" }));
await setDoc(doc(second, "users", other, "account", "profile"), trial);
console.log("Owner updates, isolation, privilege restrictions and timestamp signup passed");

// Seed privileged state using only the local emulator's administrative test interface.
const endpoint = "http://127.0.0.1:" + Number(process.env.TEST_FIRESTORE_PORT || 8794) + "/v1/projects/demo-toolkit/databases/(default)/documents/" + profile.path;
for (const status of ["admin", "active", "expired"]) {
  const response = await fetch(endpoint + "?updateMask.fieldPaths=subscriptionStatus", {
    method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { subscriptionStatus: { stringValue: status } } })
  });
  assert.equal(response.status, 200);
  await updateDoc(profile, { displayName: "Updated " + status, deletionRequested: true });
  await denied(updateDoc(profile, { subscriptionStatus: "trial" }));
  await denied(updateDoc(profile, { stripeCustomerId: "cus_forged" }));
  await denied(deleteDoc(profile));
  assert.equal((await getDoc(profile)).data().subscriptionStatus, status);
}
console.log("Admin, paid and expired account protections passed");
