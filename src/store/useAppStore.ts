import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type PageView = "general" | "appearance" | "devices";

interface AppState {
  view: PageView;
  setView: (view: PageView) => void;
  deviceId?: string;
  setDeviceId: (deviceId: string) => void;
  frontendUrl?: string;
  setFrontendUrl: (url: string) => void;
  backendUrl?: string;
  setBackendUrl: (url: string) => void;
  getConfig: () => {
    deviceId?: string;
    frontendUrl?: string;
    backendUrl?: string;
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      view: "general",
      setView: (view: PageView) => set({ view }),
      deviceId: undefined,
      setDeviceId: (deviceId: string) => set({ deviceId }),
      frontendUrl: undefined,
      setFrontendUrl: (url: string) => set({ frontendUrl: url }),
      backendUrl: undefined,
      setBackendUrl: (url: string) => set({ backendUrl: url }),
      getConfig: () => {
        const { deviceId, frontendUrl, backendUrl } = get();
        return { deviceId, frontendUrl, backendUrl };
      },
    }),
    {
      name: "tessellatepos-app-store",
      partialize: (state) => ({
        view: state.view,
        deviceId: state.deviceId,
        frontendUrl: state.frontendUrl,
        backendUrl: state.backendUrl,
      }),
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
