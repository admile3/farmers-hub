import test from "node:test";
import assert from "node:assert/strict";
import { followUpStatus, customerHistory, isWholesale } from "../src/lib/customerDirectory.js";

test("follow-ups include overdue dates, today and the next 14 local days", () => {
  const today = "2026-12-24";
  assert.equal(followUpStatus("2026-12-23", today), "Overdue");
  assert.equal(followUpStatus(today, today), "Today");
  assert.equal(followUpStatus("2027-01-07", today), "Upcoming");
  assert.equal(followUpStatus("2027-01-08", today), "");
  assert.equal(followUpStatus("", today), "");
});
test("history groups by ID, skips unlinked orders and counts open orders like Orders", () => {
  const base = { customerId: "a", customerSnapshot: {name:"Sam"}, orderDate:"2026-04-10" };
  const history = customerHistory([
    {...base, status:"Completed"}, {...base, orderDate:"2026-05-01", status:"Ready"},
    {...base, status:"Cancelled"}, {...base, customerId:"b", status:"Draft"},
    {...base, customerMode:"oneTime"}, {...base, customerId:""}
  ]);
  assert.equal(history.size, 2);
  assert.equal(history.get("a").orders.length, 3);
  assert.equal(history.get("a").orders[0].status, "Ready");
  assert.equal(history.get("a").open, 1);
  assert.equal(history.get("b").open, 1);
});
test("wholesale filter includes restaurants and shops", () => {
  for (const customerType of ["Wholesale buyer", "Restaurant / food service", "Retail shop"]) {
    assert.ok(isWholesale({customerType}));
  }
  assert.equal(isWholesale({customerType:"Retail customer"}), false);
});
