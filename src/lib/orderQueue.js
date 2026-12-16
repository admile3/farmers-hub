export function isClosedOrder(order) {
  return order.status === "Completed" || order.status === "Cancelled";
}

export function dueLabel(order, today) {
  if (!order.dueDate) return "No date";
  if (isClosedOrder(order)) return order.dueDate;
  if (order.dueDate < today) return "Overdue";
  if (order.dueDate === today) return "Due today";
  return order.dueDate;
}

export function matchesQueue(order, filter, today) {
  if (filter === "All orders") return true;
  if (filter === "Open orders") return !isClosedOrder(order);
  if (filter === "Overdue" || filter === "Due today") return dueLabel(order, today) === filter;
  return (order.status || "Draft") === filter;
}

export function compareOrders(a, b) {
  const closed = Number(isClosedOrder(a)) - Number(isClosedOrder(b));
  if (closed) return closed;
  const dates = (a.dueDate || "").localeCompare(b.dueDate || "");
  if (isClosedOrder(a)) return -dates;
  if (!a.dueDate || !b.dueDate) return Number(!a.dueDate) - Number(!b.dueDate);
  return dates;
}
