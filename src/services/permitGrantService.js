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
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { inspectPermitFile, permitFilePath, maxPermitBytes } from "../lib/permitFiles.js";
import { auth, db, storage } from "../firebase";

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

function documentError(code) {
  return Object.assign(new Error("Document read failed"), { code });
}

async function readResponse(url, headers, signal, route) {
  const response = await fetch(url, { headers, signal, cache: "no-store", redirect: "error" })
    .catch(() => { throw documentError(route + "-network"); });
  const stage = response.headers.get("X-Permit-Stage") || route;
  if (!response.ok) throw documentError(stage + "-" + response.status);
  return response;
}

async function readThroughApp(uid, item, headers, signal) {
  const params = new URLSearchParams({ uid, id: item.id, key: item.documentKey });
  const parts = [];
  let offset = 0;
  let size;
  do {
    params.set("offset", String(offset));
    const response = await readResponse("/api/permit-document?" + params, headers, signal, "app");
    if (!response.headers.get("content-type")?.includes("application/json")) throw documentError("app-format");
    const result = await response.json().catch(() => { throw documentError("app-response"); });
    size ??= result.size;
    if (!Number.isInteger(size) || size < 1 || size > maxPermitBytes || result.size !== size) {
      throw documentError("app-size");
    }
    const bytes = Uint8Array.from(atob(result.data), char => char.charCodeAt(0));
    if (bytes.length !== Math.min(size - offset, 2 * 1024 * 1024)) throw documentError("app-incomplete");
    parts.push(bytes);
    offset += bytes.length;
  } while (offset < size);
  return new Blob(parts);
}

async function checkedDocument(blob, key) {
  const { type } = await inspectPermitFile(new File([blob], key))
    .catch(() => { throw documentError("file-format"); });
  return blob.slice(0, blob.size, type);
}

export async function loadPermitFile(uid, item, signal) {
  let path;
  try { path = permitFilePath(uid, item.id, item.documentKey); }
  catch { throw documentError("record-reference"); }
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw documentError("session");
  const token = await user.getIdToken().catch(() => { throw documentError("session"); });
  const headers = { Authorization: "Firebase " + token };
  const bucket = ref(storage, path).bucket;
  const url = "https://firebasestorage.googleapis.com/v0/b/" + encodeURIComponent(bucket)
    + "/o/" + encodeURIComponent(path) + "?alt=media";
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.throwIfAborted();
  signal.addEventListener("abort", cancel);
  const timer = setTimeout(cancel, 6000);
  try {
    const response = await readResponse(url, headers, controller.signal, "direct");
    return await checkedDocument(await response.blob(), item.documentKey);
  } catch (err) {
    if (signal.aborted || /^direct-(401|403|404|429)$/.test(err.code)) throw err;
    try {
      return await checkedDocument(await readThroughApp(uid, item, headers, signal), item.documentKey);
    } catch (fallback) {
      fallback.direct = controller.signal.aborted ? "direct-timeout" : err.code || "direct-body";
      throw fallback;
    }
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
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
