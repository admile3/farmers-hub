import { useEffect } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";

const instructions = {
  task: "SCAN WHEN COMPLETE",
  station: "STATION",
  reorder: "SCAN TO RE-ORDER"
};

export default function DailyOperationsTag({ item, onClear }) {
  useEffect(() => {
    // Print only after React has mounted both the label and its QR paths.
    const clear = () => onClear(null);
    window.addEventListener("afterprint", clear);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", clear);
    };
  }, [item, onClear]);

  return createPortal(
    <div className="dailyOpsPrintTag">
      <strong>{item.name}</strong>
      <span>{instructions[item.type]}</span>
      <QRCodeSVG value={item.barcode} size={220} level="M" marginSize={4} />
      <code>{item.barcode}</code>
    </div>,
    document.body
  );
}
