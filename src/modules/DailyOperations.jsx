import DailyOperationsCore from "./DailyOperationsCore.jsx";

import "../dailyOperationsReorder.css";
import "../dailyOperationsOverrides.css";
import "../dailyOperationsQr.css";

export default function DailyOperations() {
  return (
    <div className="dailyOpsWorkspaceShell">
      <DailyOperationsCore />
    </div>
  );
}
