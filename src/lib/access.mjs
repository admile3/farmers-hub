function calculateDaysRemaining(trialEnd) {
  if (!trialEnd) return 0;

  const endDate = trialEnd?.toDate
    ? trialEnd.toDate()
    : new Date(trialEnd);

  const now = new Date();

  const diffMs = endDate.getTime() - now.getTime();

  return Math.max(
    0,
    Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  );
}

export function getAccessStatus(account) {
  if (!account) {
    return {
      status: "unknown",
      hasAccess: false,
      daysRemaining: 0,
      isTrial: false,
      isExpired: true,
      plan: null,
      allowedModules: []
    };
  }

  if (account.subscriptionStatus === "admin") {
    return {
      status: "admin",
      hasAccess: true,
      daysRemaining: null,
      isTrial: false,
      isExpired: false,
      plan: "admin",
      allowedModules: "all"
    };
  }

  if (account.testerGrant?.id) {
    return {
      status: "tester", hasAccess: true, daysRemaining: null,
      isTrial: false, isExpired: false, plan: "tester", allowedModules: "all"
    };
  }

  if (account.subscriptionStatus === "active") {
    return {
      status: "active",
      hasAccess: true,
      daysRemaining: null,
      isTrial: false,
      isExpired: false,
      plan: account.subscriptionPlan || null,
      allowedModules: account.allowedModules || []
    };
  }

  const daysRemaining = calculateDaysRemaining(account.trialEnd);

  const isTrial =
    account.subscriptionStatus === "trial" &&
    daysRemaining > 0;

  return {
    status: isTrial ? "trial" : "expired",

    hasAccess: isTrial,

    daysRemaining,

    isTrial,

    isExpired: !isTrial,

    plan: "trial",

    allowedModules: "all"
  };
}
