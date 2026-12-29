import {
  AdditionalPaymentMethodType,
  authorize,
  AuthorizationState,
  cancelPayment,
  CurrencyCode,
  deauthorize,
  getAuthorizationState,
  getAuthorizedLocation,
  hideMockReaderUI,
  ProcessingMode,
  PromptMode,
  showMockReaderUI,
  startPayment,
} from "mobile-payments-sdk-react-native";

type MobileTokenResponse = {
  accessToken: string;
  locationId: string;
  // Missing from older backends; null until the location has been synced.
  currency?: string | null;
  expiresAt: string | null;
  environment: "sandbox" | "production";
};

export type PaymentRequest = {
  orderId: string;
  amountCents: number;
  backendUrl?: string;
  deviceId?: string;
  deviceToken?: string;
  mockReader: boolean;
  signal?: AbortSignal;
};

/**
 * Asks the backend for a short-lived Square token for this device. Nothing is
 * persisted; the token lives in memory for the length of one payment.
 */
async function fetchMobileToken(
  req: PaymentRequest,
): Promise<MobileTokenResponse> {
  const { backendUrl, deviceId, deviceToken } = req;
  if (!backendUrl || !deviceId || !deviceToken) {
    throw new Error(
      "This device isn't paired yet. Pair it with your POS in Settings.",
    );
  }
  const response = await fetch(
    `${backendUrl}/api/v1/square/oauth/mobile-token`,
    {
      ...(req.signal && { signal: req.signal }),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${deviceToken}`,
      },
      body: JSON.stringify({ deviceId }),
    },
  );
  if (!response.ok) {
    const body: { message?: string } = await response.json().catch(() => ({}));
    throw new Error(
      body.message ??
        `Could not get a Square token from the POS (status ${response.status}).`,
    );
  }
  return (await response.json()) as MobileTokenResponse;
}

/**
 * Picks the currency to charge in. The backend's value comes from Square's
 * Locations API and wins: in sandbox the reader SDK reports a placeholder USD
 * store whatever the real currency is. The SDK's value is the fallback when
 * the backend sends none.
 */
function chargeCurrency(
  location: { id: unknown; currencyCode?: unknown; currency?: unknown } | null,
  token: MobileTokenResponse,
): CurrencyCode {
  // Both native implementations can resolve with no location.
  if (!token.locationId || location?.id !== token.locationId) {
    throw new Error(
      "Could not verify the Square location. Check the reader pairing.",
    );
  }
  // The SDK declares currencyCode (Android), but iOS sends currency.
  const codes = token.currency
    ? [token.currency]
    : [location.currencyCode, location.currency].filter(
        (code) => code !== undefined,
      );
  const currency = Object.values(CurrencyCode).find(
    (value) => value === codes[0],
  );
  if (!currency || codes.some((code) => code !== currency)) {
    throw new Error(
      "Could not verify the Square location’s currency. Check the location settings.",
    );
  }
  return currency;
}

let attemptCounter = 0;

/**
 * Square refuses a reused attempt id with USAGE_ERROR before the reader
 * prompt, so every startPayment call gets a new one. The counter keeps two
 * calls in the same millisecond apart; time and random keep a restarted app
 * from repeating an id.
 */
function newPaymentAttemptId(): string {
  attemptCounter += 1;
  const random = Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${attemptCounter.toString(36)}-${random}`;
}

/**
 * Runs a cleanup step without letting it replace the payment's own result.
 * hideMockReaderUI returns undefined on Android, so a .catch() on the call
 * itself would throw.
 */
async function cleanUp(label: string, step: () => unknown): Promise<void> {
  try {
    await step();
  } catch (err) {
    console.error(`Failed to ${label}`, err);
  }
}

/** Runs one card payment on the reader and resolves with the Square payment id. */
export async function runCardPayment(req: PaymentRequest): Promise<string> {
  if (!Number.isInteger(req.amountCents) || req.amountCents <= 0) {
    throw new Error(`Invalid amount: ${req.amountCents}`);
  }

  function checkCanceled() {
    if (req.signal?.aborted) throw new Error("Payment canceled by user.");
  }
  let authorized = false;
  let mockReaderShown = false;
  try {
    const token = await fetchMobileToken(req);
    checkCanceled();

    // A previous run may have left the SDK authorized; it rejects authorize()
    // while a session is live.
    if ((await getAuthorizationState()) === AuthorizationState.AUTHORIZED) {
      await deauthorize();
    }
    checkCanceled();
    await authorize(token.accessToken, token.locationId);
    authorized = true;
    checkCanceled();

    const location = await getAuthorizedLocation();
    checkCanceled();
    const currencyCode = chargeCurrency(location, token);

    // The mock reader is sandbox-only; opening it in production makes the
    // SDK throw.
    if (req.mockReader && token.environment === "sandbox") {
      await showMockReaderUI().catch((err) =>
        console.error("Failed to show mock reader UI", err),
      );
      mockReaderShown = true;
    }

    // After this boundary only the reader can decide whether a charge went through.
    checkCanceled();
    const payment = await startPayment(
      {
        amountMoney: {
          amount: req.amountCents,
          currencyCode,
        },
        processingMode: ProcessingMode.ONLINE_ONLY,
        locationId: token.locationId,
        paymentAttemptId: newPaymentAttemptId(),
        note: `Tessellate POS — Order ${req.orderId}`,
        // orderId attaches the charge to Square's order, which the backend
        // checks when it confirms the payment; referenceId is only a label.
        orderId: req.orderId,
        referenceId: req.orderId,
      },
      {
        mode: PromptMode.DEFAULT,
        additionalMethods: [AdditionalPaymentMethodType.KEYED],
      },
    );
    return payment.id.toString();
  } finally {
    // Drop the credential as soon as the payment resolves, so a lost device
    // carries nothing that can charge a card.
    if (authorized) {
      if (mockReaderShown)
        await cleanUp("hide mock reader UI", hideMockReaderUI);
      await cleanUp("deauthorize Square SDK", deauthorize);
    }
  }
}

export async function cancelReaderPayment(): Promise<void> {
  try {
    await cancelPayment();
  } catch (err) {
    console.error("Failed to cancel payment", err);
  }
}
