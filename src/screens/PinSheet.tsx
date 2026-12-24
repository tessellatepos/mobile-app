import { useState } from "react";
import Sheet from "../ui/Sheet.tsx";
import Button from "../ui/Button.tsx";
import CodeInput from "../ui/CodeInput.tsx";
import { Notice } from "../ui/Layout.tsx";
import { useAppStore } from "../store/useAppStore.ts";
import { PIN_LENGTH, verifyAdminPin } from "../lib/adminPin.ts";

type Props = { onUnlock: () => void; onClose: () => void };

/** Gate in front of Settings; the PIN is the one set in the admin panel. */
export default function PinSheet({ onUnlock, onClose }: Props) {
  const { backendUrl, deviceId, deviceToken } = useAppStore();
  const [pin, setPin] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const submit = async (value: string) => {
    setChecking(true);
    setError("");
    const result = await verifyAdminPin(value, {
      backendUrl,
      deviceId,
      deviceToken,
    });
    setChecking(false);
    if (result === "ok" || result === "revoked") return onUnlock();
    setPin("");
    if (result === "invalid") {
      setError("Wrong PIN.");
    } else if (__DEV__) {
      // Don't lock developers out of a backend with no PIN (or no endpoint).
      onUnlock();
    } else if (result === "unset") {
      setError("No PIN is set. An owner can set one in Settings > Devices.");
    } else {
      setError("Couldn't reach the POS to check the PIN. Try again.");
    }
  };

  const change = (value: string) => {
    setPin(value);
    if (value.length === PIN_LENGTH && !checking) {
      void submit(value);
    }
  };

  return (
    <Sheet visible title="Enter admin PIN" onClose={onClose}>
      <CodeInput
        value={pin}
        onChange={change}
        length={PIN_LENGTH}
        numeric
        secure
        autoFocus
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        label="Unlock"
        loading={checking}
        disabled={pin.length < PIN_LENGTH}
        onPress={() => {
          void submit(pin);
        }}
      />
    </Sheet>
  );
}
