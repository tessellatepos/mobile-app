import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAppStore, useStoreHydrated } from "./store/useAppStore.ts";
import { useTheme } from "./theme.ts";
import Onboarding from "./screens/Onboarding.tsx";
import Till from "./screens/Till.tsx";

function Root() {
  const t = useTheme();
  const hydrated = useStoreHydrated();
  const ready = useAppStore(
    (s) => !!s.deviceId && !!s.deviceToken && s.onboarded,
  );

  if (!hydrated) {
    return <View style={[styles.loading, { backgroundColor: t.background }]} />;
  }
  return ready ? <Till /> : <Onboarding />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1 },
});
