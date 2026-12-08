import { useState, useCallback, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import { useToast } from "react-native-toast-notifications";
import {
  startPayment,
  cancelPayment,
  authorize,
  deauthorize,
  getAuthorizationState,
  AuthorizationState,
  CurrencyCode,
  ProcessingMode,
  PromptMode,
  AdditionalPaymentMethodType,
  showMockReaderUI,
  hideMockReaderUI,
  type PaymentParameters,
  type PromptParameters,
  type Payment,
} from "mobile-payments-sdk-react-native";
import DismissButton from "../components/DismissButton";
import { useAppStore, type PaymentResultMessage } from "../store/useAppStore.ts";

export type PaymentRouteParams = {
  orderId: string;
  amount: string;
};

type MobileTokenResponse = {
  accessToken: string;
  locationId: string;
  expiresAt: string | null;
  environment: "sandbox" | "production";
};

export default function HandlePayment() {
  const navigation = useNavigation();
  const route =
    useRoute<RouteProp<{ Payment: PaymentRouteParams }, "Payment">>();
  const { orderId, amount } = route.params;
  const { backendUrl, deviceId, deviceToken, mockReaderEnabled, setPaymentResult } = useAppStore();
  const toast = useToast();
  const isProcessing = useRef(false);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [status, setStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    return () => {
      if (navTimer.current) clearTimeout(navTimer.current);
    };
  }, []);

  const postToWebView = useCallback((message: Record<string, unknown>) => {
    // Store the result so POSWebView (which holds the WebView ref) can
    // forward it into the WebView via webViewRef.current.postMessage().
    // The old approach used globalThis.ReactNativeWebView, but that object
    // only exists inside the WebView's JS context, not in the native RN
    // runtime where HandlePayment runs.
    setPaymentResult(message as unknown as PaymentResultMessage);
  }, [setPaymentResult]);

  /**
   * Asks the backend for a 24-hour Square token for this device. Nothing is
   * persisted — the token lives in memory for the length of one payment.
   */
  const fetchMobileToken =
    useCallback(async (): Promise<MobileTokenResponse> => {
      if (!backendUrl || !deviceId || !deviceToken) {
        throw new Error(
          "This device isn't paired yet. Pair it with your POS in Settings.",
        );
      }

      const response = await fetch(
        `${backendUrl}/api/v1/square/oauth/mobile-token`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${deviceToken}`,
          },
          body: JSON.stringify({ deviceId }),
        },
      );

      if (!response.ok) {
        const body: { message?: string } = await response
          .json()
          .catch(() => ({}));
        throw new Error(
          body.message ??
            `Could not get a Square token from the POS (status ${response.status}).`,
        );
      }

      return (await response.json()) as MobileTokenResponse;
    }, [backendUrl, deviceId, deviceToken]);

  const handlePayment = useCallback(async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;

    setStatus("processing");
    setErrorMessage("");

    const amountCents = parseInt(amount, 10);
    if (Number.isNaN(amountCents) || amountCents <= 0) {
      setErrorMessage(`Invalid amount: ${amount}`);
      setStatus("error");
      return;
    }

    let authorized = false;
    let mockReaderShown = false;

    try {
      const token = await fetchMobileToken();

      // A previous run may have left the SDK authorized; the SDK rejects
      // authorize() while a session is live.
      if ((await getAuthorizationState()) === AuthorizationState.AUTHORIZED) {
        await deauthorize();
      }

      await authorize(token.accessToken, token.locationId);
      authorized = true;

      // The mock reader is a sandbox-only feature; opening it in production
      // makes the SDK throw "cannot use the mock reader outside of sandbox".
      if (mockReaderEnabled && token.environment === "sandbox") {
        await showMockReaderUI().catch((err) =>
          console.error("Failed to show mock reader UI", err),
        );
        mockReaderShown = true;
      } else if (mockReaderEnabled) {
        toast.show(
          "Mock reader is sandbox-only — using a real card entry flow.",
          { type: "warning", placement: "top" },
        );
      }

      const paymentParameters: PaymentParameters = {
        amountMoney: {
          amount: amountCents,
          currencyCode: CurrencyCode.USD,
        },
        processingMode: ProcessingMode.ONLINE_ONLY,
        locationId: token.locationId,
        idempotencyKey: `${orderId}-${Date.now()}`,
        note: `Tessellate POS — Order ${orderId}`,
        referenceId: orderId,
      };

      const promptParameters: PromptParameters = {
        mode: PromptMode.DEFAULT,
        additionalMethods: [AdditionalPaymentMethodType.KEYED],
      };

      const payment: Payment = await startPayment(
        paymentParameters,
        promptParameters,
      );

      setStatus("success");
      toast.show("Payment approved!", {
        type: "success",
        placement: "top",
      });

      postToWebView({
        type: "PAYMENT_RESULT",
        paymentId: payment.id,
        orderId,
      });

      // Navigate back to the WebView after a brief delay so the
      // toast is visible.
      navTimer.current = setTimeout(() => {
        navigation.goBack();
      }, 1500);
    } catch (err: unknown) {
      console.error("Payment failed", err);
      const message =
        err instanceof Error ? err.message : "Payment failed on the reader.";
      setErrorMessage(message);
      setStatus("error");
      postToWebView({
        type: "PAYMENT_FAILED",
        reason: message,
        orderId,
      });
    } finally {
      // Drop the credential as soon as the payment resolves, so a lost
      // device carries nothing that can charge a card.
      if (authorized) {
        if (mockReaderEnabled && mockReaderShown) {
          await hideMockReaderUI().catch((err) =>
            console.error("Failed to hide mock reader UI", err),
          );
        }
        await deauthorize().catch((err) =>
          console.error("Failed to deauthorize Square SDK", err),
        );
      }
      isProcessing.current = false;
    }
  }, [
    amount,
    orderId,
    fetchMobileToken,
    mockReaderEnabled,
    navigation,
    toast,
    postToWebView,
  ]);

  const handleCancel = useCallback(async () => {
    try {
      await cancelPayment();
    } catch (err) {
      console.error("Failed to cancel payment", err);
    }
    postToWebView({
      type: "PAYMENT_FAILED",
      reason: "Payment canceled by user.",
      orderId,
    });
    navigation.goBack();
  }, [navigation, orderId, postToWebView]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <DismissButton onDismiss={() => void handleCancel()} />
        <Text style={styles.headerTitle}>Process Payment</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.orderInfo}>
          <Text style={styles.label}>Order ID</Text>
          <Text style={styles.value}>{orderId}</Text>
          <Text style={styles.label}>Amount (cents)</Text>
          <Text style={styles.value}>{amount}</Text>
        </View>

        {status === "idle" && (
          <>
            <Text style={styles.instructions}>
              {mockReaderEnabled
                ? "Mock reader is active. Tap below to start — use the mock reader overlay to simulate a card dip, tap, or swipe."
                : "Tap below to start the card payment on the connected Square Reader."}
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => void handlePayment()}
            >
              <Text style={styles.primaryButtonText}>Start Payment</Text>
            </TouchableOpacity>
          </>
        )}

        {status === "processing" && (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color="#006AFF" />
            <Text style={styles.processingText}>
              Processing payment on reader…
            </Text>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => void handleCancel()}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {status === "success" && (
          <View style={styles.centerContent}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.successText}>Payment Approved</Text>
            <Text style={styles.subText}>Returning to POS…</Text>
          </View>
        )}

        {status === "error" && (
          <View style={styles.centerContent}>
            <Text style={styles.errorIcon}>✕</Text>
            <Text style={styles.errorText}>Payment Failed</Text>
            <Text style={styles.errorMessage}>{errorMessage}</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => {
                setStatus("idle");
                setErrorMessage("");
              }}
            >
              <Text style={styles.primaryButtonText}>Try Again</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => void handleCancel()}
            >
              <Text style={styles.cancelButtonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  content: {
    flex: 1,
    padding: 24,
  },
  orderInfo: {
    backgroundColor: "#F8F8F8",
    borderRadius: 10,
    padding: 16,
    marginBottom: 24,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#888",
    textTransform: "uppercase",
    marginTop: 8,
  },
  value: {
    fontSize: 18,
    fontWeight: "500",
    color: "#000",
    marginBottom: 4,
  },
  instructions: {
    fontSize: 16,
    color: "#555",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 24,
  },
  primaryButton: {
    backgroundColor: "#006AFF",
    height: 56,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  cancelButton: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  cancelButtonText: {
    color: "#006AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  processingText: {
    fontSize: 16,
    color: "#555",
    marginTop: 16,
  },
  successIcon: {
    fontSize: 64,
    color: "#34A853",
    fontWeight: "bold",
  },
  successText: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#34A853",
    marginTop: 12,
  },
  subText: {
    fontSize: 14,
    color: "#888",
    marginTop: 8,
  },
  errorIcon: {
    fontSize: 64,
    color: "#EA4335",
    fontWeight: "bold",
  },
  errorText: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#EA4335",
    marginTop: 12,
  },
  errorMessage: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
});
