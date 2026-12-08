import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Sheet from "../ui/Sheet.tsx";
import Button from "../ui/Button.tsx";
import { Notice } from "../ui/Layout.tsx";
import { spacing, useTheme } from "../theme.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { cancelReaderPayment, runCardPayment } from "../lib/payment.ts";
import type { PaymentResultMessage } from "../lib/bridge.ts";

type Status = "processing" | "success" | "error";

type Props = {
  orderId: string;
  /** Amount in cents, as sent by the storefront. */
  amount: string;
  onResult: (message: PaymentResultMessage) => void;
  onClose: () => void;
};

const SUCCESS_LINGER_MS = 1200;

/**
 * Card payment over the till. Starts as soon as it opens (the customer has
 * already chosen to pay in the storefront), reports the outcome to the
 * storefront, and closes itself after an approval.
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
  const [errorMessage, setErrorMessage] = useState("");
  const running = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cents = parseInt(amount, 10);

  const start = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setStatus("processing");
    setErrorMessage("");
    try {
      const paymentId = await runCardPayment({
        orderId,
        amountCents: cents,
        backendUrl,
        deviceId,
        deviceToken,
        mockReader: mockReaderEnabled,
      });
      setStatus("success");
      onResult({ type: "PAYMENT_RESULT", orderId, paymentId });
      closeTimer.current = setTimeout(onClose, SUCCESS_LINGER_MS);
    } catch (err) {
      console.error("Payment failed", err);
      const reason =
        err instanceof Error ? err.message : "Payment failed on the reader.";
      setErrorMessage(reason);
      setStatus("error");
      onResult({ type: "PAYMENT_FAILED", orderId, reason });
    } finally {
      running.current = false;
    }
  }, [
    orderId,
    cents,
    backendUrl,
    deviceId,
    deviceToken,
    mockReaderEnabled,
    onResult,
    onClose,
  ]);

  useEffect(() => {
    void start();
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
    // Once per mounted payment; retries go through the button.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async () => {
    if (status === "processing") {
      await cancelReaderPayment();
      onResult({
        type: "PAYMENT_FAILED",
        orderId,
        reason: "Payment canceled by user.",
      });
    }
    onClose();
  };

  return (
    <Sheet
      visible
      title="Card payment"
      onClose={() => void cancel()}
      dismissible={status !== "processing"}
    >
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <Text style={{ color: t.mutedForeground, fontSize: 14 }}>
          Order {orderId}
        </Text>
        <Text style={{ color: t.foreground, fontSize: 40, fontWeight: "700" }}>
          {Number.isFinite(cents) ? `$${(cents / 100).toFixed(2)}` : amount}
        </Text>
      </View>

      {status === "processing" && (
        <View style={{ alignItems: "center", gap: spacing.md }}>
          <ActivityIndicator size="large" color={t.foreground} />
          <Notice tone="info">Follow the prompts on the card reader…</Notice>
          <Button
            label="Cancel payment"
            variant="secondary"
            onPress={() => void cancel()}
          />
        </View>
      )}

      {status === "success" && (
        <View style={{ alignItems: "center", gap: spacing.sm }}>
          <Text style={{ color: t.success, fontSize: 56 }}>✓</Text>
          <Notice tone="success">Payment approved</Notice>
        </View>
      )}

      {status === "error" && (
        <View style={{ gap: spacing.md }}>
          <Notice tone="error">{errorMessage}</Notice>
          <Button label="Try again" onPress={() => void start()} />
          <Button label="Back to till" variant="ghost" onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}
