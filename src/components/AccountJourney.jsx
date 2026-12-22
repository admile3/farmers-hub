import { TrialActivity, TrialRecap } from "./TrialActivity.jsx";
import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, KeyRound, Mail, Sprout } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../AuthContext";
import { resetRequestStatus } from "../lib/accountJourney.mjs";
import "./accountJourney.css";

export function PasswordReset({ email, setEmail, back }) {
  const [status, setStatus] = useState("ready");
  async function submit(event) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setStatus("sent");
    } catch (error) {
      // Keep unknown addresses indistinguishable from registered accounts.
      setStatus(resetRequestStatus(error.code));
    }
  }
  return <section className="workspacePanel compactPanel trialSignupBox journeyReset">
    {status === "sent" ? <div role="status">
      <Mail aria-hidden="true" />
      <h3>Check your inbox</h3>
      <p>If an account uses this email for password sign-in, you’ll receive a reset link. Check your spam folder, too.</p>
      <button className="textButton" onClick={() => setStatus("ready")}>Try another email</button>
    </div> : <>
      <KeyRound aria-hidden="true" />
      <h3>Reset your password</h3>
      <p>Enter the email you used to sign up. If you signed up with Google, go back and choose “Continue with Google.”</p>
      <form onSubmit={submit}>
        <label>Email<input type="email" autoFocus required autoComplete="email" value={email}
          disabled={status === "sending"} onChange={e => setEmail(e.target.value)} /></label>
        {status === "limited" && <p role="alert">Too many attempts. Wait a few minutes before trying again.</p>}
        {status === "failed" && <p role="alert">We couldn’t request a reset link. Check your email address and connection, then try again.</p>}
        <button className="primaryButton fullButton" disabled={status === "sending"}>
          {status === "sending" ? "Requesting link…" : "Send reset link"}
        </button>
      </form>
    </>}
    <button type="button" className="secondaryButton fullButton" onClick={back}>Back to sign in</button>
  </section>;
}

function JourneyCard({ icon: Icon, label, title, description, children }) {
  return <section className="workspacePanel journeyCard">
    <div className="eyebrow"><Icon size={20} aria-hidden="true"/> {label}</div>
    <div role="status"><h2>{title}</h2><p>{description}</p></div>
    <div className="journeyActions">{children}</div>
  </section>;
}

export function ExpiredAccess({ preview = false }) {
  const { accountProfile, user } = useAuth();
  if (preview || (!accountProfile?.stripeSubscriptionId && accountProfile?.subscriptionStatus === "trial")) {
    return <TrialActivity key={user.uid} preview={preview}>
      {summary => <TrialRecap summary={summary} preview={preview} />}
    </TrialActivity>;
  }
  return <JourneyCard icon={Sprout} label="Market Vendor Toolkit"
    title="Your subscription is inactive"
    description="Choose a plan to work with your saved records again. You can still open Account Settings to export supported data or contact support.">
    <Link className="primaryButton" to="/subscribe">Choose a plan</Link>
    <Link className="secondaryButton" to="/account-settings">Manage account</Link>
  </JourneyCard>;
}

export function CheckoutReturn({ target }) {
  const { accessStatus, accountProfile, watchActivation } = useAuth();
  const [delayed, setDelayed] = useState(false);
  const navigate = useNavigate();
  const active = accessStatus.status === "active" && (!target || target === accessStatus.plan);
  useEffect(() => {
    if (active || delayed) return;
    const stop = watchActivation(() => setDelayed(true));
    const timer = setTimeout(() => setDelayed(true), 30000);
    return () => { clearTimeout(timer); stop(); };
  }, [active, delayed, watchActivation]);

  if (active) {
    const plan = {basic:"Basic", growth:"Growth", pro:"Pro"}[accessStatus.plan];
    const setup = !accountProfile.onboardingComplete;
    const choose = accessStatus.plan === "growth" && accessStatus.allowedModules?.length < 4;
    return <JourneyCard icon={CheckCircle2} label="Subscription confirmed"
      title={plan ? "Your "+plan+" plan is active" : "Your subscription is active"}
      description={choose ? "Your current tools are ready. Choose the rest of your four Growth tools at no extra cost." : "Your plan is ready. Open your toolkit to continue with your saved work."}>
      <button className="primaryButton" onClick={() => navigate(choose ? "/subscribe" : setup ? "/onboarding" : "/", {replace:true})}>
        {choose ? "Choose remaining tools" : setup ? "Finish setup" : "Go to dashboard"}
      </button>
    </JourneyCard>;
  }
  return <JourneyCard icon={Clock3} label="Subscription status"
    title={delayed ? "We couldn’t confirm your plan yet" : "Checking your subscription…"}
    description={delayed ? "Please don’t pay again. Check your connection and try again, or contact support in Account Settings if you received a receipt." :
      "We’ll update this page automatically when your plan is confirmed. Please don’t start another checkout."}>
    {delayed && <button className="primaryButton" onClick={() => setDelayed(false)}>Check again</button>}
    <Link className="secondaryButton" replace to="/account-settings">Account settings &amp; support</Link>
  </JourneyCard>;
}
