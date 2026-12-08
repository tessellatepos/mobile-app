import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface AppState {
  deviceId?: string;
  /** Credential issued by the POS when pairing completes. */
  deviceToken?: string;
  frontendUrl?: string;
  backendUrl?: string;
  /** Set once the first-run walkthrough (server, pair, permissions) is done. */
  onboarded: boolean;
  mockReaderEnabled: boolean;
  setPaired: (deviceId: string, deviceToken: string) => void;
  setServer: (backendUrl: string, frontendUrl?: string) => void;
  setOnboarded: (onboarded: boolean) => void;
  setMockReaderEnabled: (enabled: boolean) => void;
  /** Forget the pairing; the app returns to onboarding. Server URL is kept. */
  unpair: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      deviceId: undefined,
      deviceToken: undefined,
      frontendUrl: undefined,
      backendUrl: undefined,
      onboarded: false,
      mockReaderEnabled: false,
      setPaired: (deviceId, deviceToken) => set({ deviceId, deviceToken }),
      setServer: (backendUrl, frontendUrl) =>
        set((s) => ({
          backendUrl,
          frontendUrl: frontendUrl ?? s.frontendUrl,
        })),
      setOnboarded: (onboarded) => set({ onboarded }),
      setMockReaderEnabled: (mockReaderEnabled) => set({ mockReaderEnabled }),
      unpair: () =>
        set({ deviceId: undefined, deviceToken: undefined, onboarded: false }),
    }),
    {
      name: "tessellatepos-app-store",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/** False until persisted state is loaded, so the first frame isn't onboarding. */
export function useStoreHydrated(): boolean {
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated());
  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) setHydrated(true);
    return useAppStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}
