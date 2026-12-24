import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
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
      <Text style={[styles.sectionTitle, { color: t.mutedForeground }]}>
        {title}
      </Text>
      <View style={[styles.sectionBody, { borderColor: t.border }]}>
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
      style={[
        styles.row,
        last ? styles.rowLast : styles.rowBorder,
        { borderBottomColor: t.border },
      ]}
    >
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: t.foreground }]}>{label}</Text>
        {detail ? (
          <Text style={[styles.rowDetail, { color: t.mutedForeground }]}>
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
    <Text accessibilityLiveRegion="polite" style={[styles.notice, { color }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  sectionBody: {
    borderWidth: 1,
    borderRadius: radius,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 56,
  },
  rowBorder: { borderBottomWidth: 1 },
  rowLast: { borderBottomWidth: 0 },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16 },
  rowDetail: { fontSize: 13 },
  notice: { fontSize: 14 },
});
