import WebView from "react-native-webview";
import { useNavigation } from "@react-navigation/native";
import { Button, Platform, View } from "react-native";
import { useEffect, useRef } from "react";
import { useAppStore } from "../store/useAppStore.ts";
import type { WebViewMessageEvent } from "react-native-webview";

type BridgeMessage =
  | { type: "START_PAYMENT"; orderId: string; amount: string }
  | { type: string; [key: string]: unknown };

export default function POSWebView() {
  const { deviceId, frontendUrl, paymentResult, setPaymentResult } = useAppStore();
  const navigation = useNavigation();
  const webViewRef = useRef<WebView>(null);

  // The storefront URL carries this device's ID; the frontend uses it to
  // resolve the Square location to show. Android uses 10.0.2.2 to reach
  // the host machine's dev server from the emulator.
  const baseUrl =
    frontendUrl ||
    (Platform.OS === "android"
      ? "http://10.0.2.2:5173"
      : "http://localhost:5173");

  // Forward payment results from HandlePayment into the WebView.
  // HandlePayment sets paymentResult in the store (since it can't access
  // the WebView directly from a different screen). This effect watches for
  // changes and posts the message via the WebView ref, then clears it.
  useEffect(() => {
    if (paymentResult && webViewRef.current) {
      webViewRef.current.postMessage(JSON.stringify(paymentResult));
      setPaymentResult(null);
    }
  }, [paymentResult, setPaymentResult]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const data: BridgeMessage = JSON.parse(event.nativeEvent.data);

      if (data.type === "START_PAYMENT") {
        // The frontend asked us to start a card payment on the reader.
        // Navigate to HandlePayment with the order ID and amount.
        // @ts-ignore — screen params aren't typed in the static config
        navigation.navigate("Payment", {
          orderId: data.orderId,
          amount: data.amount,
        });
      }
    } catch (err) {
      console.error("Failed to parse WebView bridge message", err);
    }
  };

  if (!deviceId) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
        <Button
          title="Pair this device with your POS first"
          // @ts-ignore
          onPress={() => navigation.navigate("ManualConfig")}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={webViewRef}
        source={{ uri: `${baseUrl}/storefront/${deviceId}` }}
        style={{ flex: 1 }}
        onMessage={onMessage}
      />
      <Button
        title="Permissions"
        // @ts-ignore
        onPress={() => navigation.navigate("Permissions")}
      />
      <Button
        title="Settings"
        // @ts-ignore
        onPress={() => navigation.navigate("ManualConfig")}
      />
    </View>
  );
}
