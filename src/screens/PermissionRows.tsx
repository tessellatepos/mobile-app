import { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, Text } from "react-native";
import { Row } from "../ui/Layout.tsx";
import Button from "../ui/Button.tsx";
import { useTheme } from "../theme.ts";
import {
  readPermissions,
  relevantPermissions,
  requestPermissionKind,
  type PermissionKind,
  type PermissionState,
} from "../lib/permissions.ts";

const COPY: Record<PermissionKind, { label: string; detail: string }> = {
  bluetooth: {
    label: "Bluetooth",
    detail: "Needed to connect to the card reader.",
  },
  location: {
    label: "Location",
    detail: "Required by Square to take payments.",
  },
  phone: {
    label: "Phone state",
    detail: "Required by the Square SDK on Android.",
  },
};

/**
 * Permission status with an inline "Allow" action. Re-reads when the app
 * returns to the foreground, so a trip to system Settings is picked up.
 * Rendered inside a Section by both Settings and Onboarding.
 */
export default function PermissionRows({
  onChange,
}: {
  onChange?: (state: PermissionState) => void;
}) {
  const t = useTheme();
  const [state, setState] = useState<PermissionState | null>(null);
  const kinds = relevantPermissions();

  const refresh = useCallback(async () => {
    const next = await readPermissions();
    setState(next);
    onChange?.(next);
  }, [onChange]);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  return (
    <>
      {kinds.map((kind, i) => (
        <Row
          key={kind}
          label={COPY[kind].label}
          detail={COPY[kind].detail}
          last={i === kinds.length - 1}
          trailing={
            state?.[kind] ? (
              <Text style={[styles.allowed, { color: t.success }]}>
                Allowed
              </Text>
            ) : (
              <Button
                label="Allow"
                variant="secondary"
                onPress={() => {
                  void requestPermissionKind(kind).then(refresh);
                }}
              />
            )
          }
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  allowed: { fontWeight: "600" },
});
