import VendorEssentials from "./modules/VendorEssentials.jsx";
import { ShoppingBag } from "lucide-react";
import { Activity } from "lucide-react";
import Business from "./components/Business";
import PlanManager, { UpgradeDemo } from "./components/PlanManager.jsx";
import { pricingPlans } from "./lib/trialSummary.mjs";
import { TrialActivity } from "./components/TrialActivity.jsx";
import { PasswordReset, CheckoutReturn, ExpiredAccess } from "./components/AccountJourney.jsx";
import { SupportCenter, NotificationBell, DashboardReminder } from "./components/AccountSupport.jsx";
import { tasks as setupTasks } from "./lib/vendorSetup.js";
import { choice, rememberCheckout } from "./metrics.mjs";
import BakerStory from "./components/BakerStory.jsx";
import LandingPage from "./components/LandingPage.jsx";
import ToolPreview from "./components/ToolPreview.jsx";
import { usePreferences } from "./WorkspacePreferences.jsx";
import LegacyImport from "./components/LegacyImport.jsx";
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  Beef,
  Calculator,
  CalendarDays,
  ChefHat,
  ShoppingCart,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  Flower2,
  Home,
  Leaf,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  PackageCheck,
  PawPrint,
  Printer,
  Settings,
  Sprout,
  Users,
  Wheat,
  X
} from "lucide-react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate
} from "react-router-dom";
import SpiceKitchen from "./modules/SpiceKitchen.jsx";
import PreservedFoods from "./modules/PreservedFoods.jsx";
import BakingPlanner from "./modules/BakingPlanner.jsx";
import MarketPrepPlanner from "./modules/MarketPrepPlanner.jsx";
import PricingCalculator from "./modules/PricingCalculator.jsx";
import PermitGrantTracker from "./modules/PermitGrantTracker.jsx";
import Lists from "./modules/Lists.jsx";
import Calendar from "./modules/Calendar.jsx";
import Customers from "./modules/Customers.jsx";
import SupplyManager from "./modules/SupplyManager.jsx";
import DailyOperations from "./modules/DailyOperations.jsx";
import Orders from "./modules/Orders.jsx";
import Sales from "./modules/Sales.jsx";
import Inventory from "./modules/Inventory.jsx";
import ButcherBoard from "./modules/ButcherBoard.jsx";
import HerdTracker from "./modules/HerdTracker.jsx";
import PlantingScheduler from "./modules/PlantingScheduler.jsx";
import ThermalPrinter from "./modules/ThermalPrinter.jsx";
import AccountSettings from "./modules/AccountSettings.jsx";
import Onboarding from "./modules/Onboarding.jsx";
import Dashboard from "./modules/Dashboard.jsx";
import FlowerStudio from "./modules/FlowerStudio.jsx";
import FarmApothecary from "./modules/FarmApothecary.jsx";
import { useAuth } from "./AuthContext.jsx";
import { useUnsavedChanges } from "./UnsavedChangesContext.jsx";
import DesignSystemPreview from "./modules/DesignSystemPreview.jsx";

import catalog from "./catalog.mjs";
const icons = { Wheat, Beef, CalendarDays, Users, ClipboardCheck, Leaf, Flower2, PawPrint, Archive, ListChecks, ClipboardList, PackageCheck, FileText, Sprout, FlaskConical, Calculator, DollarSign, ChefHat, ShoppingCart, Printer };
const modules = catalog.map(tool => ({ ...tool, icon: icons[tool.icon] }));

function toDate(value) {
  if (!value) return null;
  if (value.toDate) return value.toDate();

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function daysUntil(date) {
  if (!date) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(date) {
  if (!date) return "";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });
}

function formatDueLabel(days) {
  if (days === null) return "No date";
  if (days < 0) return "Past due";
  if (days === 0) return "Due today";
  if (days === 1) return "Due in 1 day";
  return `Due in ${days} days`;
}

function formatActivityTime(date) {
  if (!date) return "";

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;

  return formatShortDate(date);
}

function friendlyAuthError(error) {
  const code = error?.code || "";

  if (code.includes("email-already-in-use")) {
    return "That email already has an account. Try signing in instead.";
  }

  if (code.includes("invalid-email")) {
    return "Please enter a valid email address.";
  }

  if (code.includes("weak-password")) {
    return "Please use a stronger password, at least 6 characters.";
  }

  if (code.includes("wrong-password") || code.includes("invalid-credential")) {
    return "The email or password was not correct.";
  }

  if (code.includes("user-not-found")) {
    return "No account was found with that email. Try creating an account.";
  }

  return "Something went wrong. Please try again.";
}

async function startStripeCheckout({
  plan,
  user,
  selectedModules,
  setCheckoutLoading
}) {
  try {
    setCheckoutLoading(plan);

    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + await user.getIdToken()
      },
      body: JSON.stringify({
        plan,
        measure: location.origin === "https://marketvendortoolkit.com" && choice() === "yes",
        selectedModules: selectedModules || []
      })
    });

    const data = await response.json();

    if (!response.ok || !data.url) {
      console.error("Stripe checkout response:", data);
      alert(data.error || "Could not start checkout. Please try again.");
      return;
    }

    rememberCheckout(data.confirmation);
    window.location.href = data.url;
  } catch (error) {
    console.error("Stripe checkout error:", error);
    alert("Could not start checkout session. Please try again.");
  } finally {
    setCheckoutLoading("");
  }
}

