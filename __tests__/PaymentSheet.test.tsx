import { transcript } from "../readerTranscript";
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
      signal: expect.anything(),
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

  async function mount({ orderId, amount } = transcript.start) {
    const onResult = jest.fn(),
      onClose = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PaymentSheet
            orderId={orderId}
            amount={amount}
            onResult={onResult}
            onClose={onClose}
          />
        </SafeAreaProvider>,
      );
    });
    const button = (label: string) =>
      tree.root.findAllByType(Button).find((b) => b.props.label === label);
    return {
      button,
      onResult,
      onClose,
      cancel: () =>
        act(async () => {
          button("Cancel payment")!.props.onPress();
        }),
    };
  }

  it("ends on decline and approves only on a fresh start from the till", async () => {
    jest
      .mocked(paymentLib.runCardPayment)
      .mockRejectedValueOnce(new Error(transcript.decline.reason))
      .mockResolvedValueOnce(transcript.approval.paymentId);
    const first = await mount();
    expect(first.onResult.mock.calls).toEqual([[transcript.decline]]);
    expect(first.button("Try again")).toBeUndefined();
    expect(first.onClose).toHaveBeenCalledTimes(1);
    const retry = await mount(transcript.retry);
    expect(retry.onResult.mock.calls).toEqual([[transcript.approval]]);
    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(retry.onClose).toHaveBeenCalledTimes(1);
  });

  it("aborts setup and closes once when token fetch is canceled", async () => {
    jest.mocked(paymentLib.runCardPayment).mockImplementationOnce(
      ({ signal }) =>
        new Promise((_, reject) => {
          signal!.addEventListener("abort", () =>
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" })),
          );
        }),
    );
    const { cancel, onResult, onClose } = await mount();
    await cancel();
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(onResult.mock.calls).toEqual([
      [
        {
          type: "PAYMENT_FAILED",
          orderId: transcript.start.orderId,
          reason: "Payment canceled by user.",
        },
      ],
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each(["approval", "decline", "cancel rejected", "timeout"])(
    "waits for the reader after cancel: %s",
    async (scenario) => {
      let finish!: (id: string) => void, decline!: (error: Error) => void;
      jest.mocked(paymentLib.runCardPayment).mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = resolve;
            decline = reject;
          }),
      );
      if (scenario === "cancel rejected")
        jest
          .mocked(paymentLib.cancelReaderPayment)
          .mockRejectedValueOnce(new Error("too late"));
      const { cancel, onResult, onClose } = await mount();
      await cancel();
      expect(paymentLib.cancelReaderPayment).toHaveBeenCalledTimes(1);
      expect(onResult).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      if (scenario === "timeout") {
        await act(async () => {
          jest.advanceTimersByTime(15000);
        });
        expect(onResult).toHaveBeenCalledWith(
          expect.objectContaining({
            unknown: true,
            reason: expect.stringMatching(/check/i),
          }),
        );
        expect(onClose).toHaveBeenCalledTimes(1);
      }
      await act(async () => {
        if (scenario === "decline")
          decline(new Error(transcript.decline.reason));
        else finish(transcript.approval.paymentId);
      });
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
      expect(onResult).toHaveBeenLastCalledWith(
        scenario === "decline" ? transcript.decline : transcript.approval,
      );
      expect(onResult).toHaveBeenCalledTimes(scenario === "timeout" ? 2 : 1);
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  );
});
