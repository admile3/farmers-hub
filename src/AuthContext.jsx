import { doc, onSnapshot } from "firebase/firestore";
import { confirmedProfile } from "./lib/accountJourney.mjs";
import { useCallback, createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from "firebase/auth";
import { auth, db, googleProvider } from "./firebase";
import {
  getAccessStatus,
  getOrCreateAccountProfile
} from "./services/accountService.js";

const AuthContext = createContext(null);

const defaultAccessStatus = {
  status: "unknown",
  hasAccess: false,
  daysRemaining: 0,
  isTrial: false,
  isExpired: true,
  plan: null,
  allowedModules: [],
  trialEndsAt: null
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accountProfile, setAccountProfile] = useState(null);
  const [accessStatus, setAccessStatus] = useState(defaultAccessStatus);
  const [authLoading, setAuthLoading] = useState(true);
  const [accountLoading, setAccountLoading] = useState(false);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const request = ++generation;
      setUser(firebaseUser);

      if (!firebaseUser) {
        setAccountProfile(null);
        setAccessStatus(defaultAccessStatus);
        setAuthLoading(false);
        setAccountLoading(false);
        return;
      }

      setAccountLoading(true);

      try {
        const profile = await getOrCreateAccountProfile(firebaseUser);
        if (request !== generation) return;
        const access = getAccessStatus(profile);

        setAccountProfile(profile);
        setAccessStatus(access);
      } catch (error) {
        if (request !== generation) return;
        console.error("Could not load account profile:", error);

        setAccountProfile(null);
        setAccessStatus({
          ...defaultAccessStatus,
          status: "unavailable",
          hasAccess: false,
          isExpired: false
        });
      } finally {
        if (request === generation) {
          setAccountLoading(false);
          setAuthLoading(false);
        }
      }
    });

    return () => { generation++; unsubscribe(); };
  }, []);

  async function loginWithGoogle() {
    await signInWithPopup(auth, googleProvider);
  }

  async function createAccountWithEmail(email, password) {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );

    return credential.user;
  }

  async function loginWithEmail(email, password) {
    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );

    return credential.user;
  }

  async function logout() {
    await signOut(auth);
  }

  async function refreshAccountProfile({ background = false } = {}) {
    if (!user) return null;

    if (!background) setAccountLoading(true);

    try {
      const profile = await getOrCreateAccountProfile(user);
      if (auth.currentUser?.uid !== user.uid) return null;
      const access = getAccessStatus(profile);

      setAccountProfile(profile);
      setAccessStatus(access);

      return profile;
    } catch (error) {
      console.error("Could not refresh account profile:", error);
      return null;
    } finally {
      if (!background && auth.currentUser?.uid === user.uid) setAccountLoading(false);
    }
  }

  // Ignore local writes and cached snapshots when the server changes tester access.
  useEffect(() => {
    if (!user || accountLoading) return;
    return onSnapshot(doc(db,"users",user.uid,"account","profile"),
      {includeMetadataChanges:true}, snapshot => {
        if (auth.currentUser?.uid !== user.uid || snapshot.metadata.fromCache ||
            snapshot.metadata.hasPendingWrites) return;
        const profile = snapshot.data();
        if (profile?.testerGrant?.id === accountProfile?.testerGrant?.id) return;
        setAccountProfile(profile || null);
        setAccessStatus(getAccessStatus(profile));
      }, () => {
        if (auth.currentUser?.uid === user.uid && accountProfile?.testerGrant) {
          setAccountProfile(null);
          setAccessStatus(defaultAccessStatus);
        }
      });
  }, [user,accountLoading,accountProfile?.testerGrant?.id]);

  // Only listen during the checkout return. The signed webhook owns plan access.
  const watchActivation = useCallback((onError) => {
    return onSnapshot(doc(db, "users", user.uid, "account", "profile"),
      { includeMetadataChanges: true }, snapshot => {
        const profile = confirmedProfile(snapshot, user.uid, auth.currentUser?.uid);
        if (!profile) return;
        const access = getAccessStatus(profile);
        setAccountProfile(profile);
        setAccessStatus(access);
      }, onError);
  }, [user]);

  function canAccessModule(moduleKey) {
    if (!accessStatus?.hasAccess) return false;

    if (accessStatus.allowedModules === "all") return true;

    if (!Array.isArray(accessStatus.allowedModules)) return false;

    return accessStatus.allowedModules.includes(moduleKey);
  }

  const value = useMemo(
    () => ({
      user,
      accountProfile,
      accessStatus,

      hasAccess: accessStatus.hasAccess,
      isAdmin: accessStatus.status === "admin",
      isTrial: accessStatus.isTrial,
      isExpired: accessStatus.isExpired,
      daysRemaining: accessStatus.daysRemaining,
      plan: accessStatus.plan,
      allowedModules: accessStatus.allowedModules,

      authLoading,
      accountLoading,

      loginWithGoogle,
      createAccountWithEmail,
      loginWithEmail,
      logout,
      watchActivation,
      refreshAccountProfile,
      canAccessModule
    }),
    [user, accountProfile, accessStatus, authLoading, accountLoading, watchActivation]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}
