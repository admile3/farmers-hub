// A checkout return URL is only a request to check the account.
export function confirmedProfile(snapshot, expectedUid, currentUid) {
  if (!expectedUid || currentUid !== expectedUid || snapshot.metadata.fromCache ||
      snapshot.metadata.hasPendingWrites || !snapshot.exists()) return null;
  const profile = snapshot.data();
  return profile.subscriptionStatus === "active" ? { ...profile, id: snapshot.id } : null;
}

export function resetRequestStatus(code) {
  if (code === "auth/user-not-found") return "sent";
  return code === "auth/too-many-requests" ? "limited" : "failed";
}
