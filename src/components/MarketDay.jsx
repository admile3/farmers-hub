import { useEffect, useState } from "react";
import { ShoppingBag, ClipboardList, PackagePlus, CalendarPlus } from "lucide-react";
import { getOrders } from "../services/orderService";
import { getMarketPrepPlans } from "../services/marketPrepService";
import { getDailyOperationLogs, getDailyOperationTasks } from "../services/dailyOperationsService";
import { localDateKey, taskRunsToday } from "../lib/routines";

const actions = [
  ["sales", "Record sale", ShoppingBag],
  ["orders", "New order", ClipboardList],
  ["pricing", "Add product", PackagePlus],
  ["market-prep", "New market plan", CalendarPlus]
];

export default function MarketDay({ uid, Link, deadlines, loading, failed }) {
  const [today, setToday] = useState(() => localDateKey());
  const [summary, setSummary] = useState({});
  useEffect(() => {
    const timer = setInterval(() => setToday(localDateKey()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    setSummary({});
    function load(key, promise) {
      const update = value => {
        if (active) setSummary(previous => ({ ...previous, [key]: value }));
      };
      promise.then(update, () => update("Couldn’t load · Open to check"));
    }
    load("orders", getOrders(uid).then(rows => {
      const open = rows.filter(row => !["Completed", "Cancelled"].includes(row.status));
      const due = open.filter(row => row.dueDate && row.dueDate <= today).length;
      return open.length ? `${open.length} open · ${due} due or overdue` : "No open orders";
    }));
    load("market", getMarketPrepPlans(uid).then(plans => {
      const next = plans.filter(plan => plan.marketDate >= today)
        .sort((a, b) => a.marketDate.localeCompare(b.marketDate))[0];
      if (!next) return "No upcoming plans";
      const date = next.marketDate === today ? "Today" :
        new Date(next.marketDate + "T12:00:00").toLocaleDateString(undefined, {month:"short", day:"numeric"});
      return `${next.marketName || "Market"} · ${date}`;
    }));
    load("tasks", Promise.all([getDailyOperationTasks(uid), getDailyOperationLogs(uid, today)])
      .then(([tasks, logs]) => {
        const done = new Set(logs.map(log => log.taskId));
        const scheduled = tasks.filter(task => taskRunsToday(task));
        return scheduled.length ? `${scheduled.filter(task => !done.has(task.id)).length} of ${scheduled.length} left` : "No routines today";
      }));
    return () => { active = false; };
  }, [uid, today]);

  const deadline = failed ? "Couldn’t load · Open to check" : loading ? "Loading…" :
    deadlines.length ? `${deadlines[0].title} · ${deadlines[0].due}` : "None in the next 60 days";
  return (
    <section className="marketDay" aria-label="Market day">
      <nav aria-label="Quick actions" className="dayActions">
        {actions.map(([path, title, Icon]) => (
          <Link key={path} to={`/${path}?action=new`}><Icon size={18} />{title}</Link>
        ))}
      </nav>
      <h2>Today</h2>
      <div className="daySummary">
        {[
          ["Next market", summary.market, "/market-prep"],
          ["Orders", summary.orders, "/orders"],
          ["Permit & grant deadlines", deadline, "/permit-grants"],
          ["Daily tasks", summary.tasks, "/daily-operations"]
        ].map(([label, value, path]) => (
          <Link key={path} to={path}><span>{label}</span><strong>{value ?? "Loading…"}</strong></Link>
        ))}
      </div>
    </section>
  );
}
