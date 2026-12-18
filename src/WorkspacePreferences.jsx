import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import { updateAccountProfile } from "./services/accountService.js";
import { migratePreferences } from "./services/legacyImport.js";

const Preferences = createContext(null);
export const usePreferences = () => useContext(Preferences);

export default function WorkspacePreferences({ children }) {
  const { user, accountProfile, authLoading, accountLoading } = useAuth();
  if (authLoading || accountLoading) return <div className="appLoadingScreen">Loading account…</div>;
  return <AccountPreferences key={user?.uid || "guest"} uid={user?.uid} profile={accountProfile}>
    {children}
  </AccountPreferences>;
}

function AccountPreferences({ uid, profile, children }) {
  const [values, setValues] = useState(() => ({
    ...profile?.workspace,
    density: profile?.settings?.dashboardDensity || "comfortable"
  }));
  const [error, setError] = useState("");
  const [ready, setReady] = useState(!uid || !profile);
  const migration = useRef(null);
  useEffect(() => {
    if (ready) return;
    let active = true;
    migration.current ??= migratePreferences(uid);
    migration.current.then(patch => {
      if (active) setValues(previous => ({ ...previous, ...patch }));
    }).catch(() => {
      if (active) setError("Could not import previous display settings. Reload to retry.");
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [uid, ready]);

  function setPreference(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
    if (!uid || !profile) return;
    const patch = key === "density" ? { settings: { dashboardDensity: value } } : { workspace: { [key]: value } };
    updateAccountProfile(uid, patch).catch(() => {
      setError("A display preference could not be saved. Check your connection and retry.");
    });
  }

  if (!ready) return <div className="appLoadingScreen">Loading preferences…</div>;
  return <Preferences.Provider value={{ values, setPreference }}>
    {error && <div role="alert" className="cloudNotice">{error}</div>}
    {children}
  </Preferences.Provider>;
}
