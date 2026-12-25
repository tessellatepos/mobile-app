import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import WebView, { type WebViewMessageEvent } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { fetchFrontendUrl } from "../lib/pairing.ts";
import {
  parseStorefrontMessage,
  serializeForStorefront,
  type PaymentResultMessage,
  type StorefrontMessage,
} from "../lib/bridge.ts";
import Button from "../ui/Button.tsx";
import PaymentSheet from "./PaymentSheet.tsx";
import PinSheet from "./PinSheet.tsx";
import SettingsSheet from "./SettingsSheet.tsx";

/** Press-and-hold this corner to reach settings; hidden so customers don't see it. */
const HOTSPOT_SIZE = 56;
const HOLD_MS = 1500;

type Overlay = "none" | "pin" | "settings";

/** The storefront, full screen. Payment and settings are sheets on top of it. */
export default function Till() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { deviceId, deviceToken, backendUrl, frontendUrl, setServer, unpair } =
    useAppStore();
  const webViewRef = useRef<WebView>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [payment, setPayment] = useState<Pick<
    StorefrontMessage,
    "orderId" | "amount"
  > | null>(null);

  // The backend is the source of truth for where the storefront lives, and that
  // address can change (new network, new dev host). Ask it on every mount and
  // keep the saved URL only as the fallback when it can't be reached.
  const refreshFrontendUrl = useCallback(async () => {
    if (!backendUrl) return;
    const url = await fetchFrontendUrl(backendUrl);
    if (url && url !== frontendUrl) setServer(backendUrl, url);
  }, [backendUrl, frontendUrl, setServer]);
  useEffect(() => {
    refreshFrontendUrl();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendUrl]);

  // Android emulators reach the host machine's dev server at 10.0.2.2.
  const baseUrl =
    frontendUrl ||
    (Platform.OS === "android"
      ? "http://10.0.2.2:5173"
      : "http://localhost:5173");

  // Seed the storefront WebView's localStorage with the paired device token
  // before app code runs so RequireAuth and apiFetch authenticate as this till.
  const injectedAuth =
    deviceToken && deviceId
      ? `try { localStorage.setItem("tessellate.deviceToken", ${JSON.stringify(deviceToken)}); localStorage.setItem("tessellate.deviceId", ${JSON.stringify(deviceId)}); } catch (e) {} true;`
      : undefined;

  const onMessage = (event: WebViewMessageEvent) => {
    const message = parseStorefrontMessage(event.nativeEvent.data);
    if (message?.type === "START_PAYMENT") {
      setPayment({ orderId: message.orderId, amount: message.amount });
    }
  };

  const sendToStorefront = useCallback((message: PaymentResultMessage) => {
    webViewRef.current?.postMessage(serializeForStorefront(message));
  }, []);

  const closePayment = useCallback(() => setPayment(null), []);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: t.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <WebView
        ref={webViewRef}
        source={{ uri: `${baseUrl}/storefront/${deviceId}` }}
        style={[styles.webView, { backgroundColor: t.background }]}
        injectedJavaScriptBeforeContentLoaded={injectedAuth}
        onMessage={onMessage}
        onLoadStart={() => setLoadError(null)}
        onError={(e) => setLoadError(e.nativeEvent.description)}
        onHttpError={(e) =>
          setLoadError(`Server responded ${e.nativeEvent.statusCode}`)
        }
      />

      {loadError && (
        <View style={[styles.errorOverlay, { backgroundColor: t.background }]}>
          <Text style={[styles.errorTitle, { color: t.foreground }]}>
            Can't reach the storefront
          </Text>
          <Text style={[styles.errorDetail, { color: t.mutedForeground }]}>
            {baseUrl}
          </Text>
          <Text style={[styles.errorDetail, { color: t.mutedForeground }]}>
            {loadError}
          </Text>
          <View style={styles.errorActions}>
            <Button
              label="Retry"
              onPress={() => {
                setLoadError(null);
                refreshFrontendUrl();
                webViewRef.current?.reload();
              }}
            />
            <Button label="Re-pair device" variant="secondary" onPress={unpair} />
          </View>
        </View>
      )}

      <Pressable
        accessibilityLabel="Settings (press and hold)"
        delayLongPress={HOLD_MS}
        onLongPress={() => setOverlay("pin")}
        style={[styles.hotspot, { bottom: insets.bottom }]}
      />

      {payment && (
        <PaymentSheet
          orderId={payment.orderId}
          amount={payment.amount}
          onResult={sendToStorefront}
          onClose={closePayment}
        />
      )}
      {overlay === "pin" && (
        <PinSheet
          onUnlock={() => setOverlay("settings")}
          onClose={() => setOverlay("none")}
        />
      )}
      {overlay === "settings" && (
        <SettingsSheet onClose={() => setOverlay("none")} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  webView: { flex: 1 },
  errorOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
  },
  errorTitle: { fontSize: 20, fontWeight: "600" },
  errorDetail: { fontSize: 14 },
  errorActions: { gap: 8, width: 280 },
  hotspot: {
    position: "absolute",
    left: 0,
    width: HOTSPOT_SIZE,
    height: HOTSPOT_SIZE,
    zIndex: 10,
    elevation: 10,
    backgroundColor: "transparent",
  },
});
