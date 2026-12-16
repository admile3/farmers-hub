export function shiftPeriod(date, view, direction) {
  const next = new Date(date);
  if (view === "month") {
    // Move from day one so a 31st cannot spill into the following month.
    next.setMonth(date.getMonth() + direction, 1);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0);
    next.setDate(Math.min(date.getDate(), last.getDate()));
  } else {
    next.setDate(date.getDate() + direction * (view === "week" ? 7 : 1));
  }
  return next;
}
