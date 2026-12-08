import { useState, useRef, type ComponentRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Button,
  ScrollView,
  Switch,
} from "react-native";
import { useToast } from "react-native-toast-notifications";
import { useAppStore } from "../store/useAppStore.ts";
import { type IConfigDevice } from "@tessellatepos/sdk";
import { getUniqueId } from "react-native-device-info";
import {
  showMockReaderUI,
  hideMockReaderUI,
} from "mobile-payments-sdk-react-native";

export default function ManualConfigScreen({}: any) {
  const {
    backendUrl,
    setBackendUrl,
    setFrontendUrl,
    setDeviceId,
    setDeviceToken,
    mockReaderEnabled,
    setMockReaderEnabled,
  } = useAppStore();
  const [stateBackendURL, setStateStateBackendURL] = useState(
    backendUrl || "https://backend.local",
  );
  const [otp, setOtp] = useState("");
  const toast = useToast();
  const hiddenInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const MAX_LENGTH = 8;

  const handleChange = (text: string) => {
    const filtered = text.replace(/[^a-zA-Z0-9]/g, "").slice(0, MAX_LENGTH);
    setOtp(filtered.toUpperCase());
  };

  const testConnection = async () => {
    try {
      const response = await fetch(`${stateBackendURL}/`);
      return response.ok;
    } catch (error) {
      console.error("Connection test failed:", error);
      return false;
    }
  };

  const getFrontend = async () => {
    try {
      const frontendURL = await fetch(`${stateBackendURL}/frontend`);
      if (frontendURL) {
        const response: { url: string } = await frontendURL.json();
        setFrontendUrl(response.url);
      }
    } catch (error) {
      console.error("Failed to fetch frontend URL:", error);
    }
  };

  const tryPairDevice = async () => {
    const config: Partial<IConfigDevice> = {
      deviceHardwareId: await getUniqueId(),
      deviceType: "MOBILE_READER",
    };

    try {
      const response = await fetch(
        `${stateBackendURL}/api/v1/config/devices/pair-device/${otp}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(config),
        },
      );

      if (response.ok) {
        const data: IConfigDevice & { token: string } = await response.json();
        setDeviceId(data.id);
        setDeviceToken(data.token);
        toast.show("Device paired successfully!", {
          type: "success",
          placement: "top",
        });
      } else {
        const body: { message?: string } = await response
          .json()
          .catch(() => ({}));
        toast.show(
          `Pairing failed (${response.status}): ${body.message ?? "check the code and try again."}`,
          { type: "warning", placement: "top" },
        );
      }
    } catch (error) {
      console.error("Device pairing failed:", error);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.sectionTitle}>Server Configuration</Text>
      <Text style={styles.label}>Server URL</Text>
      <TextInput
        style={styles.input}
        value={stateBackendURL}
        onChangeText={setStateStateBackendURL}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://backend.local"
      />

      <Button
        title={`Test Connection`}
        onPress={async () => {
          const result = await testConnection();
          if (result) {
            toast.show("Connection successful!", {
              type: "success",
              placement: "center",
            });
            setBackendUrl(stateBackendURL);
            await getFrontend();
          } else {
            toast.show("Connection failed!", {
              type: "error",
              placement: "center",
            });
          }
        }}
      />

      {/* Hidden TextInput that actually receives keyboard input */}
      <TextInput
        ref={hiddenInputRef}
        value={otp}
        onChangeText={handleChange}
        maxLength={MAX_LENGTH}
        autoFocus={false}
        autoCorrect={false}
        autoCapitalize="characters"
        keyboardType="default"
        style={styles.hiddenInput}
        accessible={false}
      />

      <View style={styles.otpWrapper}>
        <View style={styles.otpContainer}>
          <Text style={styles.instruction}>
            Enter the 8-character pairing code from your POS Dashboard
          </Text>
          <View style={styles.slotsRow}>
            {Array.from({ length: MAX_LENGTH }).map((_, index) => {
              const char = otp[index] ?? "";
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.slot}
                  activeOpacity={0.7}
                  accessible
                  accessibilityRole="button"
                  onPress={() => hiddenInputRef.current?.focus()}
                >
                  <Text style={styles.slotText}>{char || " "}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Button title={`Pair Device`} onPress={() => tryPairDevice()} />
        </View>
      </View>

      <View style={styles.divider} />

      <Text style={styles.sectionTitle}>Square Payments</Text>

      <View style={styles.divider} />

      <Text style={styles.sectionTitle}>Mock Reader (Testing)</Text>
      <View style={styles.toggleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleLabel}>Enable Mock Reader UI</Text>
        </View>
        <Switch
          value={mockReaderEnabled}
          onValueChange={async (value) => {
            setMockReaderEnabled(value);
            try {
              if (value) {
                await showMockReaderUI();
                toast.show("Mock reader enabled.", {
                  type: "success",
                  placement: "top",
                });
              } else {
                await hideMockReaderUI();
                toast.show("Mock reader disabled.", {
                  type: "warning",
                  placement: "top",
                });
              }
            } catch (err) {
              console.error("Mock reader toggle failed", err);
              setMockReaderEnabled(!value); // roll back
            }
          }}
        />
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff" },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 16,
    marginBottom: 8,
    color: "#333",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 4,
  },
  label: { fontWeight: "bold", marginTop: 15, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 10,
    borderRadius: 5,
    marginBottom: 5,
  },
  hiddenInput: {
    height: 0,
    width: 0,
    opacity: 0,
    position: "absolute",
  },
  otpWrapper: { padding: 10, alignItems: "center", justifyContent: "center" },
  otpContainer: {
    borderWidth: 2,
    borderRadius: 10,
    alignItems: "center",
    padding: 12,
    maxWidth: 700,
    minWidth: 300,
  },
  instruction: { fontWeight: "600", marginBottom: 8, textAlign: "center" },
  slotsRow: {
    minHeight: 100,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6 as any,
  },
  slot: {
    backgroundColor: "#909090",
    padding: 8,
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: "#000",
    borderRadius: 5,
    minWidth: 50,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  slotText: { fontSize: 30 },
  separator: {
    fontWeight: "900",
    marginHorizontal: 10,
    fontSize: 28,
    textAlignVertical: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#eee",
    marginVertical: 20,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  toggleDescription: {
    fontSize: 13,
    color: "#888",
    lineHeight: 18,
  },
});
