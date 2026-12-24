import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Sheet from "../ui/Sheet.tsx";
import Button from "../ui/Button.tsx";
import { Notice } from "../ui/Layout.tsx";
import { spacing, useTheme } from "../theme.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { cancelReaderPayment, runCardPayment } from "../lib/payment.ts";
import type { PaymentResultMessage } from "../lib/bridge.ts";

type Status = "processing" | "canceling" | "success" | "closed";

type Props = {
  orderId: string;
  /** Amount in cents, as sent by the storefront. */
  amount: string;
  onResult: (message: PaymentResultMessage) => void;
  onClose: () => void;
};

const CANCEL_WAIT_MS = 15000;
const SUCCESS_LINGER_MS = 1200;

/**
 * Card payment over the till. Starts as soon as it opens (the customer has
 * already chosen to pay in the storefront), reports the outcome to the
 * storefront, and closes after the reader settles or the cancel wait expires.
 */
export default function PaymentSheet({
  orderId,
  amount,
  onResult,
  onClose,
}: Props) {
  const t = useTheme();
  const { backendUrl, deviceId, deviceToken, mockReaderEnabled } =
    useAppStore();
  const [status, setStatus] = useState<Status>("processing");
  const phase = useRef<Status | "idle">("idle");
  const controller = useRef(new AbortController());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cents = parseInt(amount, 10);

  function transition(next: Status) {
    if (timer.current) clearTimeout(timer.current);
    phase.current = next;
    setStatus(next);
    if (next === "closed") onClose();
  }

  useEffect(() => {
    if (phase.current !== "idle") return;
    phase.current = "processing";
    runCardPayment({
      orderId,
      amountCents: cents,
      backendUrl,
      deviceId,
      deviceToken,
      mockReader: mockReaderEnabled,
      signal: controller.current.signal,
    }).then(
      (paymentId) => {
        // Even after timeout the old WebView needs the id to reconcile the sale.
        onResult({ type: "PAYMENT_RESULT", orderId, paymentId });
        if (phase.current === "closed") return;
        transition("success");
        timer.current = setTimeout(
          () => transition("closed"),
          SUCCESS_LINGER_MS,
        );
      },
      (err: unknown) => {
        if (phase.current === "closed") return;
        const reason =
          err instanceof Error && err.name === "AbortError"
            ? "Payment canceled by user."
            : err instanceof Error
              ? err.message
              : "Payment failed on the reader.";
        onResult({ type: "PAYMENT_FAILED", orderId, reason });
        transition("closed");
      },
    );
    // Each mount owns exactly one request, including during effect replay.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function cancel() {
    if (phase.current !== "processing") return;
    transition("canceling");
    controller.current.abort();
    timer.current = setTimeout(() => {
      onResult({
        type: "PAYMENT_FAILED",
        orderId,
        unknown: true,
        reason: "Payment status unknown. Check Square before charging again.",
      });
      transition("closed");
    }, CANCEL_WAIT_MS);
    cancelReaderPayment().catch((err) =>
      console.error("Cancel request failed", err),
    );
  }

  return (
    <Sheet visible title="Card payment" onClose={cancel} dismissible={false}>
      <View style={styles.summary}>
        <Text style={[styles.orderLabel, { color: t.mutedForeground }]}>
          Order {orderId}
        </Text>
        <Text style={[styles.amount, { color: t.foreground }]}>
          {Number.isFinite(cents) ? `$${(cents / 100).toFixed(2)}` : amount}
        </Text>
      </View>

      {status === "processing" && (
        <View style={styles.processing}>
          <ActivityIndicator size="large" color={t.foreground} />
          <Notice tone="info">Follow the prompts on the card reader…</Notice>
          <Button label="Cancel payment" variant="secondary" onPress={cancel} />
        </View>
      )}

      {status === "success" && (
        <View style={styles.success}>
          <Text style={[styles.checkmark, { color: t.success }]}>✓</Text>
          <Notice tone="success">Payment approved</Notice>
        </View>
      )}

      {status === "canceling" && (
        <Notice tone="info">Cancel requested. Waiting for the reader…</Notice>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: "center", gap: spacing.sm },
  orderLabel: { fontSize: 14 },
  amount: { fontSize: 40, fontWeight: "700" },
  processing: { alignItems: "center", gap: spacing.md },
  success: { alignItems: "center", gap: spacing.sm },
  checkmark: { fontSize: 56 },
});
