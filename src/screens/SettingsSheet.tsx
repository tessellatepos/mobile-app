import { useState } from "react";
import { Alert, StyleSheet, Switch, TextInput, View } from "react-native";
import { getBuildNumber, getVersion } from "react-native-device-info";
import Sheet from "../ui/Sheet.tsx";
import Button from "../ui/Button.tsx";
import { Notice, Row, Section } from "../ui/Layout.tsx";
import { radius, spacing, useTheme } from "../theme.ts";
import { useAppStore } from "../store/useAppStore.ts";
import { fetchFrontendUrl, testConnection } from "../lib/pairing.ts";
import PermissionRows from "./PermissionRows.tsx";

/** Everything configurable on this device, in one place: Device, Card reader, About. */
export default function SettingsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const {
    deviceId,
    backendUrl,
    mockReaderEnabled,
    setServer,
    setMockReaderEnabled,
    unpair,
  } = useAppStore();
  const [url, setUrl] = useState(backendUrl ?? "");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const test = async () => {
    setTesting(true);
    setResult(null);
    const target = url.trim().replace(/\/+$/, "");
    if (await testConnection(target)) {
      setServer(target, await fetchFrontendUrl(target));
      setResult({ ok: true, text: "Connected. Server saved." });
    } else {
      setResult({ ok: false, text: "Couldn't reach that server." });
    }
    setTesting(false);
  };

  const confirmUnpair = () =>
    Alert.alert(
      "Unpair this device?",
      "It will stop taking payments until it's paired again with a new code.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unpair",
          style: "destructive",
          onPress: () => {
            unpair();
            onClose();
          },
        },
      ],
    );

  return (
    <Sheet visible title="Settings" onClose={onClose}>
      <Section title="Device">
        <Row
          label="Paired"
          detail={deviceId ? `ID ${deviceId}` : "Not paired"}
          last
          trailing={
            <Button
              label="Unpair"
              variant="destructive"
              onPress={confirmUnpair}
            />
          }
        />
      </Section>

      <Section title="Server">
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <TextInput
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://backend.local"
            placeholderTextColor={t.mutedForeground}
            style={[
              styles.input,
              {
                color: t.foreground,
                borderColor: t.border,
              },
            ]}
          />
          {result && (
            <Notice tone={result.ok ? "success" : "error"}>
              {result.text}
            </Notice>
          )}
          <Button
            label="Test connection"
            variant="secondary"
            loading={testing}
            disabled={!url.trim()}
            onPress={() => {
              void test();
            }}
          />
        </View>
      </Section>

      <Section title="Card reader">
        <PermissionRows />
        {__DEV__ && (
          <Row
            label="Mock reader"
            detail="Simulate card taps in the Square sandbox."
            last
            trailing={
              <Switch
                value={mockReaderEnabled}
                onValueChange={setMockReaderEnabled}
              />
            }
          />
        )}
      </Section>

      <Section title="About">
        <Row
          label="Version"
          detail={`${getVersion()} (${getBuildNumber()})`}
          last
        />
      </Section>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: radius,
    padding: spacing.md,
    fontSize: 16,
  },
});
