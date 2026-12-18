const normalized = value => String(value || "").trim().toLowerCase();

export function marketPickups(orders, date) {
  return orders.filter(order => date && order.dueDate === date &&
    order.fulfillmentType === "Market pickup" &&
    ["Confirmed", "In Production", "Ready"].includes(order.status));
}

// Manual catalog items use their document ID. Recipe modules prefix their IDs.
function matchesProduct(product, row, unit) {
  if (!product.sourceProductId || !row.productId || !normalized(unit) ||
      normalized(unit) !== normalized(product.unitLabel)) return false;
  const id = product.sourceProductId;
  if (product.sourceType === "manual") return row.productId === id;
  if (product.sourceType === "baking") return row.productId === `baking-${id}`;
  if (product.sourceType !== "spice" || product.sourceVariantIndex == null || product.sourceVariantIndex === "") return false;
  const variant = `spice-${id}-variant-${product.sourceVariantIndex}`;
  return row.productId === `spice-${id}-${product.sourceVariantIndex}` ||
    row.productId === variant || (row.productId === `spice-${id}` && row.variantId === variant);
}

export function prepReference(product, inventory, pickups, date) {
  const stock = inventory?.filter(row => row.status !== "Archived" &&
    (!row.bestByDate || row.bestByDate >= date) && matchesProduct(product, row, row.unit));
  const lines = pickups?.flatMap(order => order.lineItems || [])
    .filter(line => matchesProduct(product, line, line.unitLabel));
  return {
    onHand: stock?.length ? stock.reduce((n, row) => n + (Number(row.quantityOnHand) || 0), 0) : null,
    reserved: lines?.length ? lines.reduce((n, line) => n + (Number(line.quantity) || 0), 0) : null
  };
}
