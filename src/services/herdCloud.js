import { collection, doc, getDocsFromServer, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { createHerdDraft } from "./herdService.js";

const kinds = ["animals", "groups", "costs"];
const keyFor = (kind, record) => {
  if (!record.id || typeof record.id !== "string" || record.id.includes("/")) {
    throw new Error("Invalid herd record ID");
  }
  return kind + "-" + record.id;
};

function index(data) {
  const rows = new Map();
  for (const kind of kinds) {
    for (const record of data[kind]) {
      const id = keyFor(kind, record);
      if (rows.has(id)) throw new Error("Duplicate herd record ID");
      rows.set(id, { kind, record });
    }
  }
  return rows;
}

export function herdStore(uid) {
  if (!uid) throw new Error("Sign in to use Herd Tracker");
  const records = collection(db, "users", uid, "herd");
  const version = doc(records, "revision");
  let state;
  let busy = false;

  async function refresh() {
    if (busy) throw new Error("Save in progress");
    const snapshot = await getDocsFromServer(records);
    const data = { animals: [], groups: [], costs: [] };
    let revision = 0;
    for (const row of snapshot.docs) {
      if (row.id === "revision") {
        revision = row.data().value;
        continue;
      }
      const { kind, record } = row.data();
      if (!kinds.includes(kind) || keyFor(kind, record) !== row.id) throw new Error("Invalid herd data");
      data[kind].push(record);
    }
    const normalized = createHerdDraft(data).data;
    for (const kind of kinds) {
      normalized[kind].sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    }
    state = { data: normalized, revision };
    return normalized;
  }

  async function change(apply, relatedWrite) {
    if (!state || busy) throw new Error("Refresh the herd before saving.");
    busy = true;
    try {
      const base = state;
      const draft = createHerdDraft(base.data);
      const result = apply(draft);
      const before = index(base.data);
      const after = index(draft.data);
      // A single revision protects related records, including group membership and pedigree.
      await runTransaction(db, async tx => {
        const current = await tx.get(version);
        if ((current.data()?.value ?? 0) !== base.revision) {
          throw new Error("Herd changed elsewhere. Refresh before editing again.");
        }
        for (const [id, row] of after) {
          if (JSON.stringify(row) !== JSON.stringify(before.get(id))) tx.set(doc(records,id), row);
        }
        for (const id of before.keys()) {
          if (!after.has(id)) tx.delete(doc(records,id));
        }
        relatedWrite?.(tx);
        tx.set(version, { value: base.revision + 1 });
      });
      state = { data: draft.data, revision: base.revision + 1 };
      return result;
    } finally {
      busy = false;
    }
  }
  return { refresh, change, read: () => state?.data };
}

// The batch and every linked animal/group must advance together.
export async function saveProcessingBatch(store, uid, id, batch) {
  const batches = collection(db, "users", uid, "livestockBatches");
  const ref = id ? doc(batches, id) : doc(batches);
  const finished = ["Processed", "Products Built", "Inventory Added"].includes(batch.status);
  const status = finished ? "Processed" : "Processing";
  await store.change(draft => {
    for (const source of batch.sourceRecords) {
      const animal = source.sourceType === "animal";
      const list = animal ? draft.data.animals : draft.data.groups;
      const record = list.find(row => row.id === source.sourceId);
      if (!record || (!id && record.status !== "Ready for Processing")) {
        throw new Error("Herd changed elsewhere. Refresh before editing again.");
      }
      if (record.status === status) continue;
      const note = (finished ? "Processed through" : "Moved to") + " Butcher Board batch " + batch.name + ".";
      const save = animal ? draft.saveHerdAnimal : draft.saveHerdGroup;
      save({ ...record, status, notes: [record.notes, note].filter(Boolean).join("\n") });
    }
  }, tx => {
    const values = { ...batch, updatedAt: serverTimestamp() };
    if (id) tx.update(ref, values);
    else tx.set(ref, { ...values, createdAt: serverTimestamp() });
  });
  return ref.id;
}
