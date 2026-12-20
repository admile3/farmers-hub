import { requestFor, receivedStock } from "../lib/supplies.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  runTransaction,
  setDoc,
} from "firebase/firestore";

import { db } from "../firebase";

function reorderItemCollection(userId) {
  return collection(db, "users", userId, "dailyOperationReorderItems");
}

function reorderRequestCollection(userId) {
  return collection(db, "users", userId, "dailyOperationReorderRequests");
}

function randomToken(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = "";

  for (let index = 0; index < length; index += 1) {
    value += chars[Math.floor(Math.random() * chars.length)];
  }

  return value;
}

function cleanReorderItem(item = {}) {
  return {
    name: item.name || "",
    category: item.category || "General Supplies",
    vendor: item.vendor || "",
    purchaseUrl: item.purchaseUrl || "",
    notes: item.notes || "",
    sku: item.sku,
    location: item.location,
    upc: item.upc,
    cost: item.cost,
    quantity: Number(item.quantity),
    unit: item.unit,
    packageSize: Number(item.packageSize),
    inventoryId: item.inventoryId,
    tagFormat: item.tagFormat,
    barcode: item.barcode || `FH-REORDER-${randomToken()}`,
    active: item.active !== false,
    sortOrder: Number(item.sortOrder) || 0,
    updatedAt: serverTimestamp(),
  };
}

export async function getReorderItems(userId) {
  if (!userId) return [];

  const snapshot = await getDocs(
    query(reorderItemCollection(userId), orderBy("sortOrder", "asc")),
  );

  return snapshot.docs.map((itemDoc) => ({
    id: itemDoc.id,
    ...itemDoc.data(),
  }));
}

export async function saveReorderItem(userId, item) {
  if (!userId)
    throw new Error("A user ID is required to save a re-order item.");

  const clean = cleanReorderItem(item);

  if (item.id) {
    await setDoc(
      doc(db, "users", userId, "dailyOperationReorderItems", item.id),
      { ...clean, createdAt: item.createdAt || null },
      { merge: true },
    );
    return item.id;
  }

  const ref = await addDoc(reorderItemCollection(userId), {
    ...clean,
    createdAt: serverTimestamp(),
  });

  return ref.id;
}

export async function deleteReorderItem(userId, itemId) {
  if (!userId || !itemId)
    throw new Error("A user ID and re-order item ID are required.");
  await deleteDoc(
    doc(db, "users", userId, "dailyOperationReorderItems", itemId),
  );
}

export async function getReorderRequests(userId) {
  if (!userId) return [];

  const snapshot = await getDocs(
    query(reorderRequestCollection(userId), orderBy("requestedAt", "desc")),
  );

  return snapshot.docs.map((requestDoc) => ({
    id: requestDoc.id,
    ...requestDoc.data(),
  }));
}

// Keep the original collection names and tag codes. A pointer on the supply
// serializes simultaneous scans, including scans from different devices.
export async function queueSupply(uid, item, method, legacy) {
  const list = reorderRequestCollection(uid);
  const ref = doc(list);
  return runTransaction(db, async (tx) => {
    if (item.id) {
      const supply = doc(reorderItemCollection(uid), item.id);
      const saved = await tx.get(supply);
      if (!saved.exists() || saved.data().active === false)
        throw Error("Supply unavailable. Refresh the library.");
      const pending = saved.data().openRequest || legacy?.id;
      if (pending) {
        const prior = await tx.get(doc(list, pending));
        if (prior.exists() && prior.data().status !== "received")
          return { duplicate: prior.id };
      }
      tx.update(supply, { openRequest: ref.id });
    }
    tx.set(ref, {
      ...requestFor(item, method),
      requestedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    return { id: ref.id };
  });
}

export async function updateRequests(uid, rows, action, changes = {}) {
  if (!rows.length || rows.length > 200)
    throw Error("Select between 1 and 200 purchases.");
  await runTransaction(db, async (tx) => {
    const purchases = await Promise.all(
      rows.map(async (row) => {
        const ref = doc(reorderRequestCollection(uid), row.id);
        const current = (await tx.get(ref)).data();
        if (
          !current ||
          current.status !== row.status ||
          current.status === "received" ||
          current.quantity !== row.quantity ||
          current.cost !== row.cost
        )
          throw Error("This request changed. Refresh the list.");
        return { ref, current };
      }),
    );
    const stock = new Map();
    if (action === "received" && changes.stock) {
      for (const { current } of purchases) {
        if (!current.inventoryId) continue;
        const id = current.inventoryId;
        if (!stock.has(id)) {
          const ref = doc(db, "users", uid, "inventoryItems", id);
          stock.set(id, { ref, data: (await tx.get(ref)).data() });
        }
        const entry = stock.get(id);
        entry.patch = receivedStock(entry.data, current, changes.updateCost);
        entry.data = { ...entry.data, ...entry.patch };
      }
    }
    for (const { ref, patch } of stock.values())
      tx.update(ref, { ...patch, updatedAt: serverTimestamp() });
    for (const { ref } of purchases) {
      if (action === "remove") tx.delete(ref);
      else if (action === "edit")
        tx.update(ref, {
          quantity: changes.quantity,
          cost: changes.cost,
          updatedAt: serverTimestamp(),
        });
      else
        tx.update(ref, {
          status: action,
          updatedAt: serverTimestamp(),
          ...(action === "received"
            ? { receivedAt: serverTimestamp() }
            : { orderedAt: action === "ordered" ? serverTimestamp() : null }),
        });
    }
  });
}
