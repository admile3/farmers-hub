import BusinessFields from "../components/BusinessFields.jsx";
import ModuleHero from "../components/ModuleHero.jsx";
import "./accountSettings.css";
import { usePreferences } from "../WorkspacePreferences.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Mail, Bug, Lightbulb,
  CreditCard,
  Download,
  ExternalLink,
  FileJson,
  Import,
  LayoutDashboard,
  Check,
  LogOut,
  Save,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  X
} from "lucide-react";
import { useAuth } from "../AuthContext.jsx";
import { updateAccountProfile } from "../services/accountService.js";
import {
  downloadBackupFile,
  exportHubData,
  importHubData,
  isToolkitBackup
} from "../services/hubBackupService.js";

const supportEmail = "marketvendortoolkit@gmail.com";
const supportOptions = [
  [Mail, "Contact Us", "My question about Market Vendor Toolkit is…"],
  [Bug, "Report a Bug", "Module or page:\nSteps to reproduce:\nWhat I expected:\nWhat happened instead:\nDevice and browser:"],
  [Lightbulb, "Suggest a Feature", "What I’d like to do:\nHow this would help my business:"]
];

const defaultSettings = {
  dashboardDensity: "comfortable"
};

function formatStatus(status) {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = value.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function getAccountInitial(user, displayName) {
  return (displayName || user?.email || "U").charAt(0).toUpperCase();
}

export default function AccountSettings({ Link }) {
  const { values } = usePreferences();
  const {
    user,
    accountProfile,
    accessStatus,
    daysRemaining,
    refreshAccountProfile,
    logout
  } = useAuth();

  const fileInputRef = useRef(null);

  const [saving, setSaving] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);
  const [backupWorking, setBackupWorking] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [settings, setSettings] = useState(defaultSettings);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("success");
  const [importFileName, setImportFileName] = useState("");
  const [importData, setImportData] = useState(null);

  const [business, setBusiness] = useState({});
  const changeBusiness = key => value => setBusiness(current => ({ ...current, [key]: value }));

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        displayName, settings, business
      }),
    [displayName, settings, business]
  );

  const hasUnsavedChanges = savedSnapshot && currentSnapshot !== savedSnapshot;

  const admin = accessStatus.status === "admin";
  const paid = accessStatus.status === "active";
  const trial = accessStatus.isTrial;
  const plan = admin ? formatStatus(accountProfile?.subscriptionPlan || accountProfile?.plan || "Administrator") : trial ? "Free trial" :
    paid ? formatStatus(accountProfile?.subscriptionPlan || accountProfile?.plan || "Paid") : "No active plan";
  const access = admin || trial || (paid && accessStatus.allowedModules === "all")
    ? "All tools" : paid ? (accessStatus.allowedModules?.length || 0) + " tools" : "Tool previews";

  useEffect(() => {
    const nextDisplayName = accountProfile?.displayName || user?.displayName || "";
    const nextSettings = {
      ...defaultSettings,
      ...(accountProfile?.settings || {}),
      dashboardDensity: values.density
    };

    const prior = accountProfile?.workspace?.setup || {};
    const nextBusiness = { business: prior.business || "", zip: prior.zip || "",
      units: prior.units || "", currency: prior.currency || "" };
    setBusiness(nextBusiness);
    setDisplayName(nextDisplayName);
    setSettings(nextSettings);
    setSavedSnapshot(
      JSON.stringify({
        displayName: nextDisplayName,
        settings: nextSettings, business: nextBusiness
      })
    );
  }, [accountProfile, user]);

  // The sidebar density toggle saves immediately, independently of a name edit.
  useEffect(() => {
    setSettings(current => ({ ...current, dashboardDensity: values.density }));
    setSavedSnapshot(previous => {
      if (!previous) return previous;
      const snapshot = JSON.parse(previous);
      snapshot.settings.dashboardDensity = values.density;
      return JSON.stringify(snapshot);
    });
  }, [values.density]);

  useEffect(() => {
    if (!statusMessage) return undefined;

    const timer = window.setTimeout(() => {
      setStatusMessage("");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    function handleBeforeUnload(event) {
      if (!hasUnsavedChanges) return;

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    function handleClick(event) {
      if (!hasUnsavedChanges) return;

      const link = event.target.closest("a");

      if (!link || !link.href) return;

      const isSameOrigin = link.origin === window.location.origin;

      if (!isSameOrigin) return;

      const confirmed = window.confirm(
        "You have unsaved account changes. Leave without saving?"
      );

      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    document.addEventListener("click", handleClick, true);

    return () => document.removeEventListener("click", handleClick, true);
  }, [hasUnsavedChanges]);

  function showStatus(message, type = "success") {
    setStatusMessage(message);
    setStatusType(type);
  }

  function updateSetting(field, value) {
    setSettings((current) => ({
      ...current,
      [field]: value
    }));
  }

  function getCount(collectionName) {
    return importData?.data?.[collectionName]?.length || 0;
  }

  async function saveSettings() {
    if (!user) return;

    setSaving(true);

    try {
      const setup = { ...business, business: business.business.trim(), zip: business.zip.trim() };
      await updateAccountProfile(user.uid, {
        displayName, settings, workspace: { setup }
      });
      await refreshAccountProfile({ background: true });
      setBusiness(setup);
      setSavedSnapshot(JSON.stringify({ displayName, settings, business: setup }));

      showStatus("Account settings saved.");
    } catch (error) {
      console.error(error);
      showStatus("Could not save account settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportHubData() {
    if (!user) {
      showStatus("Sign in before exporting your data.", "error");
      return;
    }

    setBackupWorking(true);

    try {
      const backup = await exportHubData(user.uid, user.email || "");
      downloadBackupFile(backup);
      showStatus("Market Vendor Toolkit backup exported.");
    } catch (error) {
      console.error(error);
      showStatus("Could not export Market Vendor Toolkit data.", "error");
    } finally {
      setBackupWorking(false);
    }
  }

  function handleImportFile(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setImportFileName("");
    setImportData(null);
    event.target.value = "";
    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);

        if (!isToolkitBackup(parsed)) {
          showStatus("That file does not look like a Market Vendor Toolkit backup.", "error");
          return;
        }

        setImportFileName(file.name);
        setImportData(parsed);
        showStatus("Backup file loaded. Review it, then click Import Backup.");
      } catch (error) {
        console.error(error);
        showStatus("Could not read that backup file.", "error");
      }
    };

    reader.readAsText(file);
  }

  async function handleImportHubData() {
    if (!user) {
      showStatus("Sign in before importing data.", "error");
      return;
    }

    if (!importData) {
      showStatus("Choose a Market Vendor Toolkit backup file first.", "error");
      return;
    }

    const confirmed = window.confirm(
      "Import this backup into the currently signed-in account? Matching saved item IDs will be updated, and new items will be added."
    );

    if (!confirmed) return;

    setBackupWorking(true);

    try {
      await importHubData(user.uid, importData);
      showStatus("Backup imported successfully.");
      setImportData(null);
      setImportFileName("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error(error);
      showStatus("Could not import Market Vendor Toolkit backup.", "error");
    } finally {
      setBackupWorking(false);
    }
  }

  async function openBillingPortal() {
    if (!user?.email) {
      showStatus("Please sign in before managing billing.", "error");
      return;
    }

    setBillingLoading(true);

    try {
      const response = await fetch("/api/create-billing-portal-session", {
        method: "POST",
        headers: { Authorization: "Bearer " + await user.getIdToken() }
      });

      const data = await response.json();

      if (!response.ok || !data.url) {
        console.error(data);
        showStatus(data.error || "Could not open billing portal.", "error");
        return;
      }

      window.location.href = data.url;
    } catch (error) {
      console.error(error);
      showStatus("Could not open billing portal.", "error");
    } finally {
      setBillingLoading(false);
    }
  }

  async function requestAccountDeletion() {
    const confirmed = window.confirm(
      "This will mark your account for deletion. You should export your data first. Continue?"
    );

    if (!confirmed || !user) return;

    try {
      await updateAccountProfile(user.uid, {
        deletionRequestedAt: new Date().toISOString(),
        deletionRequested: true
      });

      showStatus("Your account has been marked for deletion.");
      await logout();
    } catch (error) {
      console.error(error);
      showStatus("Could not request account deletion.", "error");
    }
  }

  return (
    <div className="modulePage accountCenter">
      {statusMessage ? (
        <div role="status" className={`floatingStatus ${statusType}`}>
          <span>ⓘ</span>
          <span>{statusMessage}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setStatusMessage("")}>
            <X size={16} />
          </button>
        </div>
      ) : null}

      <ModuleHero eyebrow="Account settings" icon={Settings2} title="Manage your account"
        description="Update your profile, review your plan and manage your data." />

      <div className="acGrid">
        <section className="workspacePanel acPanel">
          <h3><User /> Profile</h3>
          <div className="acIdentity">
            {user.photoURL ? <img src={user.photoURL} alt="" /> :
              <span>{getAccountInitial(user, displayName)}</span>}
            <div>
              <strong>{displayName.trim() || "Your account"}</strong>
              <span>{user.email || "No email available"}</span>
            </div>
          </div>
          <label className="acName">Display name
            <input value={displayName} disabled={saving} onChange={e => setDisplayName(e.target.value)}
              placeholder="Your name or business" />
          </label>
        </section>

        <section className="workspacePanel acPanel">
          <h3><CreditCard /> Plan &amp; billing</h3>
          <dl className="acFacts">
            <div><dt>Current plan</dt><dd>{plan}</dd></div>
            <div><dt>Access</dt><dd>{access}</dd></div>
            <div><dt>Member since</dt><dd>{formatDate(accountProfile?.createdAt || user.metadata?.creationTime)}</dd></div>
          </dl>
          <div className="acActions">
            {admin ? <span className="acBadge"><Shield size={16} /> Administrator access</span> :
              trial ? <span>{daysRemaining} {daysRemaining === 1 ? "day" : "days"} left in your trial</span> :
              !paid && <span>Your settings and backups are still available.</span>}
            {(paid || accountProfile?.stripeSubscriptionId) &&
              <button className="primaryButton" onClick={openBillingPortal} disabled={billingLoading}>
                <ExternalLink size={16} />{billingLoading ? "Opening…" : "Manage Billing"}
              </button>}
            {!admin && !paid && <a className="primaryButton" href="/subscribe"><Sparkles size={16} />View plans</a>}
          </div>
        </section>
      </div>

      <section className="workspacePanel acPanel">
        <div className="acRow">
          <h3><Settings2 /> Business preferences</h3>
          {accessStatus.hasAccess && <div className="acActions">
            <Link className="secondaryButton" to="/onboarding/edit">Edit products &amp; goals</Link>
            {admin && <Link className="secondaryButton" to="/onboarding/preview">Preview onboarding</Link>}
          </div>}
        </div>
        <fieldset className="setupFields acBusiness" disabled={saving} aria-label="Business preferences">
          <BusinessFields name={business.business ?? ""} setName={changeBusiness("business")}
            zip={business.zip ?? ""} setZip={changeBusiness("zip")}
            units={business.units ?? ""} setUnits={changeBusiness("units")}
            currency={business.currency ?? ""} setCurrency={changeBusiness("currency")} />
        </fieldset>
      </section>

      <section className="workspacePanel acPanel acDisplay">
        <h3><LayoutDashboard /> Workspace spacing</h3>
        <div className="acChoices" role="group" aria-label="Workspace spacing">
          {["comfortable", "compact"].map(mode => {
            const selected = settings.dashboardDensity === mode;
            const Icon = mode === "compact" ? LayoutDashboard : Settings2;
            return <button key={mode} type="button" disabled={saving} aria-pressed={selected}
              onClick={() => updateSetting("dashboardDensity", mode)}>
              <Icon size={19} />
              <span><strong>{formatStatus(mode)}</strong>
                <span>{mode === "compact" ? "Fit more on screen." : "More space between items."}</span>
              </span>
              {selected && <Check size={18} />}
            </button>;
          })}
        </div>
        <button className={`primaryButton acSave ${hasUnsavedChanges ? "acPending" : ""}`} onClick={saveSettings} disabled={saving || !hasUnsavedChanges}>
          <Save size={16} />{saving ? "Saving…" : hasUnsavedChanges ? "Save Changes" : "Save Settings"}
        </button>
      </section>

      <section className="workspacePanel acPanel">
        <div>
          <h3><Mail /> Support &amp; feedback</h3>
          <p>Choose a topic to open a draft in your email app, or email <strong>{supportEmail}</strong> directly.</p>
        </div>
        <div className="acSupport">
          {supportOptions.map(([Icon, topic, body]) => (
            <a key={topic} className="secondaryButton"
              href={`mailto:${supportEmail}?subject=${encodeURIComponent("[Market Vendor Toolkit] " + topic)}&body=${encodeURIComponent(body)}`}>
              <Icon size={17} /> {topic}
            </a>
          ))}
        </div>
      </section>

      <section className="workspacePanel acPanel">
        <div className="acRow">
          <div>
            <h3><Download /> Data backup</h3>
            <p>Export records to a JSON file or review a backup before importing it.</p>
          </div>
          <div className="acActions">
            <button className="primaryButton" onClick={handleExportHubData} disabled={backupWorking}>
              <Download size={16} /> Export backup
            </button>
            <input type="file" ref={fileInputRef} accept="application/json,.json" hidden
              aria-label="Backup file" onChange={handleImportFile} />
            <button className="secondaryButton" onClick={() => fileInputRef.current?.click()} disabled={backupWorking}>
              <Upload size={16} /> Choose backup
            </button>
          </div>
        </div>
        <details>
          <summary>What’s included?</summary>
          <p>Spice ingredients and recipes, market plans, pricing calculations, permit and grant records,
            baking plans, lists and herd records. Uploaded files and other tools’ data are excluded.</p>
        </details>
        {importData && <div className="acReview">
          <h3><FileJson />{importFileName}</h3>
          <p>Exported by {String(importData.exportedFrom || "unknown account")} on {formatDate(importData.exportedAt)}.</p>
          <dl className="acFacts">
            {Object.entries({ spiceIngredients: "Spice ingredients", spiceRecipes: "Spice recipes",
              marketPrepPlans: "Market plans", pricingCalculations: "Pricing calculations",
              permitGrantItems: "Permits and grants", bakingPlanner: "Baking plans", lists: "Lists" })
              .map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{getCount(key)}</dd></div>)}
            {importData.data.herd && <div><dt>Herd records</dt><dd>Included</dd></div>}
          </dl>
          <p>Importing adds new records and updates existing records with matching IDs.</p>
          <div className="acActions">
            <button className="secondaryButton" disabled={backupWorking} onClick={() => {
              setImportData(null); setImportFileName("");
            }}>Cancel</button>
            <button className="primaryButton" onClick={handleImportHubData} disabled={backupWorking}>
              <Import size={16} />{backupWorking ? "Working…" : "Import Backup"}
            </button>
          </div>
        </div>}
      </section>

      <section className="workspacePanel acPanel acRow">
        <div>
          <h3><Shield /> Account controls</h3>
          <p>{accountProfile?.deletionRequested ? "Your deletion request is pending." :
            "Export any records you need before requesting deletion."}</p>
        </div>
        <div className="acActions">
          <button className="secondaryButton" onClick={() => {
            if (!hasUnsavedChanges || window.confirm("Sign out without saving changes?")) logout();
          }}><LogOut size={16} /> Sign out</button>
          {!accountProfile?.deletionRequested &&
            <button className="secondaryButton acDelete" onClick={requestAccountDeletion}>
              <Trash2 size={16} /> Request account deletion
            </button>}
        </div>
      </section>
      <a className="secondaryButton acBack" href="/"><LayoutDashboard size={16} /> Back to dashboard</a>
    </div>
  );
}
