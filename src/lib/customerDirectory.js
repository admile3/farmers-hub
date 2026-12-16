import { daysUntil } from "./inventory.js";
import { isClosedOrder } from "./orderQueue.js";

export function followUpStatus(date, today) {
  const days = daysUntil(date, today);
  if (days === null || days > 14) return "";
  if (days < 0) return "Overdue";
  return days === 0 ? "Today" : "Upcoming";
}

export function isWholesale(customer) {
  return ["Wholesale buyer", "Restaurant / food service", "Retail shop"].includes(customer.customerType);
}

export function customerHistory(orders) {
  const history = new Map();
  for (const order of orders) {
    if (!order.customerId || order.customerMode === "oneTime") continue;
    if (!history.has(order.customerId)) history.set(order.customerId, { orders: [], open: 0 });
    const entry = history.get(order.customerId);
    entry.orders.push(order);
    if (!isClosedOrder(order)) entry.open++;
  }
  for (const entry of history.values()) {
    entry.orders.sort((a, b) => (b.orderDate || "").localeCompare(a.orderDate || ""));
  }
  return history;
}
