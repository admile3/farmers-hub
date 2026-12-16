import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Keep normal module visits unchanged and never reset a draft on re-render.
export function useNewEntry(start, ready = true) {
  const location = useLocation();
  const handled = useRef(null);
  useEffect(() => {
    if (!ready || handled.current === location.key ||
        new URLSearchParams(location.search).get("action") !== "new") return;
    handled.current = location.key;
    start();
  }, [location.key, location.search, ready, start]);
}
