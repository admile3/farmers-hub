// Single-use in-memory handoff. Never persist label artwork in browser storage.
let pending;
export function queueTags(batch) {
  pending = batch;
}
export function takeTags(uid) {
  const batch = pending;
  pending = null;
  return batch && batch.uid === uid ? batch : null;
}
