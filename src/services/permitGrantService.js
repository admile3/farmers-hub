import {
  collection,
  runTransaction,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc
} from "firebase/firestore";
import { deleteObject, getBlob, ref, uploadBytes } from "firebase/storage";
import { inspectPermitFile, maxPermitBytes, permitFilePath } from "../lib/permitFiles.js";
import { db, storage } from "../firebase";

function permitGrantCollection(userId) {
  return collection(db, "users", userId, "permitGrantItems");
}

export async function getPermitGrantItems(userId) {
  const q = query(permitGrantCollection(userId), orderBy("dueDate", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data()
  }));
}

export async function savePermitGrantItem(userId, item) {
  const itemId = item.id || `permit-grant-${Date.now()}`;
  const docRef = doc(db, "users", userId, "permitGrantItems", itemId);

  await setDoc(
    docRef,
    {
      ...item,
      id: itemId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  return itemId;
}

export async function deletePermitGrantItem(userId, itemId, expectedKey = "") {
  const docRef = doc(db, "users", userId, "permitGrantItems", itemId);
  const key = await runTransaction(db, async tx => {
    const snapshot = await tx.get(docRef);
    if ((snapshot.data()?.documentKey || "") !== expectedKey) {
      throw new Error("Record changed elsewhere. Refresh before deleting.");
    }
    tx.delete(docRef);
    return snapshot.data()?.documentKey;
  });
  return removeFile(userId, itemId, key);
}

async function removeFile(uid, id, key) {
  if (!key) return true;
  try {
    await deleteObject(ref(storage, permitFilePath(uid, id, key)));
    return true;
  } catch (error) {
    return error.code === "storage/object-not-found";
  }
}

export async function downloadPermitFile(uid, item) {
  const path = permitFilePath(uid, item.id, item.documentKey);
  const blob = await getBlob(ref(storage, path), maxPermitBytes);
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = item.documentName || "permit." + item.documentKey.split(".").pop();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
}

// Replace the reference only after upload. Never remove the old object before commit.
export async function commitPermit(uid, item, previous, file = null) {
  const record = doc(permitGrantCollection(uid), item.id);
  const oldKey = previous?.documentKey || "";
  const next = { ...item, documentKey: item.documentKey || "" };
  if (file) {
    const { type, extension } = await inspectPermitFile(file);
    next.documentKey = crypto.randomUUID() + "." + extension;
    next.documentName = file.name;
    const path = permitFilePath(uid, item.id, next.documentKey);
    await uploadBytes(ref(storage, path), file, {
      contentType: type, contentDisposition: "attachment", cacheControl: "private, no-store"
    });
  }
  try {
    await runTransaction(db, async tx => {
      const saved = await tx.get(record);
      if (saved.exists() !== Boolean(previous) || (saved.data()?.documentKey || "") !== oldKey) {
        throw new Error("Record changed elsewhere. Refresh before saving.");
      }
      tx.set(record, { ...next, updatedAt: serverTimestamp() }, { merge: true });
    });
  } catch (error) {
    // An interrupted response can leave the commit outcome unknown.
    // Keep the object in that case so a committed reference stays usable.
    if (file && (error.message?.startsWith("Record changed") ||
        ["permission-denied", "invalid-argument", "failed-precondition"].includes(error.code))) {
      await removeFile(uid, item.id, next.documentKey);
    }
    throw error;
  }
  const cleaned = oldKey === next.documentKey || await removeFile(uid, item.id, oldKey);
  return { savedRecord: next, cleaned };
}
