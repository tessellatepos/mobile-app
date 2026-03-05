import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Button,
  Alert,
} from "react-native";
import { useToast } from "react-native-toast-notifications";
import { useAppStore } from "../store/useAppStore.ts";
import { IConfigDevice } from "@tessellatepos/common/src/types/database.ts";
import { getUniqueId } from "react-native-device-info";

export default function ManualConfigScreen({ navigation }: any) {
  const { backendUrl, setBackendUrl, setFrontendUrl, setDeviceId } =
    useAppStore();
  const [stateBackendURL, setStateStateBackendURL] = useState(
    backendUrl || "https://your-server.com",
  );
  const [otp, setOtp] = useState("");
  const toast = useToast();
  const hiddenInputRef = useRef<TextInput | null>(null);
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
      const frontendURL = await fetch(`${backendUrl}/frontend`);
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
      device_hardware_id: await getUniqueId(),
    };

    try {
      const response = await fetch(
        `${backendUrl}/api/v1/config/devices/pair-device/${otp}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(config),
        },
      );

      if (response.ok) {
        const data: IConfigDevice = await response.json();
        setDeviceId(data.id);
        toast.show("Device paired successfully!", {
          type: "success",
          placement: "top",
        });
      } else {
        toast.show("Pairing failed! Please check the code and try again.", {
          type: "warning",
          placement: "top",
        });
      }
    } catch (error) {
      console.error("Device pairing failed:", error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Server URL</Text>
      <TextInput
        style={styles.input}
        value={stateBackendURL}
        onChangeText={setStateStateBackendURL}
        placeholder="sq0idp-..."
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
        keyboardType="default" // allow letters and numbers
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff" },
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
});
