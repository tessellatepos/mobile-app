import React from "react";
import ReactTestRenderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import PaymentSheet from "../src/screens/PaymentSheet.tsx";
import { useAppStore } from "../src/store/useAppStore.ts";
import * as paymentLib from "../src/lib/payment.ts";
import Button from "../src/ui/Button.tsx";

jest.mock("../src/lib/payment.ts", () => ({
  runCardPayment: jest.fn(),
  cancelReaderPayment: jest.fn(() => Promise.resolve()),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe("PaymentSheet", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    useAppStore.setState({
      backendUrl: "http://10.0.2.2:3000",
      deviceId: "dev-1",
      deviceToken: "tok-1",
      mockReaderEnabled: true,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    errorSpy.mockRestore();
  });

  it("runs payment on mount, posts PAYMENT_RESULT, and closes after linger", async () => {
    (paymentLib.runCardPayment as jest.Mock).mockResolvedValue("sq-pay-77");
    const onResult = jest.fn();
    const onClose = jest.fn();

    await act(async () => {
      ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PaymentSheet
            orderId="ord-1"
            amount="1250"
            onResult={onResult}
            onClose={onClose}
          />
        </SafeAreaProvider>,
      );
      await Promise.resolve();
    });

    expect(paymentLib.runCardPayment).toHaveBeenCalledWith({
      orderId: "ord-1",
      amountCents: 1250,
      backendUrl: "http://10.0.2.2:3000",
      deviceId: "dev-1",
      deviceToken: "tok-1",
      mockReader: true,
    });
    expect(onResult).toHaveBeenCalledWith({
      type: "PAYMENT_RESULT",
      orderId: "ord-1",
      paymentId: "sq-pay-77",
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("posts PAYMENT_FAILED on error and allows retrying", async () => {
    (paymentLib.runCardPayment as jest.Mock)
      .mockRejectedValueOnce(new Error("Card declined"))
      .mockResolvedValueOnce("sq-pay-retry");
    const onResult = jest.fn();
    const onClose = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PaymentSheet
            orderId="ord-2"
            amount="500"
            onResult={onResult}
            onClose={onClose}
          />
        </SafeAreaProvider>,
      );
      await Promise.resolve();
    });

    expect(onResult).toHaveBeenCalledWith({
      type: "PAYMENT_FAILED",
      orderId: "ord-2",
      reason: "Card declined",
    });

    const retryButton = tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === "Try again");
    expect(retryButton).toBeDefined();

    await act(async () => {
      retryButton!.props.onPress();
      await Promise.resolve();
    });

    expect(onResult).toHaveBeenCalledWith({
      type: "PAYMENT_RESULT",
      orderId: "ord-2",
      paymentId: "sq-pay-retry",
    });
  });

  it("cancels an in-flight payment and posts PAYMENT_FAILED", async () => {
    (paymentLib.runCardPayment as jest.Mock).mockImplementation(
      () => new Promise(() => {}),
    );
    const onResult = jest.fn();
    const onClose = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PaymentSheet
            orderId="ord-3"
            amount="999"
            onResult={onResult}
            onClose={onClose}
          />
        </SafeAreaProvider>,
      );
      await Promise.resolve();
    });

    const cancelButton = tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === "Cancel payment");
    expect(cancelButton).toBeDefined();

    await act(async () => {
      cancelButton!.props.onPress();
      await Promise.resolve();
    });

    expect(paymentLib.cancelReaderPayment).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith({
      type: "PAYMENT_FAILED",
      orderId: "ord-3",
      reason: "Payment canceled by user.",
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
