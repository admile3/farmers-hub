import { localDateKey } from "./routines.js";

export function addDays(value, offset) {
  if (!value) return "";
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() + (Number(offset) || 0));
  return Number.isNaN(date.getTime()) ? "" : localDateKey(date);
}

// Filter the task board only. Keep the full dated history for Calendar.
const stages = ["Planned", "Planted", "Germinated", "Moved to Light", "Transplanted", "Ready"];
const completedAt = { Plant: 1, Germination: 2, Move: 3, Transplant: 4, Harvest: 6 };

export function taskIsPending(status, type) {
  if (status === "Harvested" || status === "Failed") return false;
  return stages.indexOf(status) < completedAt[type];
}
