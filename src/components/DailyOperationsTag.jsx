import JsBarcode from "jsbarcode";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";

const instructions = {
  task: "SCAN WHEN COMPLETE",
  station: "STATION",
  reorder: "SCAN TO RE-ORDER"
};

function LinearBarcode({ value }) {
  const svg = useRef(null);
  useLayoutEffect(() => {
    // Keep a quiet zone of 10 modules on either side of the symbol.
    JsBarcode(svg.current, value, {
      format: "CODE128", displayValue: false, width: 2, height: 120, margin: 20
    });
  }, [value]);
  return <svg ref={svg} className="routineBarcode" />;
}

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
      {item.type === "task" && item.tagFormat === "code128"
        ? <LinearBarcode value={item.barcode} />
        : <QRCodeSVG value={item.barcode} size={220} level="M" marginSize={4} />}
      <code>{item.barcode}</code>
    </div>,
    document.body
  );
}
