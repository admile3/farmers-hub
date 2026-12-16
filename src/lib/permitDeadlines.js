import { daysUntil } from "./inventory.js";
import { localDateKey } from "./routines.js";

export function getRelevantDate(item) {
  if (item.status === "Denied") return "";
  if (["Approved", "Renewal Needed"].includes(item.status)) return item.renewalDate || item.dueDate || "";
  if (["Complete", "Submitted"].includes(item.status)) {
    return item.renewalDate || "";
  }
  return item.dueDate || item.renewalDate || "";
}

export function reminderAmount(value) {
  return value === "" || value == null || !Number.isSafeInteger(Number(value)) || Number(value) < 0
    ? 30 : Number(value);
}

export function getDueStatus(item, today = localDateKey()) {
  const date = getRelevantDate(item);
  const days = daysUntil(date, today);
  if (days === null) return { label: "No deadline", tone: "neutral", days, inWindow: false };
  if (days < 0) return { label: "Overdue", tone: "danger", days, inWindow: false };

  const amount = reminderAmount(item.reminderAmount);
  let inWindow = days <= amount * (item.reminderUnit === "weeks" ? 7 : 1);
  if (item.reminderUnit === "months") {
    const [year, month, day] = date.split("-").map(Number);
    const start = new Date(year, month - 1 - amount, 1);
    const last = new Date(year, month - amount, 0).getDate();
    start.setDate(Math.min(day, last));
    inWindow = today >= localDateKey(start);
  }
  return {
    label: days === 0 ? "Due today" : "In " + days + "d",
    tone: !inWindow ? "good" : days <= 7 ? "danger" : "warning",
    days, inWindow
  };
}
