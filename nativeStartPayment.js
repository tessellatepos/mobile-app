/**
 * A startPayment stand-in that refuses what the native bridges refuse, so a
 * test fails when the app sends parameters the installed SDK ignores.
 *
 * iOS (ios/Mappers.swift) rejects a payment without paymentAttemptId, Android
 * (Utils.kt) sends an empty one to Square, and Square's guide says a reused
 * attempt id fails with USAGE_ERROR before the reader prompt.
 */
function createNativeStartPayment() {
  const usedAttemptIds = new Set();
  return async function startPayment(parameters) {
    const attemptId = parameters && parameters.paymentAttemptId;
    if (typeof attemptId !== "string" || attemptId === "") {
      throw Object.assign(new Error("Missing paymentAttemptId"), {
        code: "USAGE_ERROR",
      });
    }
    if (usedAttemptIds.has(attemptId)) {
      throw Object.assign(new Error("paymentAttemptId already used"), {
        code: "USAGE_ERROR",
      });
    }
    usedAttemptIds.add(attemptId);
    return { id: "pay-abc" };
  };
}

module.exports = { createNativeStartPayment };
