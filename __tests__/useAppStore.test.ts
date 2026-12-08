import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAppStore } from "../src/store/useAppStore.ts";

describe("useAppStore", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAppStore.setState({
      deviceId: undefined,
      deviceToken: undefined,
      frontendUrl: undefined,
      backendUrl: undefined,
      onboarded: false,
      mockReaderEnabled: false,
    });
  });

  it("stores server URLs and preserves frontendUrl when omitted", () => {
    useAppStore
      .getState()
      .setServer("http://10.0.2.2:3000", "http://10.0.2.2:5173");
    expect(useAppStore.getState().backendUrl).toBe("http://10.0.2.2:3000");
    expect(useAppStore.getState().frontendUrl).toBe("http://10.0.2.2:5173");

    useAppStore.getState().setServer("http://10.0.2.2:3001");
    expect(useAppStore.getState().backendUrl).toBe("http://10.0.2.2:3001");
    expect(useAppStore.getState().frontendUrl).toBe("http://10.0.2.2:5173");
  });

  it("pairs, completes onboarding, toggles mock reader, and unpairs without losing server URL", () => {
    useAppStore
      .getState()
      .setServer("http://10.0.2.2:3000", "http://10.0.2.2:5173");
    useAppStore.getState().setPaired("dev-1", "tok-1");
    useAppStore.getState().setOnboarded(true);
    useAppStore.getState().setMockReaderEnabled(true);

    expect(useAppStore.getState()).toMatchObject({
      deviceId: "dev-1",
      deviceToken: "tok-1",
      onboarded: true,
      mockReaderEnabled: true,
    });

    useAppStore.getState().unpair();

    expect(useAppStore.getState()).toMatchObject({
      deviceId: undefined,
      deviceToken: undefined,
      onboarded: false,
      backendUrl: "http://10.0.2.2:3000",
      frontendUrl: "http://10.0.2.2:5173",
    });
  });

  it("persists state to AsyncStorage and rehydrates after a restart [MOB-14]", async () => {
    await AsyncStorage.setItem(
      "tessellatepos-app-store",
      JSON.stringify({
        state: {
          deviceId: "dev-persisted",
          deviceToken: "tsd_persisted",
          backendUrl: "http://10.0.2.2:3000",
          frontendUrl: "http://10.0.2.2:5173",
          onboarded: true,
          mockReaderEnabled: true,
        },
        version: 0,
      }),
    );

    await useAppStore.persist.rehydrate();

    expect(useAppStore.getState()).toMatchObject({
      deviceId: "dev-persisted",
      deviceToken: "tsd_persisted",
      backendUrl: "http://10.0.2.2:3000",
      frontendUrl: "http://10.0.2.2:5173",
      onboarded: true,
      mockReaderEnabled: true,
    });
  });
});
