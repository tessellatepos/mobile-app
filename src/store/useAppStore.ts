import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type PageView = "general" | "appearance" | "devices";

export interface PaymentResultMessage {
  type: "PAYMENT_RESULT" | "PAYMENT_FAILED";
  paymentId?: string;
  reason?: string;
  orderId?: string;
}

interface AppState {
  view: PageView;
  setView: (view: PageView) => void;
  deviceId?: string;
  setDeviceId: (deviceId: string) => void;
  /** Credential issued by the POS when pairing completes. */
  deviceToken?: string;
  setDeviceToken: (token: string) => void;
  frontendUrl?: string;
  setFrontendUrl: (url: string) => void;
  backendUrl?: string;
  setBackendUrl: (url: string) => void;
  mockReaderEnabled: boolean;
  setMockReaderEnabled: (enabled: boolean) => void;
  /** Set by HandlePayment after a payment completes; POSWebView forwards it into the WebView and clears it. */
  paymentResult: PaymentResultMessage | null;
  setPaymentResult: (result: PaymentResultMessage | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      view: "general",
      setView: (view: PageView) => set({ view }),
      deviceId: undefined,
      setDeviceId: (deviceId: string) => set({ deviceId }),
      deviceToken: undefined,
      setDeviceToken: (token: string) => set({ deviceToken: token }),
      frontendUrl: undefined,
      setFrontendUrl: (url: string) => set({ frontendUrl: url }),
      backendUrl: undefined,
      setBackendUrl: (url: string) => set({ backendUrl: url }),
      mockReaderEnabled: false,
      setMockReaderEnabled: (enabled: boolean) =>
        set({ mockReaderEnabled: enabled }),
      paymentResult: null,
      setPaymentResult: (result: PaymentResultMessage | null) =>
        set({ paymentResult: result }),
    }),
    {
      name: "tessellatepos-app-store",
      partialize: (state) => ({
        view: state.view,
        deviceId: state.deviceId,
        deviceToken: state.deviceToken,
        frontendUrl: state.frontendUrl,
        backendUrl: state.backendUrl,
        mockReaderEnabled: state.mockReaderEnabled,
      }),
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
