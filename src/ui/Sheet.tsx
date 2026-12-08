import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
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
        style={{ flex: 1, backgroundColor: t.backdrop }}
      />
      <View
        style={{
          maxHeight: "88%",
          backgroundColor: t.card,
          borderTopLeftRadius: radius * 2,
          borderTopRightRadius: radius * 2,
          paddingBottom: insets.bottom + spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            padding: spacing.md,
            paddingBottom: spacing.sm,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              flex: 1,
              color: t.foreground,
              fontSize: 20,
              fontWeight: "700",
            }}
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
              <Text style={{ color: t.mutedForeground, fontSize: 16 }}>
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
