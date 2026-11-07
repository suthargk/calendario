// Closing the provider's sign-in window (or declining on it) isn't an
// error worth showing — the user did that on purpose.
const CANCELLED_PATTERN = /cancel|did not approve|not approve access|user closed|access_denied/i;

// The message to show under an account action that failed, or null for a
// sign-in the user cancelled themselves.
export const describeAccountError = (error, provider, t) => {
  if (error?.code === "duplicate") {
    return t(provider === "zoom" ? "zoomAccountAlreadyConnected" : "accountAlreadyConnected");
  }
  if (error?.code === "not_configured") return t("googleMultiAccountNotConfigured");
  if (CANCELLED_PATTERN.test(error?.message || "")) return null;
  return error?.message || t("accountActionFailed");
};

// The message for a failed Connect tasks, or null when the user closed the
// consent window themselves.
export const describeTasksConnectError = (error, provider, t) => {
  if (error?.code === "wrong_account") return t("tasksWrongAccount").replace("{email}", error.email || "");
  if (error?.code === "declined") {
    return CANCELLED_PATTERN.test(error?.message || "") ? null : t("tasksNotAllowed");
  }
  return describeAccountError(error, provider, t);
};
