import { useRef, type ComponentRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { radius, useTheme } from "../theme.ts";

type Props = {
  value: string;
  onChange: (value: string) => void;
  length: number;
  /** Digits only, with a numeric keyboard (PINs). Otherwise A-Z / 0-9 (pairing codes). */
  numeric?: boolean;
  /** Show dots instead of the characters. */
  secure?: boolean;
  autoFocus?: boolean;
};

/** Fixed-length code entry: one hidden input drives a row of visible slots. */
export default function CodeInput({
  value,
  onChange,
  length,
  numeric = false,
  secure = false,
  autoFocus = false,
}: Props) {
  const t = useTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const handleChange = (text: string) => {
    const pattern = numeric ? /[^0-9]/g : /[^a-zA-Z0-9]/g;
    const cleaned = text.replace(pattern, "").slice(0, length);
    onChange(numeric ? cleaned : cleaned.toUpperCase());
  };

  return (
    <Pressable onPress={() => inputRef.current?.focus()}>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        keyboardType={numeric ? "number-pad" : "default"}
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={autoFocus}
        maxLength={length}
        style={{ position: "absolute", opacity: 0, height: 1, width: 1 }}
      />
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
        {Array.from({ length }, (_, i) => {
          const char = value[i];
          const active = i === Math.min(value.length, length - 1);
          return (
            <View
              key={i}
              style={{
                width: numeric ? 48 : 36,
                height: 56,
                borderRadius: radius,
                borderWidth: active ? 2 : 1,
                borderColor: active ? t.primary : t.border,
                backgroundColor: t.muted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: t.foreground, fontSize: 24 }}>
                {char ? (secure ? "•" : char) : ""}
              </Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}
