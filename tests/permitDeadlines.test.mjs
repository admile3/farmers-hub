import test from "node:test";
import assert from "node:assert/strict";
import { getDueStatus, getRelevantDate } from "../src/lib/permitDeadlines.js";

test("a pending application keeps its deadline until submitted", () => {
  const item = { dueDate:"2026-06-01", renewalDate:"2027-06-01" };
  assert.equal(getRelevantDate(item), item.dueDate);
  assert.equal(getRelevantDate({...item,status:"Approved"}), item.renewalDate);
  assert.equal(getRelevantDate({...item,status:"Denied"}), "");
  assert.equal(getRelevantDate({status:"Complete",dueDate:item.dueDate}), "");
});
test("month reminders clamp to leap day", () => {
  const item = {dueDate:"2024-03-31", reminderUnit:"months", reminderAmount:1};
  assert.equal(getDueStatus(item,"2024-02-28").inWindow,false);
  assert.equal(getDueStatus(item,"2024-02-29").inWindow,true);
});
test("week and same-day reminders exclude overdue items", () => {
  const item = {dueDate:"2026-11-04", reminderUnit:"weeks", reminderAmount:1};
  assert.equal(getDueStatus(item,"2026-10-28").inWindow,true);
  assert.equal(getDueStatus(item,"2026-10-27").inWindow,false);
  item.reminderAmount=0;
  assert.equal(getDueStatus(item,"2026-11-03").inWindow,false);
  assert.equal(getDueStatus(item,"2026-11-04").inWindow,true);
  assert.equal(getDueStatus(item,"2026-11-05").inWindow,false);
});
