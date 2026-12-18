export function localDateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function taskRunsToday(task, date = new Date()) {
  if (task.active === false) return false;
  const day = date.getDay();
  if (task.scheduleType === "weekdays") return day >= 1 && day <= 5;
  if (task.scheduleType === "custom") return (task.daysOfWeek || []).includes(day);
  return true;
}
