import { localDateKey } from "./routines.js";

// Compare calendar dates so daylight saving changes never add an extra day.
export function daysUntil(date, today = localDateKey()) {
  if (!date) return null;
  const day = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) return null;
  return (day - Date.parse(today + "T00:00:00Z")) / 86400000;
}

export function bestByLabel(days) {
  if (days === null) return "";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "1 day past";
  return days < 0 ? `${-days} days past` : `${days} days left`;
}

export function stockChange(item, change) {
  const current = Number(item.quantityOnHand ?? 0);
  if (item.status === "Archived" || !Number.isFinite(current) || ![1, -1].includes(change) || current + change < 0) {
    throw new Error("Invalid stock adjustment");
  }
  const quantityOnHand = Number((current + change).toPrecision(15));
  if (quantityOnHand === 0) return { quantityOnHand, status: "Out of Stock", bestByDate: "" };
  return { quantityOnHand, status: quantityOnHand <= Number(item.reorderPoint) ? "Low Stock" : "In Stock" };
}
