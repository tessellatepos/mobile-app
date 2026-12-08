import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { radius, spacing, useTheme } from "../theme.ts";

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text
        style={{
          color: t.mutedForeground,
          fontSize: 12,
          fontWeight: "600",
          letterSpacing: 0.6,
          textTransform: "uppercase",
        }}
      >
        {title}
      </Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: radius,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** One line inside a Section: label (and optional detail) with a trailing control. */
export function Row({
  label,
  detail,
  trailing,
  last = false,
}: {
  label: string;
  detail?: string;
  trailing?: ReactNode;
  last?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.md,
        minHeight: 56,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: t.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.foreground, fontSize: 16 }}>{label}</Text>
        {detail ? (
          <Text style={{ color: t.mutedForeground, fontSize: 13 }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

/** Inline feedback; replaces toasts, which can't render above a Modal. */
export function Notice({
  tone,
  children,
}: {
  tone: "success" | "error" | "info";
  children: ReactNode;
}) {
  const t = useTheme();
  const color =
    tone === "success"
      ? t.success
      : tone === "error"
        ? t.destructive
        : t.mutedForeground;
  return (
    <Text accessibilityLiveRegion="polite" style={{ color, fontSize: 14 }}>
      {children}
    </Text>
  );
}
