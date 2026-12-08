import React from "react";
import ReactTestRenderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import PinSheet from "../src/screens/PinSheet.tsx";
import { useAppStore } from "../src/store/useAppStore.ts";
import * as adminPinLib from "../src/lib/adminPin.ts";
import CodeInput from "../src/ui/CodeInput.tsx";

jest.mock("../src/lib/adminPin.ts", () => ({
  PIN_LENGTH: 4,
  verifyAdminPin: jest.fn(),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function textsOf(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(Text).map((n) => String(n.props.children));
}

describe("PinSheet [PIN-6, MOB-13, MOB-15]", () => {
  const originalDev = (globalThis as unknown as { __DEV__: boolean }).__DEV__;
  let mounted: ReactTestRenderer.ReactTestRenderer | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = originalDev;
    useAppStore.setState({
      backendUrl: "http://10.0.2.2:3000",
      deviceId: "dev-1",
      deviceToken: "tok-1",
    });
  });

  afterEach(async () => {
    if (mounted) {
      await act(async () => {
        mounted!.unmount();
      });
      mounted = null;
    }
  });

  afterAll(() => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = originalDev;
  });

  it("unlocks settings on ok", async () => {
    (adminPinLib.verifyAdminPin as jest.Mock).mockResolvedValue("ok");
    const onUnlock = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PinSheet onUnlock={onUnlock} onClose={jest.fn()} />
        </SafeAreaProvider>,
      );
      mounted = tree;
    });

    await act(async () => {
      tree.root.findByType(CodeInput).props.onChange("1234");
      await Promise.resolve();
    });

    expect(adminPinLib.verifyAdminPin).toHaveBeenCalledWith("1234", {
      backendUrl: "http://10.0.2.2:3000",
      deviceId: "dev-1",
      deviceToken: "tok-1",
    });
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it("unlocks settings when device token is revoked so staff can re-pair [MOB-13]", async () => {
    (adminPinLib.verifyAdminPin as jest.Mock).mockResolvedValue("revoked");
    const onUnlock = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PinSheet onUnlock={onUnlock} onClose={jest.fn()} />
        </SafeAreaProvider>,
      );
      mounted = tree;
    });

    await act(async () => {
      tree.root.findByType(CodeInput).props.onChange("0000");
      await Promise.resolve();
    });

    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it("shows Wrong PIN and clears input on invalid", async () => {
    (adminPinLib.verifyAdminPin as jest.Mock).mockResolvedValue("invalid");
    const onUnlock = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PinSheet onUnlock={onUnlock} onClose={jest.fn()} />
        </SafeAreaProvider>,
      );
      mounted = tree;
    });

    await act(async () => {
      tree.root.findByType(CodeInput).props.onChange("9999");
      await Promise.resolve();
    });

    expect(onUnlock).not.toHaveBeenCalled();
    expect(tree.root.findByType(CodeInput).props.value).toBe("");
    expect(textsOf(tree)).toContain("Wrong PIN.");
  });

  it("shows unset and unavailable messages outside __DEV__", async () => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
    (adminPinLib.verifyAdminPin as jest.Mock)
      .mockResolvedValueOnce("unset")
      .mockResolvedValueOnce("unavailable");
    const onUnlock = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <PinSheet onUnlock={onUnlock} onClose={jest.fn()} />
        </SafeAreaProvider>,
      );
      mounted = tree;
    });

    await act(async () => {
      tree.root.findByType(CodeInput).props.onChange("1234");
      await Promise.resolve();
    });
    expect(onUnlock).not.toHaveBeenCalled();
    expect(textsOf(tree)).toContain(
      "No PIN is set. An owner can set one in Settings > Devices.",
    );

    await act(async () => {
      tree.root.findByType(CodeInput).props.onChange("1234");
      await Promise.resolve();
    });
    expect(onUnlock).not.toHaveBeenCalled();
    expect(textsOf(tree)).toContain(
      "Couldn't reach the POS to check the PIN. Try again.",
    );
  });
});
