import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing, useTheme } from "../theme.ts";

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** When false the backdrop and the close button are inert (mid-payment). */
  dismissible?: boolean;
  children: ReactNode;
};

/** Bottom sheet over whatever is underneath; the till stays visible behind. */
export default function Sheet({
  visible,
  title,
  onClose,
  dismissible = true,
  children,
}: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={dismissible ? onClose : undefined}
      supportedOrientations={["portrait", "landscape"]}
    >
      <Pressable
        accessibilityLabel="Close"
        onPress={dismissible ? onClose : undefined}
        style={[styles.backdrop, { backgroundColor: t.backdrop }]}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: t.card,
            paddingBottom: insets.bottom + spacing.md,
          },
        ]}
      >
        <View style={styles.header}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: t.foreground }]}
          >
            {title}
          </Text>
          {dismissible && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={onClose}
            >
              <Text style={[styles.closeText, { color: t.mutedForeground }]}>
                Done
              </Text>
            </Pressable>
          )}
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: spacing.md,
            paddingTop: spacing.sm,
            gap: spacing.md,
          }}
        >
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: radius * 2,
    borderTopRightRadius: radius * 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1, fontSize: 20, fontWeight: "700" },
  closeText: { fontSize: 16 },
});
