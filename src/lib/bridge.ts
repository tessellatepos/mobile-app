/**
 * Messages crossing the WebView boundary. The storefront posts
 * StorefrontMessage via window.ReactNativeWebView.postMessage; the app
 * answers with PaymentResultMessage through WebView.postMessage.
 */
export type StorefrontMessage = {
  type: "START_PAYMENT";
  orderId: string;
  amount: string;
};

export type PaymentResultMessage =
  | { type: "PAYMENT_RESULT"; orderId: string; paymentId: string }
  | {
      type: "PAYMENT_FAILED";
      orderId: string;
      reason: string;
      unknown?: boolean;
    };

/** Returns the message if it's one the app understands, otherwise null. */
export function parseStorefrontMessage(raw: string): StorefrontMessage | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (
      typeof data === "object" &&
      data !== null &&
      (data as { type?: unknown }).type === "START_PAYMENT"
    ) {
      const { orderId, amount } = data as Record<string, unknown>;
      if (typeof orderId === "string" && amount !== undefined) {
        return { type: "START_PAYMENT", orderId, amount: String(amount) };
      }
    }
  } catch {
    // Not JSON: ignore, the page may post other things.
  }
  return null;
}

export function serializeForStorefront(message: PaymentResultMessage): string {
  return JSON.stringify(message);
}
