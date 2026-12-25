import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "../ui/Button.tsx";
import CodeInput from "../ui/CodeInput.tsx";
import { Notice, Section } from "../ui/Layout.tsx";
import { radius, spacing, useTheme } from "../theme.ts";
import { useAppStore } from "../store/useAppStore.ts";
import {
  fetchFrontendUrl,
  pairDevice,
  testConnection,
} from "../lib/pairing.ts";
import PermissionRows from "./PermissionRows.tsx";

const CODE_LENGTH = 8;

/**
 * First-run walkthrough: connect to the server, pair with the code shown in
 * the admin panel, grant reader permissions. The step follows from what's
 * already stored, so an interrupted setup resumes where it stopped.
 */
export default function Onboarding() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { backendUrl, deviceToken, setServer, setPaired, setOnboarded } =
    useAppStore();
  const step = !backendUrl ? 1 : !deviceToken ? 2 : 3;

  const [url, setUrl] = useState("https://backend.local");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = async () => {
    setBusy(true);
    setError("");
    const target = url.trim().replace(/\/+$/, "");
    if (await testConnection(target)) {
      setServer(target, await fetchFrontendUrl(target));
    } else {
      setError("Couldn't reach that server.");
    }
    setBusy(false);
  };

  const pair = async () => {
    if (!backendUrl) return;
    setBusy(true);
    setError("");
    const result = await pairDevice(backendUrl, code);
    if (result.ok) setPaired(result.deviceId, result.token);
    else setError(result.message);
    setBusy(false);
  };

  const heading = [
    "",
    "Connect to your POS",
    "Pair this device",
    "Set up the card reader",
  ][step];
  const body = [
    "",
    "Enter the address of your Tessellate server.",
    "Enter the pairing code shown in the admin panel under Devices.",
    "Allow these so the app can talk to the reader.",
  ][step];

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: t.background }]}
      contentContainerStyle={{
        padding: spacing.lg,
        paddingTop: insets.top + spacing.xl,
        paddingBottom: insets.bottom + spacing.xl,
        gap: spacing.lg,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ gap: spacing.sm }}>
        <Text style={[styles.step, { color: t.mutedForeground }]}>
          Step {step} of 3
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: t.foreground }]}
        >
          {heading}
        </Text>
        <Text style={[styles.body, { color: t.mutedForeground }]}>{body}</Text>
      </View>

      {step === 1 && (
        <>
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
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button
            label="Connect"
            loading={busy}
            disabled={!url.trim()}
            onPress={() => {
              void connect();
            }}
          />
        </>
      )}

      {step === 2 && (
        <>
          <CodeInput value={code} onChange={setCode} length={CODE_LENGTH} />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button
            label="Pair device"
            loading={busy}
            disabled={code.length < CODE_LENGTH}
            onPress={() => {
              void pair();
            }}
          />
        </>
      )}

      {step === 3 && (
        <>
          <Section title="Permissions">
            <PermissionRows />
          </Section>
          <Button label="Finish" onPress={() => setOnboarded(true)} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  step: { fontSize: 13 },
  heading: { fontSize: 28, fontWeight: "700" },
  body: { fontSize: 16 },
  input: {
    borderWidth: 1,
    borderRadius: radius,
    padding: spacing.md,
    fontSize: 16,
  },
});
