import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { radius, useTheme } from "../theme.ts";

type Props = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  loading?: boolean;
  disabled?: boolean;
};

export default function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
}: Props) {
  const t = useTheme();
  const palette = {
    primary: { bg: t.primary, fg: t.primaryForeground, border: t.primary },
    secondary: { bg: t.muted, fg: t.foreground, border: t.border },
    ghost: { bg: "transparent", fg: t.foreground, border: "transparent" },
    destructive: { bg: "transparent", fg: t.destructive, border: t.border },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        borderRadius: radius,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.bg,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
        opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: "600" },
});
