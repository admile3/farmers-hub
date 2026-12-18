import { doc, runTransaction } from "firebase/firestore";
import { db } from "../firebase";
import { herdStore } from "./herdCloud.js";

// This is the only browser storage access in the toolkit. Never write new data here.
const sources = {
  herd: {
    animals: "farmersHub_herdAnimals",
    groups: "farmersHub_herdGroups",
    costs: "farmersHub_herdInputCosts"
  },
  baking: {
    recipes: "bakingPlannerRecipes",
    settings: "bakingPlannerSettings",
    env: "bakingPlannerEnv",
    productionDate: "bakingPlannerProductionDate",
    productionItems: "bakingPlannerProductionItems",
    productionCompletions: "bakingPlannerProductionCompletions",
    pantryItems: "bakingPlannerPantryItems"
  }
};

function capture(keys) {
  return Object.entries(keys).map(([field, key]) => ({
    field, key, raw: window.localStorage.getItem(key)
  })).filter(item => item.raw !== null);
}

function clearConfirmed(entries) {
  // Another tab may have edited an old copy while the transaction was pending.
  for (const { key, raw } of entries) {
    if (window.localStorage.getItem(key) === raw) window.localStorage.removeItem(key);
  }
}

export async function migratePreferences(uid) {
  const entries = capture({
    collapsed: "toolkitNav_" + uid,
    pins: "toolkitPins_" + uid,
    recent: "toolkitRecent_" + uid,
    density: "toolkitDensity_" + uid,
    stats: "dashboardStatCards_" + uid,
    sidebarHidden: "marketVendorSidebarHidden"
  });
  if (!entries.length) return {};
  const ref = doc(db, "users", uid, "account", "profile");
  const result = await runTransaction(db, async tx => {
    const profile = (await tx.get(ref)).data();
    if (!profile) throw new Error("Missing profile");
    const workspace = {};
    let density;
    for (const { field, raw } of entries) {
      if (field === "density") {
        if (!profile.workspace?.densityImported && ["compact","comfortable"].includes(raw)) {
          density = raw;
          workspace.densityImported = true;
        }
      } else if (profile.workspace?.[field] == null) {
        if (field === "sidebarHidden") workspace[field] = raw === "true";
        else if (field === "stats") {
          const keys = JSON.parse(raw);
          if (Array.isArray(keys)) workspace.stats = keys.filter(k => typeof k === "string").slice(0, 5);
        } else workspace[field] = raw.split(field === "collapsed" ? "|" : ",").filter(Boolean);
      }
    }
    if (Object.keys(workspace).length) {
      tx.set(ref, { workspace, ...(density ? { settings: { dashboardDensity: density } } : {}) }, { merge: true });
    }
    return { ...profile.workspace, ...workspace, density: density || profile.settings?.dashboardDensity || "comfortable" };
  });
  clearConfirmed(entries);
  return result;
}

export function findLegacyData() {
  return Object.entries(sources).flatMap(([kind, keys]) => {
    const entries = capture(keys);
    return entries.length ? [{ kind, entries }] : [];
  });
}

function stable(value) {
  return JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
}

export async function importHerd(uid, data) {
  const store = herdStore(uid);
  await store.refresh();
  await store.change(draft => {
    for (const kind of Object.keys(sources.herd)) {
      const rows = kind in data ? data[kind] : [];
      if (!Array.isArray(rows)) throw new Error("Invalid herd data");
      const existing = new Map(draft.data[kind].map(row => [row.id, row]));
      for (const row of rows) {
        const other = existing.get(row.id);
        if (!other) draft.data[kind].push(row);
        else if (stable(other) !== stable(row)) throw new Error("Herd conflict");
      }
    }
  });
}

export async function importLegacy(uid, { kind, entries }) {
  if (entries.some(({key,raw}) => window.localStorage.getItem(key) !== raw)) {
    throw new Error("Browser copy changed");
  }
  const data = Object.fromEntries(entries.map(({field,raw}) => [field, JSON.parse(raw)]));
  for (const [field, value] of Object.entries(data)) {
    const valid = field === "productionDate" ? typeof value === "string"
      : ["settings", "env"].includes(field) ? value && typeof value === "object" && !Array.isArray(value)
      : Array.isArray(value);
    if (!valid) throw new Error("Invalid browser record");
  }
  let recovered = false;
  if (kind === "herd") {
    await importHerd(uid, data);
  } else {
    const main = doc(db, "users", uid, "bakingPlanner", "main");
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(stable(data)));
    const key = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
    recovered = await runTransaction(db, async tx => {
      const current = (await tx.get(main)).data() || {};
      const conflict = Object.keys(data).some(k => k in current && stable(data[k]) !== stable(current[k]));
      if (conflict) {
        // Never replace a newer planner with a stale browser backup.
        tx.set(doc(db, "users", uid, "bakingPlanner", "recovery-" + key), data);
      } else {
        tx.set(main, data, { merge: true });
      }
      return conflict;
    });
  }
  clearConfirmed(entries);
  return recovered;
}
