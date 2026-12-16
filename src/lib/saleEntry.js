// A new row starts at quantity one. Only a name, product, price or discount
// distinguishes an intentional entry from an untouched row.
export function enteredLines(lines) {
  return lines.filter(line => line.productId || line.productName?.trim() ||
    (line.unitPrice != null && line.unitPrice !== "") || Number(line.discount));
}

export function lineError(lines) {
  if (!lines.length) return "Choose a product or enter an item name and price.";
  for (const [index, line] of lines.entries()) {
    const prefix = "Item " + (index + 1) + " — ";
    if (!line.productId && !line.productName?.trim()) return prefix + "enter a name.";
    if (!(Number(line.quantity) > 0)) return prefix + "enter a quantity above zero.";
    if (line.unitPrice == null || line.unitPrice === "" || !(Number(line.unitPrice) >= 0))
      return prefix + "enter a price, including zero for a free item.";
    if (Number(line.discount) < 0 || Number(line.discount) > Number(line.quantity) * Number(line.unitPrice))
      return prefix + "check the discount against the item subtotal.";
  }
  return "";
}
