export const blankSupply = {
  name: "",
  category: "General Supplies",
  vendor: "",
  purchaseUrl: "",
  notes: "",
  sku: "",
  location: "",
  upc: "",
  packageSize: 1,
  cost: "",
  quantity: 1,
  unit: "pack",
  inventoryId: "",
  tagFormat: "qr",
  active: true,
};
export const code = (value) =>
  String(value || "")
    .trim()
    .toUpperCase();
export function findSupply(items, value) {
  const key = code(value);
  const found = key
    ? items.filter(
        (i) =>
          i.active !== false && [code(i.barcode), code(i.upc)].includes(key),
      )
    : [];
  if (found.length !== 1)
    throw Error(
      found.length
        ? "Multiple supplies match. Check their product codes."
        : "No matching supply. Check the code or add it to your library.",
    );
  return found[0];
}
export function safeLink(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}
export const amount = (row) =>
  (Math.round(Number(row.cost || 0) * 100) * (Number(row.quantity) || 1)) / 100;
export function requestFor(item, method) {
  const {
    name,
    category,
    vendor,
    purchaseUrl,
    notes,
    quantity,
    cost,
    packageSize,
    unit,
    inventoryId,
    sku,
  } = { ...blankSupply, ...item };
  return {
    itemId: item.id || "",
    itemName: name,
    category,
    vendor,
    purchaseUrl,
    notes,
    quantity: Number(quantity),
    cost,
    packageSize: Number(packageSize),
    unit,
    inventoryId,
    sku,
    status: "needed",
    requestMethod: method,
  };
}
export function receivedStock(stock, row, updateCost) {
  if (!stock || stock.status === "Archived")
    throw Error("Check the linked inventory item before receiving.");
  const quantityOnHand =
    Number(stock.quantityOnHand || 0) +
    Number(row.quantity) * Number(row.packageSize);
  if (
    !Number.isFinite(quantityOnHand) ||
    !(row.packageSize > 0 && row.quantity > 0)
  )
    throw Error("Check the supply quantity.");
  return {
    quantityOnHand,
    status:
      quantityOnHand <= Number(stock.reorderPoint) ? "Low Stock" : "In Stock",
    ...(updateCost && row.cost !== "" && row.cost != null
      ? { costPerUnit: Number(row.cost) / row.packageSize }
      : {}),
  };
}
