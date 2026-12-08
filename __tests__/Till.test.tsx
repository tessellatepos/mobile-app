import React from "react";
import ReactTestRenderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Till from "../src/screens/Till.tsx";
import { useAppStore } from "../src/store/useAppStore.ts";
import * as pairingLib from "../src/lib/pairing.ts";
import * as paymentLib from "../src/lib/payment.ts";
import Button from "../src/ui/Button.tsx";

const mockReload = jest.fn();
const mockPostMessage = jest.fn();
let lastWebViewProps: Record<string, unknown> = {};

jest.mock("react-native-webview", () => {
  const ReactMock = require("react");
  const { View } = require("react-native");
  const MockWebView = ReactMock.forwardRef(
    (props: Record<string, unknown>, ref: React.Ref<unknown>) => {
      lastWebViewProps = props;
      ReactMock.useImperativeHandle(ref, () => ({
        reload: mockReload,
        postMessage: mockPostMessage,
      }));
      return ReactMock.createElement(View, { testID: "mock-webview" });
    },
  );
  return { __esModule: true, default: MockWebView, WebView: MockWebView };
});

jest.mock("../src/lib/pairing.ts", () => ({
  fetchFrontendUrl: jest.fn(() => Promise.resolve(undefined)),
  testConnection: jest.fn(() => Promise.resolve(true)),
}));

jest.mock("../src/lib/payment.ts", () => ({
  runCardPayment: jest.fn(),
  cancelReaderPayment: jest.fn(() => Promise.resolve()),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 1024, height: 768 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function textsOf(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(Text).map((n) => String(n.props.children));
}

describe("Till [MOB-7, MOB-8, MOB-9]", () => {
  let mounted: ReactTestRenderer.ReactTestRenderer | null = null;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    lastWebViewProps = {};
    useAppStore.setState({
      deviceId: "dev-till-1",
      deviceToken: "tsd_token_1",
      backendUrl: "http://10.0.2.2:3000",
      frontendUrl: "http://10.0.2.2:5173",
      onboarded: true,
      mockReaderEnabled: false,
    });
  });

  afterEach(async () => {
    if (mounted) {
      await act(async () => {
        mounted!.unmount();
      });
      mounted = null;
    }
    jest.useRealTimers();
  });

  it("shows load error overlay with Retry and Re-pair device [MOB-7]", async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <Till />
        </SafeAreaProvider>,
      );
      mounted = tree;
      await Promise.resolve();
    });

    await act(async () => {
      (
        lastWebViewProps.onError as (e: {
          nativeEvent: { description: string };
        }) => void
      )({ nativeEvent: { description: "net::ERR_CONNECTION_REFUSED" } });
    });

    expect(textsOf(tree)).toContain("Can't reach the storefront");
    expect(textsOf(tree)).toContain("net::ERR_CONNECTION_REFUSED");

    const retryBtn = tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === "Retry");
    expect(retryBtn).toBeDefined();

    await act(async () => {
      retryBtn!.props.onPress();
      await Promise.resolve();
    });

    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(pairingLib.fetchFrontendUrl).toHaveBeenCalledTimes(2);
    expect(textsOf(tree)).not.toContain("Can't reach the storefront");

    await act(async () => {
      (
        lastWebViewProps.onHttpError as (e: {
          nativeEvent: { statusCode: number };
        }) => void
      )({ nativeEvent: { statusCode: 502 } });
    });
    expect(textsOf(tree)).toContain("Server responded 502");

    const repairBtn = tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === "Re-pair device");
    expect(repairBtn).toBeDefined();

    await act(async () => {
      repairBtn!.props.onPress();
    });

    expect(useAppStore.getState().onboarded).toBe(false);
    expect(useAppStore.getState().deviceId).toBeUndefined();
    expect(useAppStore.getState().deviceToken).toBeUndefined();
  });

  it("handles START_PAYMENT from WebView and posts PAYMENT_RESULT back [MOB-8, MOB-9]", async () => {
    (paymentLib.runCardPayment as jest.Mock).mockResolvedValue("sq-pay-55");

    await act(async () => {
      mounted = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <Till />
        </SafeAreaProvider>,
      );
      await Promise.resolve();
    });

    await act(async () => {
      (
        lastWebViewProps.onMessage as (e: {
          nativeEvent: { data: string };
        }) => void
      )({
        nativeEvent: {
          data: JSON.stringify({
            type: "START_PAYMENT",
            orderId: "ord-55",
            amount: "75",
          }),
        },
      });
      await Promise.resolve();
    });

    expect(mockPostMessage).toHaveBeenCalledWith(
      JSON.stringify({
        type: "PAYMENT_RESULT",
        orderId: "ord-55",
        paymentId: "sq-pay-55",
      }),
    );

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
  });
});
