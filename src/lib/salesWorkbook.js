// Keep transaction amounts on one row per sale, even for multi-product sales.
function sheet(name, headers, widths, rows) {
  return {
    sheet: name,
    stickyRowsCount: 1,
    autoFilter: rows.length ? {
      from: { row: 1, column: 1 },
      to: { row: rows.length + 1, column: headers.length }
    } : false,
    columns: widths.map(width => ({ width })),
    data: [headers.map(value => ({ value, fontWeight: "bold" })), ...rows]
  };
}

function numeric(value) {
  if (value == null || value === "") return null;
  return Number.isFinite(Number(value)) ? Number(value) : String(value);
}

function text(value) {
  return value == null ? null : String(value);
}

export function salesSheets(sales) {
  const transactions = [];
  const items = [];
  for (const sale of sales) {
    // The stored calendar day is independent of the browser's time zone.
    const date = { value: new Date(sale.saleDate + "T00:00:00Z"), format: "yyyy-mm-dd" };
    const id = text(sale.id);
    transactions.push([
      date, id, text(sale.entryMode), text(sale.saleType), text(sale.customerName),
      text(sale.marketName), text(sale.paymentMethod), text(sale.paymentStatus),
      numeric(sale.grossSales), numeric(sale.discounts), numeric(sale.fees),
      numeric(sale.tax), numeric(sale.tips), numeric(sale.netSales), text(sale.notes),
      text(sale.source), text(sale.sourceOrderId), text(sale.squarePaymentId),
      text(sale.squareOrderId), text(sale.customerId)
    ]);
    for (const line of sale.lines || []) {
      items.push([
        date, id, text(line.productName), text(line.variantName), text(line.productCategory),
        numeric(line.quantity), text(line.unit), numeric(line.unitPrice), numeric(line.discount),
        numeric(line.lineTotal), text(line.notes), text(line.productId), text(line.variantId)
      ]);
    }
  }
  return [
    sheet("Sales", [
      "Sale date", "Sale ID", "Entry mode", "Sale type", "Customer", "Market or event",
      "Payment method", "Payment status", "Gross sales", "Sale discount", "Fees", "Tax",
      "Tips", "Net sales", "Notes", "Source", "Order ID", "Square payment ID", "Square order ID", "Customer ID"
    ], [16, 32, 18, 22, 25, 25, 21, 20, 16, 18, 12, 12, 12, 16, 40, 16, 28, 32, 32, 28], transactions),
    sheet("Line items", [
      "Sale date", "Sale ID", "Product", "Variant", "Category", "Quantity", "Unit",
      "Unit price", "Line discount", "Line total", "Notes", "Product ID", "Variant ID"
    ], [16, 32, 30, 22, 20, 14, 14, 15, 18, 15, 40, 28, 28], items)
  ];
}

export async function downloadSales(sales, start, end) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  await writeExcelFile(salesSheets(sales)).toFile(`sales-${start}-to-${end}.xlsx`);
}
