export function listStatus(list) {
  if (!list.itemCount) return "Empty";
  return list.checkedCount === list.itemCount ? "Completed" : "Unfinished";
}