function GuardedLink({ to, children, onClick, ...props }) {
  const navigate = useNavigate();
  const { isDirty, requestNavigation } = useUnsavedChanges();

  function handleClick(event) {
    if (onClick) onClick(event);
    if (event.defaultPrevented) return;

    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();

    if (isDirty) {
      requestNavigation(to);
      return;
    }

    navigate(to);
  }

  return (
    <a href={to} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

function UnsavedChangesPrompt() {
  const navigate = useNavigate();
  const {
    isDirty,
    source,
    pendingNavigation,
    cancelNavigation,
    leaveWithoutSaving,
    saveAndContinue
  } = useUnsavedChanges();

  if (!isDirty || !pendingNavigation) return null;

  async function handleSaveAndContinue() {
    const nextPath = await saveAndContinue();
    if (nextPath) navigate(nextPath);
  }

  function handleLeaveWithoutSaving() {
    const nextPath = leaveWithoutSaving();
    if (nextPath) navigate(nextPath);
  }

  return (
    <div className="unsavedPromptOverlay" role="dialog" aria-modal="true">
      <div className="unsavedPrompt">
        <p className="eyebrow">Unsaved changes</p>
        <h2>Leave without saving?</h2>
        <p>
          You have unsaved changes in {source || "this module"}. Save before
          leaving, discard your changes, or stay on this page.
        </p>

        <div className="unsavedPromptActions">
          <button className="secondaryButton" type="button" onClick={cancelNavigation}>
            Stay Here
          </button>
          <button
            className="secondaryButton dangerButton"
            type="button"
            onClick={handleLeaveWithoutSaving}
          >
            Leave Without Saving
          </button>
          <button className="primaryButton" type="button" onClick={handleSaveAndContinue}>
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => { history.scrollRestoration = previous; };
  }, []);

  useEffect(() => {
    if (!document.querySelector("main.lp")) window.scrollTo({top:0,behavior:"instant"});
  }, [location.pathname]);

  return null;
}

function getCurrentModuleTitle(pathname) {
  if (pathname === "/") return "Dashboard";
  if (pathname === "/vendor-essentials") return "Vendor Essentials";
  if (pathname === "/admin/business") return "Business overview";
  if (pathname === "/subscribe") return "Plans";
  if (pathname === "/account-settings") return "Account";
  if (pathname.startsWith("/onboarding")) return "Setup";

  return modules.find((module) => module.path === pathname)?.title || "Market Vendor Toolkit";
}

function TrialSignupBox({ initialMode = "create", accountEntry = false }) {
  const { loginWithGoogle, createAccountWithEmail, loginWithEmail } = useAuth();

  const [authMode, setAuthMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState("");
  const [authError, setAuthError] = useState("");
  const [googleError, setGoogleError] = useState("");

  useEffect(() => {
    setGoogleError("");
  }, [authMode]);

  async function handleGoogle() {
    try {
      setAuthError("");
      setGoogleError("");
      setAuthActionLoading("google");
      await loginWithGoogle();
    } catch (error) {
      setGoogleError(error?.code || "unknown");
    } finally {
      setAuthActionLoading("");
    }
  }

  async function handleEmailAuth(event) {
    event.preventDefault();

    try {
      setAuthError("");
      setGoogleError("");
      setAuthActionLoading("email");

      if (authMode === "create") {
        await createAccountWithEmail(email, password);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (error) {
      console.error("Email auth error:", error);
      setAuthError(friendlyAuthError(error));
    } finally {
      setAuthActionLoading("");
    }
  }

  if (authMode === "reset") {
    return <PasswordReset email={email} setEmail={setEmail} back={() => setAuthMode("signin")} />;
  }

  const modeSwitch = (
      <button
        className="textButton authSwitchButton"
        type="button"
        onClick={() => {
          setAuthError("");
          setAuthMode(authMode === "create" ? "signin" : "create");
        }}
      >
        {authMode === "create"
          ? "Have an account? Sign in"
          : accountEntry ? "New here? Start a free 15-day trial" : "Create an account"}
      </button>
  );

  return (
    <div className="workspacePanel compactPanel trialSignupBox">
      {accountEntry ? <div className="accountEntryIntro">
        <div className="eyebrow"><Sprout size={18}/> Market Vendor Toolkit</div>
        <h1>{authMode === "create" ? "Start your 15-day trial" : "Welcome back"}</h1>
        <p>{authMode === "create" ? "Try every tool free for 15 days. No credit card required." : "Sign in to manage your account and view support replies."}</p>
      </div> : <h3>{authMode === "create" ? "Create your account" : "Sign in"}</h3>}
      {!accountEntry && modeSwitch}
      <button
        className="primaryButton fullButton"
        type="button"
        onClick={handleGoogle}
        disabled={authActionLoading === "google"}
      >
        <LogIn size={16} />
        {authActionLoading === "google" ? "Opening Google..." : "Continue with Google"}
      </button>

      {googleError && (
        <p role="alert" className="googleSignInError">
          {googleError === "auth/unauthorized-domain" ? (
            <>
              Google sign-in isn’t enabled at this address.{" "}
              <a href="https://marketvendortoolkit.com/">Open the live Market Vendor Toolkit</a>
              {" "}and choose Continue with Google there.
            </>
          ) : googleError === "auth/popup-blocked" ? (
            "Allow pop-ups for this site, then try Google sign-in again."
          ) : googleError === "auth/popup-closed-by-user" ? (
            "The Google window closed before sign-in finished. Choose Continue with Google to reopen it."
          ) : googleError === "auth/network-request-failed" ? (
            "Couldn’t connect to Google. Check your connection and try again."
          ) : (
            "Google sign-in couldn’t finish. Try again or use email below."
          )}
        </p>
      )}

      <form className="trialEmailForm" onSubmit={handleEmailAuth}>
        <label>
          Email
          <input
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <label>
          Password
          <div className="passwordInputWrap">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete={authMode === "create" ? "new-password" : "current-password"}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
            />

            <button
              className="passwordVisibilityButton"
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              <span>{showPassword ? "Hide" : "Show"}</span>
            </button>
          </div>
        </label>

        {authMode === "signin" && <button type="button" className="textButton journeyForgot"
          disabled={!!authActionLoading} onClick={() => {
            setAuthError(""); setPassword(""); setShowPassword(false); setAuthMode("reset");
          }}>Forgot password?</button>}

        {authError ? <p className="authErrorText">{authError}</p> : null}

        <button
          className="secondaryButton fullButton"
          type="submit"
          disabled={authActionLoading === "email"}
        >
          {authActionLoading === "email"
            ? "Working..."
            : authMode === "create"
              ? "Create account and start trial"
              : "Sign in with email"}
        </button>
      </form>
      {accountEntry && modeSwitch}


    </div>
  );
}

function ModuleSelector({ selectedModules, setSelectedModules, limit }) {
  const selectedCount = selectedModules.length;
  const remainingCount = Math.max(limit - selectedCount, 0);
  const isComplete = selectedCount === limit;

  function toggleModule(moduleKey) {
    const alreadySelected = selectedModules.includes(moduleKey);

    if (alreadySelected) {
      setSelectedModules(selectedModules.filter((key) => key !== moduleKey));
      return;
    }

    if (selectedModules.length >= limit) return;

    setSelectedModules([...selectedModules, moduleKey]);
  }

  return (
    <div className="modulePickerBlock">
      <div className={`modulePickerProgress ${isComplete ? "complete" : ""}`}>
        <span>{selectedCount} of {limit} selected</span>
        <strong>
          {isComplete
            ? "Ready to choose plan"
            : `${remainingCount} more ${remainingCount === 1 ? "module" : "modules"} needed`}
        </strong>
      </div>

      <div className="planModulePicker">
        {modules.map((module) => {
          const Icon = module.icon;
          const isSelected = selectedModules.includes(module.key);
          const isDisabled = !isSelected && selectedModules.length >= limit;

          return (
            <button
              key={module.key}
              type="button"
              className={`planModuleButton ${module.accent} ${
                isSelected ? "selected" : ""
              } ${isDisabled ? "disabled" : ""}`}
              onClick={() => toggleModule(module.key)}
              disabled={isDisabled}
              aria-pressed={isSelected}
              title={
                isSelected
                  ? `${module.title} selected`
                  : isDisabled
                    ? `Deselect another module before choosing ${module.title}`
                    : `Select ${module.title}`
              }
            >
              <Icon size={16} />
              <span>{module.title}</span>
              {isSelected ? <strong className="moduleSelectedCheck">Selected</strong> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PricingCards({
  mode = "trial",
  summary,
  preview = false,
  checkoutLoading,
  setCheckoutLoading
}) {
  const { user, loginWithGoogle } = useAuth();
  const [basicModules, setBasicModules] = useState(() => summary?.plan === "basic" ? summary.keys : []);
  const [growthModules, setGrowthModules] = useState(() => summary?.plan === "growth" ? summary.keys : []);

  async function handlePlanClick(plan) {
    if (preview) return;
    if (mode === "trial") {
      await loginWithGoogle();
      return;
    }

    if (!user) {
      await loginWithGoogle();
      return;
    }

    let selectedModules = [];

    if (plan === "basic") {
      selectedModules = basicModules;

      if (selectedModules.length !== 2) {
        alert("Please choose 2 modules for the Basic plan.");
        return;
      }
    }

    if (plan === "growth") {
      selectedModules = growthModules;

      if (selectedModules.length !== 4) {
        alert("Please choose 4 modules for the Growth plan.");
        return;
      }
    }

    if (plan === "pro") {
      selectedModules = modules.map((module) => module.key);
    }

    await startStripeCheckout({
      plan,
      user,
      selectedModules,
      setCheckoutLoading
    });
  }

  return (
    <section className="pricingPlanGrid subscriptionPricingGrid">
      {[...pricingPlans].sort((a,b) => Number(b.plan === summary?.plan) - Number(a.plan === summary?.plan)).map((plan) => {
        const recommended = summary?.plan === plan.plan;
        const isBasic = plan.plan === "basic";
        const isGrowth = plan.plan === "growth";
        const isPro = plan.plan === "pro";
        const selection = isBasic ? basicModules : growthModules;
        const excluded = summary && !isPro ? summary.tools.filter(t=>!selection.includes(t.key)) : [];

        return (
          <div
            className={`workspacePanel compactPanel subscriptionPlanCard subscriptionPlanCard-${plan.plan}${recommended ? " trialMatch" : ""}`}
            key={plan.plan}
          >
            <div className="subscriptionPlanIntro">
              {recommended && <span className="trialBadge">Recommended</span>}
              <p className="eyebrow">{plan.eyebrow}</p>
              <h3>{plan.price}</h3>
              <p className="importExportText">{recommended && !isPro ?
                "We preselected the tools where you saved work. You can change them before checkout." : plan.description}</p>
            </div>

            {mode === "checkout" && isBasic ? (
              <>
                <p className="modulePickerHint">Choose your modules:</p>
                <ModuleSelector
                  selectedModules={basicModules}
                  setSelectedModules={setBasicModules}
                  limit={2}
                />
              </>
            ) : null}

            {mode === "checkout" && isGrowth ? (
              <>
                <p className="modulePickerHint">Choose your modules:</p>
                <ModuleSelector
                  selectedModules={growthModules}
                  setSelectedModules={setGrowthModules}
                  limit={4}
                />
              </>
            ) : null}

            {mode === "checkout" && isPro ? (
              <>
                <p className="modulePickerHint">Included modules:</p>

                <div className="modulePickerBlock proModulePickerBlock">
                  <div className="modulePickerProgress complete">
                    <span>{modules.length} of {modules.length} included</span>
                    <strong>All modules included</strong>
                  </div>

                  <div className="planModulePicker proIncludedModules">
                    {modules.map((module) => {
                      const Icon = module.icon;

                      return (
                        <div
                          key={module.key}
                          className={`planModuleButton ${module.accent} selected proIncludedModule`}
                        >
                          <Icon size={16} />
                          <span>{module.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            {mode === "checkout" && summary && !isPro && <div className="trialCoverage" role="status">
              {excluded.length ? <>
                <strong>You have saved work in {excluded.length} {excluded.length === 1 ? "tool" : "tools"} you haven’t selected.</strong>
                <div>Your data will stay saved. You’ll need access to {excluded.length === 1 ? "that tool" : "those tools"} to use it.</div>
                <details>
                  <summary>See {excluded.length === 1 ? "which tool" : "which tools"}</summary>
                  <ul>{excluded.map(t=><li key={t.key}>{t.title}</li>)}</ul>
                </details>
              </> : "Your selection includes every tool where you’ve saved work."}
            </div>}
            {mode === "checkout" ? (
              <button
                className="primaryButton compactPrimary subscriptionChooseButton"
                type="button"
                onClick={() => handlePlanClick(plan.plan)}
                disabled={preview || Boolean(checkoutLoading)}
              >
                {preview ? "Preview only" : checkoutLoading === plan.plan ? "Opening Checkout..." : "Continue to Stripe"}
              </button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function WelcomePricingModal({ onClose }) {
  const [checkoutLoading, setCheckoutLoading] = useState("");

  return (
    <div className="pricingModalOverlay">
      <div className="pricingModal pricingModalCompact" role="dialog" aria-modal="true" aria-label="Welcome to Market Vendor Toolkit">
        <button className="modalCloseButton" aria-label="Close welcome" type="button" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="pricingModalScroll">
          <div className="pricingModalHeader compactSignupHeader">
            <p className="eyebrow">Welcome to Market Vendor Toolkit</p>
            <h2>Try every tool free for 15 days.</h2>
            <p>No subscription required. Choose a plan after your trial.</p>
          </div>
          <TrialSignupBox />
          <details className="toolkitPlans">
            <summary>Explore features and monthly plans</summary>
          <div className="pricingFeatureGrid compactFeatureGrid">
            <div>
              <strong>Plan your market day</strong>
              <span>Prep lists, packing quantities, harvest needs, and reusable checklists.</span>
            </div>

            <div>
              <strong>Price with confidence</strong>
              <span>Manage products, costs, margins, retail prices, wholesale prices, and profitability.</span>
            </div>

            <div>
              <strong>Manage recipes and products</strong>
              <span>Build seasoning recipes, scale batches, and organize production notes.</span>
            </div>

            <div>
              <strong>Track business details</strong>
              <span>Keep permits, grants, deadlines, documents, lists, and backups organized.</span>
            </div>
          </div>

          <PricingCards
            mode="trial"
            checkoutLoading={checkoutLoading}
            setCheckoutLoading={setCheckoutLoading}
          />

          </details>
        </div>
      </div>
    </div>
  );
}

function AccountStatusCard({ compact = false }) {
  const {
    user,
    accountProfile,
    loginWithGoogle,
    logout,
    authLoading,
    accountLoading,
    accessStatus,
    isAdmin,
    isTrial,
    isExpired,
    daysRemaining
  } = useAuth();

  if (authLoading || accountLoading) {
    if (compact) {
      return (
        <div className="mobileAccountPill loading">
          Checking...
        </div>
      );
    }

    return (
      <div className="authCard">
        <p>Checking sign-in...</p>
      </div>
    );
  }

  if (!user) {
    if (compact) {
      return (
        <button className="mobileAccountPill" type="button" onClick={loginWithGoogle}>
          <LogIn size={15} />
          Account
        </button>
      );
    }

    return (
      <div className="authCard">
        <p className="eyebrow">Account</p>
        <h3>Start your free trial</h3>
        <p>Sign in once to start your 15-day trial and save your Market Vendor Toolkit data.</p>

        <button className="primaryButton fullButton" onClick={loginWithGoogle}>
          <LogIn size={16} />
          Start with Google
        </button>

        <GuardedLink to="/subscribe" className="secondaryButton fullButton">
          View Plans
        </GuardedLink>
      </div>
    );
  }

  const displayName =
    accountProfile?.displayName?.trim() ||
    user.displayName ||
    "Signed in";

  const statusLabel = accessStatus.status === "tester" ? "Tester" : isAdmin
    ? "Admin"
    : isTrial
      ? `${daysRemaining}d trial`
      : accessStatus.status === "active"
        ? "Active"
        : isExpired
          ? "Settings"
          : "Account";

  if (compact) {
    return (
      <GuardedLink
        to="/account-settings"
        className={`mobileAccountPill ${accessStatus.status}`}
        title={user.email || displayName}
      >
        {user.photoURL ? (
          <img src={user.photoURL} alt={displayName} />
        ) : (
          <span className="mobileAccountInitial">
            {(displayName || user.email || "U").charAt(0)}
          </span>
        )}
        <span>{statusLabel}</span>
      </GuardedLink>
    );
  }

  return (
    <div className="authCard desktopAccountCard sidebarAccountCard">
      <div className="sidebarIdentity">
        {user.photoURL ? <img src={user.photoURL} alt="" /> :
          <span aria-hidden="true">{(displayName || user.email || "U").charAt(0).toUpperCase()}</span>}
        <div>
          <strong>{displayName}</strong>
          <span className={`accountStatusPill ${accessStatus.status}`}>
            {accessStatus.status === "tester" ? "Tester access" : isAdmin ? "Admin access" : isTrial ? daysRemaining + "d trial left" :
              accessStatus.status === "active" ? "Subscribed" : isExpired ? "Plan required" : "Signed in"}
          </span>
        </div>
      </div>
      <NotificationBell wide />
      {user.email && <p className="sidebarEmail">
        {user.email.slice(0, user.email.lastIndexOf("@"))}<wbr />{user.email.slice(user.email.lastIndexOf("@"))}
      </p>}

      {accountProfile?.onboardingComplete ? null : (
        <GuardedLink to="/onboarding" className="primaryButton fullButton">
          Finish Setup
        </GuardedLink>
      )}

      {isExpired ? (
        <GuardedLink to="/subscribe" className="primaryButton fullButton">
          Upgrade Account
        </GuardedLink>
      ) : null}

      <div className="sidebarAccountActions">
        <GuardedLink to="/account-settings" className="secondaryButton sidebarAccountButton">
          <Settings size={15} />
          Settings
        </GuardedLink>

        <button className="secondaryButton sidebarAccountButton" type="button" onClick={logout}>
          <LogOut size={15} />
          Sign out
        </button>
      </div>
    </div>
  );
}

const navigationGroups = [
  ["Market day", ["/sales", "/orders", "/market-prep", "/daily-operations", "/customers"]],
  ["Products & stock", ["/pricing", "/inventory", "/supply-manager", "/thermal-printer"]],
  ["Planning", ["/calendar", "/lists", "/permit-grants", "/planting-scheduler"]],
  ["Production", ["/baking-planner", "/spice-kitchen", "/preserved-foods", "/farm-apothecary", "/flower-studio", "/butcherboard", "/herd-tracker"]]
];

function ModuleGroups({ pathname, uid }) {
  const { canAccessModule } = useAuth();
  const { values, setPreference } = usePreferences();
  const collapsed = values.collapsed || [];
  function toggle(label) {
    const next = collapsed.includes(label)
      ? collapsed.filter(item => item !== label) : [...collapsed, label];
    setPreference("collapsed", next);
  }
  return navigationGroups.map(([label, paths]) => {
    const expanded = !collapsed.includes(label);
    return (
      <div className="moduleGroup" key={label}>
        <button type="button" aria-expanded={expanded} onClick={() => toggle(label)}>
          {label}<span aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
        {expanded && paths.map(path => {
          const item = modules.find(entry => entry.path === path);
          const Icon = item.icon;
          return (
            <GuardedLink key={path} to={path} aria-current={pathname === path ? "page" : undefined}
              className={`navLink modernNavLink moduleNav ${item.accent} ${pathname === path ? "active" : ""}`}>
              <Icon size={18} /><span>{item.title}</span>
              {!canAccessModule(item.key) && <Eye className="previewEye" aria-label="Preview" size={14} />}
            </GuardedLink>
          );
        })}
      </div>
    );
  });
}

function AppShell({ children, preview = false, reminderDays }) {
  const { user, accountProfile, authLoading, accountLoading } = useAuth();

  const location = useLocation();
  const [mobileModulesOpen, setMobileModulesOpen] = useState(false);
  const { values, setPreference } = usePreferences();
  const sidebarHidden = values.sidebarHidden === true;
  const setSidebarHidden = hidden => setPreference("sidebarHidden", hidden);
  const compact = values.density === "compact";
  const densityClass = compact ? "compactDensity" : "comfortableDensity";

  function toggleDensity() {
    const next = compact ? "comfortable" : "compact";
    setPreference("density", next);
  }

  const currentTitle = getCurrentModuleTitle(location.pathname);
  useEffect(() => {
    if (!user?.uid || !modules.some(item => item.path === location.pathname)) return;
    const paths = values.recent || [];
    if (paths[0] !== location.pathname) {
      setPreference("recent", [...new Set([location.pathname, ...paths])].slice(0, 4));
    }
  }, [user?.uid, location.pathname]);

  useEffect(() => {
    setMobileModulesOpen(false);
  }, [location.pathname]);

  if (authLoading || accountLoading) {
    return (
      <div className="appLoadingScreen">
        <div className="appLoadingCard">
          <h2>Loading Market Vendor Toolkit...</h2>
          <p>Checking your account and workspace settings.</p>
        </div>
      </div>
    );
  }

  return (
    <SupportCenter Link={GuardedLink} previewDays={reminderDays} key={user?.uid} user={preview ? null : user}>
    <div className={`app ${densityClass} ${sidebarHidden ? "sidebarHidden" : ""}`}>
      <aside className="sidebar modernSidebar appSidebar">
        <div className="mobileTopBar">
          <GuardedLink to="/" className="brand mobileBrand">
            <div className="brandIcon">
              <Sprout size={23} />
            </div>

            <div>
              <h1>Market Vendor Toolkit</h1>
              <p>{currentTitle}</p>
            </div>
          </GuardedLink>

          <div className="mobileTopActions">
            <button
              className="mobileModulesToggle"
              type="button"
              onClick={() => setMobileModulesOpen((current) => !current)}
              aria-expanded={mobileModulesOpen}
              aria-controls="market-vendor-toolkit-mobile-nav"
            >
              <Menu size={16} />
              Modules
            </button>

            <NotificationBell />
            <AccountStatusCard compact />
          </div>
        </div>

        <div className="desktopBrandShell appSidebarHeader">
          <GuardedLink to="/" className="brand desktopBrand appSidebarBrand">
            <div className="brandIcon appSidebarBrandIcon">
              <Sprout size={24} />
            </div>

            <div className="desktopBrandText appSidebarBrandText">
              <h1>Market Vendor Toolkit</h1>
            </div>
          </GuardedLink>

          <div className="sidebarViewControls">
            <button type="button" className="appSidebarHideButton"
              aria-pressed={compact} onClick={toggleDensity}
              title="Toggle compact spacing for your account">
              {compact && <span aria-hidden="true">✓</span>} Compact
            </button>
            <button
              className="sidebarHideButton appSidebarHideButton"
              type="button"
              onClick={() => setSidebarHidden(true)}
              aria-label="Hide left toolbar"
              title="Hide toolbar"
            >
              <EyeOff size={15} />
              <span>Hide</span>
            </button>
          </div>
        </div>

        <div className="appSidebarScroll">
          <nav
            id="market-vendor-toolkit-mobile-nav"
            className={`nav modernNav ${mobileModulesOpen ? "mobileOpen" : ""}`}
          >
            {mobileModulesOpen && (
              <button type="button" className="secondaryButton mobileDensityButton"
                onClick={toggleDensity} aria-pressed={compact}>
                {compact && <span aria-hidden="true">✓</span>} Compact
              </button>
            )}
            <GuardedLink
              to="/"
              className={`navLink modernNavLink dashboardNav ${
                location.pathname === "/" ? "active" : ""
              }`}
            >
              <Home size={18} />
              <span>Dashboard</span>
            </GuardedLink>

            {accountProfile?.subscriptionStatus === "admin" && !preview && <GuardedLink to="/admin/business" className={`navLink modernNavLink dashboardNav ${location.pathname==="/admin/business"?"active":""}`}><Activity size={18}/><span>Business overview</span></GuardedLink>}
            {user && <GuardedLink to="/vendor-essentials" className={`navLink modernNavLink dashboardNav ${location.pathname==="/vendor-essentials"?"active":""}`}><ShoppingBag size={18}/><span>Vendor Essentials</span></GuardedLink>}
            <ModuleGroups key={user?.uid || "guest"} pathname={location.pathname} uid={user?.uid} />
          </nav>

          <div className="appSidebarAccount">
            <AccountStatusCard />
          </div>
        </div>
      </aside>

      {sidebarHidden ? (
        <button
          className="sidebarRevealButton"
          type="button"
          onClick={() => setSidebarHidden(false)}
          aria-label="Show left toolbar"
          title="Show toolbar"
        >
          <Eye size={16} />
          <span>Menu</span>
        </button>
      ) : null}

      {sidebarHidden && <div className="hiddenMenuBell"><NotificationBell /></div>}
      <main className="main modernMain">
        {!preview && location.pathname === "/" && !new URLSearchParams(location.search).has("subscription") && <DashboardReminder Link={GuardedLink}/>}
        {!preview && user && accountProfile && ["/", "/account-settings", "/herd-tracker", "/butcherboard", "/baking-planner"].includes(location.pathname) &&
          <LegacyImport GuardedLink={GuardedLink} user={user} path={location.pathname} />}
        {children}
      </main>
    </div>
    </SupportCenter>
  );
}

function AccessGate({ children, modulePath, accountOnly = false }) {
  const {
    user,
    authLoading,
    accountLoading,
    accountProfile,
    hasAccess,
    canAccessModule,
    isExpired
  } = useAuth();

  const location = useLocation();
  const [enteredFromSignIn, setEnteredFromSignIn] = useState(false);
  useEffect(() => {
    if (!authLoading && !user && accountOnly) setEnteredFromSignIn(true);
  }, [authLoading, user, accountOnly]);

  if (authLoading || accountLoading) {
    return (
      <AppShell>
        <div className="emptyState">
          <h2>Checking account access...</h2>
          <p>Please wait while Market Vendor Toolkit verifies your trial or subscription.</p>
        </div>
      </AppShell>
    );
  }

  if (accountOnly && enteredFromSignIn && hasAccess && accountProfile?.subscriptionStatus === "trial" && !accountProfile.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }
  if (user && isExpired && !accountOnly) return <AppShell><ExpiredAccess /></AppShell>;
  const tool = modules.find(entry => entry.path === modulePath);
  if (tool && !canAccessModule(tool.key)) {
    return (
      <AppShell preview>
        <ToolPreview key={tool.key} tool={tool} paid={accountProfile?.subscriptionStatus === "active"}
          signedIn={!!user} Link={GuardedLink} />
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <div className="accountEntry">
          <TrialSignupBox initialMode="signin" accountEntry />
        </div>
      </AppShell>
    );
  }

  if (accountOnly) return <AppShell>{children}</AppShell>;

  const canSkipOnboardingRedirect =
    location.pathname === "/onboarding" ||
    location.pathname === "/account-settings" ||
    location.pathname === "/subscribe";

  if (!accountProfile?.onboardingComplete && !canSkipOnboardingRedirect) {
    return <Navigate to="/onboarding" replace />;
  }

  const task = new URLSearchParams(location.search).get("setup") === "1" && setupTasks[tool?.key];
  return <AppShell>
    {task && <aside className="workspacePanel setupHint">
      <strong>{task[0]}</strong>
      <p>{task[2]} Save your work, then return to the dashboard to see your progress.</p>
      <GuardedLink className="secondaryButton" to="/">Back to dashboard</GuardedLink>
    </aside>}
    {children}
  </AppShell>;
}

function OnboardingRoute({ preview = false, edit = false }) {
  const {
    accessStatus,
    user,
    authLoading,
    accountLoading,
    accountProfile,
    loginWithGoogle,
    hasAccess,
    isExpired
  } = useAuth();

  if (authLoading || accountLoading) {
    return (
      <AppShell>
        <div className="emptyState">
          <h2>Loading setup...</h2>
          <p>Please wait while Market Vendor Toolkit checks your account.</p>
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <div className="emptyState">
          <h2>Create an account to set up Market Vendor Toolkit</h2>
          <p>Start your 15-day trial and choose the tools for your business.</p>

          <button className="primaryButton" onClick={loginWithGoogle}>
            <LogIn size={16} />
            Start with Google
          </button>

          <GuardedLink to="/subscribe" className="secondaryButton">
            View all sign-in options
          </GuardedLink>
        </div>
      </AppShell>
    );
  }

  if (!hasAccess || isExpired) return <AppShell><ExpiredAccess /></AppShell>;

  if ((preview && accessStatus.status !== "admin") || (!edit && !preview && accountProfile?.onboardingComplete)) {
    return <Navigate to="/" replace />;
  }

  return (
    <AppShell>
      <Onboarding modules={modules} preview={preview} />
    </AppShell>
  );
}

function Subscribe({ preview = false, previewDays }) {
  const { user, accessStatus, accountProfile } = useAuth();
  const remaining = preview ? previewDays : accessStatus.isTrial ? accessStatus.daysRemaining : 0;
  const [checkoutLoading, setCheckoutLoading] = useState("");

  if (user && accessStatus.isTrial && !accountProfile?.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!preview && user && accessStatus.status === "active") {
    return <PlanManager key={user.uid + accessStatus.plan}/>;
  }

  if (!preview && user && ["admin","tester"].includes(accessStatus.status)) {
    return <div className="emptyState">
      <h2>Your account already has access</h2>
      <GuardedLink className="primaryButton" to="/account-settings">Manage account</GuardedLink>
    </div>;
  }

  if (!user) {
    return (
      <div className="subscribePage">
        <section className="moduleHero compactHero noActionHero">
          <div>
            <p className="eyebrow">15-day free trial</p>
            <h2>Try every Market Vendor Toolkit module before choosing a plan.</h2>
            <p>
              Create an account to start your free trial. You will not need to pick
              a paid plan until the trial ends or you decide to upgrade early.
            </p>
          </div>
        </section>

        <PricingCards
          mode="trial"
          checkoutLoading={checkoutLoading}
          setCheckoutLoading={setCheckoutLoading}
        />

        <TrialSignupBox />
      </div>
    );
  }

  return (
    <div className="subscribePage">
      <section className="moduleHero compactHero noActionHero">
        <div>
          <p className="eyebrow">Choose your plan</p>
          <h2>{remaining ? "Compare plans for your business" : "Choose a plan to resume your work"}</h2>
          <p>
            {remaining ? `You have ${remaining} ${remaining === 1 ? "day" : "days"} left to use all 20 tools free. If you subscribe today, billing starts today.` :
              "Choose any 2 modules with Basic or any 4 with Growth. Pro includes every module."}
          </p>
        </div>
      </section>

      <TrialActivity key={user.uid} preview={preview}>
        {summary => <>
          {summary && <section className="trialSuggestion trialComparison">
            <div className="eyebrow">Recommended plan</div>
            <h3>{summary.keys.length === 1
              ? `You have saved work in ${summary.tools[0].title}. Basic covers it and one more tool.`
              : `You have saved work in ${summary.keys.length} tools. ${pricingPlans.find(p=>p.plan===summary.plan).eyebrow} covers ${summary.keys.length === 2 ? "both" : "them all"}.`}</h3>
            <ul>{summary.tools.map(tool=><li key={tool.key}>{tool.title}</li>)}</ul>
            <p>Choose the tools you want to keep using. Your records stay saved even if a tool is outside your plan.</p>
          </section>}
          <PricingCards
          mode="checkout"
          preview={preview}
          summary={summary}
          checkoutLoading={checkoutLoading}
          setCheckoutLoading={setCheckoutLoading}
        /></>}
      </TrialActivity>
    </div>
  );
}

function TrialPreview({ plans = false, upgrades = false, previewDays, reminders = false }) {
  const sampleDays = Number(new URLSearchParams(useLocation().search).get("days"));
  const [days,setDays] = useState(7);
  const [reset,setReset] = useState(0);
  const { authLoading, accountLoading, isAdmin, user } = useAuth();
  if (authLoading || accountLoading) return <div role="status">Checking access…</div>;
  if (!user) return <AppShell><TrialSignupBox initialMode="signin" accountEntry /></AppShell>;
  if (!isAdmin) return <Navigate to="/" replace />;
  if (reminders) return <AppShell key={reset} reminderDays={days}>
    <div className="upgradeDemo"><strong>Admin preview · Trial reminders</strong>
      <div>{[7,3,1].map(n=><button key={n} className="secondaryButton" aria-pressed={days===n} onClick={()=>setDays(n)}>{n} {n===1?"day":"days"}</button>)}
      <button className="secondaryButton" onClick={()=>setReset(r=>r+1)}>Reset preview</button></div>
    </div>
    <DashboardReminder Link={GuardedLink}/>
    <p>Open Notifications to see the current reminder. Dismissals here only affect this preview.</p>
  </AppShell>;
  if (upgrades) return <AppShell><UpgradeDemo /></AppShell>;
  return <AppShell>{plans ? <Subscribe preview previewDays={plans && [1,3,7].includes(sampleDays) ? sampleDays : previewDays} /> : <ExpiredAccess preview />}</AppShell>;
}

function DashboardRoute({ welcome = false, Story }) {
  const { search } = useLocation();
  const { user, authLoading, accountLoading, accountProfile, accessStatus } = useAuth();

  if (authLoading || accountLoading) {
    return (
      <AppShell>
        <div className="emptyState">
          <h2>Loading dashboard...</h2>
          <p>Please wait while Market Vendor Toolkit checks your account setup.</p>
        </div>
      </AppShell>
    );
  }

  if (!user || welcome) return <LandingPage Story={Story} signedIn={!!user} tools={modules} plans={pricingPlans} AuthBox={TrialSignupBox} />;
  if (new URLSearchParams(search).get("subscription") === "success" && !["admin","tester"].includes(accessStatus.status)) {
    const target = new URLSearchParams(search).get("upgrade");
    return <AppShell><CheckoutReturn key={user.uid + search} target={["growth","pro"].includes(target) ? target : null} /></AppShell>;
  }
  if (accessStatus.isExpired) return <AppShell><ExpiredAccess /></AppShell>;
  if (user && accountProfile && !accountProfile.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <Dashboard
      AppShell={AppShell}
      GuardedLink={GuardedLink}
      WelcomePricingModal={WelcomePricingModal}
    />
  );
}

function TourRoute({ tool }) {
  const { user, accountProfile, canAccessModule } = useAuth();
  return <AppShell preview>
    <ToolPreview key={tool.key} tool={tool} paid={accountProfile?.subscriptionStatus === "active"}
      signedIn={!!user} available={!!user && canAccessModule(tool.key)} Link={GuardedLink} />
  </AppShell>;
}

function NotFound() {
  return (
    <AppShell>
      <div className="emptyState">
        <h2>Page not found</h2>
        <p>This module does not exist yet.</p>

        <GuardedLink to="/" className="primaryButton">
          Back to Dashboard
        </GuardedLink>
      </div>
    </AppShell>
  );
}

export default function App() {
  const { accessStatus, refreshAccountProfile, accountLoading, logout } = useAuth();
  if (accessStatus.status === "unavailable") {
    return (
      <main className="appLoadingScreen">
        <section className="appLoadingCard" role="alert">
          <h2>We couldn’t load your account</h2>
          <p>Check your connection and retry to verify your access.</p>
          <button className="primaryButton" disabled={accountLoading} onClick={refreshAccountProfile}>
            {accountLoading ? "Checking…" : "Try again"}
          </button>
          <button className="secondaryButton" onClick={logout}>Sign out</button>
        </section>
      </main>
    );
  }

  return (
    <>
      <ScrollToTop />
      <UnsavedChangesPrompt />

      <Routes>
        <Route path="/admin/business" element={<Business AppShell={AppShell} SignIn={TrialSignupBox} />} />
        <Route path="/" element={<DashboardRoute />} />
        {modules.map(tool => <Route key={tool.key} path={"/welcome" + tool.path} element={<TourRoute tool={tool} />} />)}
        <Route path="/upgrade-preview" element={<TrialPreview upgrades />} />
        <Route path="/trial-preview" element={<TrialPreview />} />
        <Route path="/trial-preview/reminders" element={<TrialPreview reminders />} />
        <Route path="/trial-preview/active" element={<TrialPreview plans previewDays={3} />} />
        <Route path="/trial-preview/plans" element={<TrialPreview plans />} />
        <Route path="/for-bakers" element={<DashboardRoute welcome Story={BakerStory} />} />
        <Route path="/welcome" element={<DashboardRoute welcome />} />

        <Route path="/onboarding/preview" element={<OnboardingRoute preview />} />
        <Route path="/onboarding/edit" element={<OnboardingRoute edit />} />
        <Route path="/onboarding" element={<OnboardingRoute />} />

        <Route
          path="/subscribe"
          element={
            <AppShell>
              <Subscribe />
            </AppShell>
          }
        />

        <Route
          path="/account-settings"
          element={
            <AccessGate accountOnly>
              <AccountSettings Link={GuardedLink} />
            </AccessGate>
          }
        />

        <Route path="/vendor-essentials" element={<AccessGate accountOnly><VendorEssentials /></AccessGate>} />
        <Route path="/spice-kitchen" element={<AccessGate modulePath="/spice-kitchen"><SpiceKitchen /></AccessGate>} />
        <Route path="/preserved-foods" element={<AccessGate modulePath="/preserved-foods"><PreservedFoods /></AccessGate>} />
        <Route path="/farm-apothecary" element={<AccessGate modulePath="/farm-apothecary"><FarmApothecary /></AccessGate>} />
        <Route path="/flower-studio" element={<AccessGate modulePath="/flower-studio"><FlowerStudio /></AccessGate>} />
        <Route path="/baking-planner" element={<AccessGate modulePath="/baking-planner"><BakingPlanner /></AccessGate>} />
        <Route path="/market-prep" element={<AccessGate modulePath="/market-prep"><MarketPrepPlanner /></AccessGate>} />
        <Route path="/planting-scheduler" element={<AccessGate modulePath="/planting-scheduler"><PlantingScheduler /></AccessGate>} />
        <Route path="/pricing" element={<AccessGate modulePath="/pricing"><PricingCalculator /></AccessGate>} />
        <Route path="/permit-grants" element={<AccessGate modulePath="/permit-grants"><PermitGrantTracker /></AccessGate>} />
        <Route path="/lists" element={<AccessGate modulePath="/lists"><Lists /></AccessGate>} />
        <Route path="/calendar" element={<AccessGate modulePath="/calendar"><Calendar /></AccessGate>} />
        <Route path="/customers" element={<AccessGate modulePath="/customers"><Customers /></AccessGate>} />
        <Route path="/daily-operations" element={<AccessGate modulePath="/daily-operations"><DailyOperations /></AccessGate>} />
        <Route path="/orders" element={<AccessGate modulePath="/orders"><Orders /></AccessGate>} />
        <Route path="/sales" element={<AccessGate modulePath="/sales"><Sales /></AccessGate>} />
        <Route path="/inventory" element={<AccessGate modulePath="/inventory"><Inventory /></AccessGate>} />
        <Route path="/herd-tracker" element={<AccessGate modulePath="/herd-tracker"><HerdTracker /></AccessGate>} />
        <Route path="/livestock" element={<Navigate to="/butcherboard" replace />} />
        <Route path="/butcherboard" element={<AccessGate modulePath="/butcherboard"><ButcherBoard /></AccessGate>} />
        <Route path="/supply-manager" element={<AccessGate modulePath="/supply-manager"><SupplyManager /></AccessGate>} />
        <Route path="/thermal-printer" element={<AccessGate modulePath="/thermal-printer"><ThermalPrinter /></AccessGate>} />
        <Route path="/design-system-preview" element={<AccessGate><DesignSystemPreview /></AccessGate>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
