import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import DailyOperationsCore from "./DailyOperationsCore.jsx";

import "../dailyOperationsReorder.css";
import "../dailyOperationsOverrides.css";
import "../dailyOperationsQr.css";

function DailyOperationsQrPrintLayer() {
  const [target, setTarget] = useState(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    function syncPrintTag() {
      const printTag = document.querySelector(".dailyOpsPrintTag");
      const code = printTag?.querySelector("code")?.textContent?.trim() || "";

      setTarget(printTag || null);
      setValue(code);
    }

    syncPrintTag();

    const observer = new MutationObserver(syncPrintTag);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  if (!target || !value) return null;

  return createPortal(
    <QRCodeSVG
      className="dailyOpsQrCode"
      value={value}
      size={220}
      level="M"
      marginSize={4}
      boostLevel
      title={`QR code ${value}`}
    />,
    target
  );
}

export default function DailyOperations() {
  return (
    <div className="dailyOpsWorkspaceShell">
      <DailyOperationsCore />
      <DailyOperationsQrPrintLayer />
    </div>
  );
}
