import { SafeAreaProvider } from "react-native-safe-area-context";
import POSWebView from "./components/POSWebView.tsx";
import { createStaticNavigation } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import PermissionsScreen from "./screens/PermissionsScreen.tsx";
import ManualConfigScreen from "./screens/ManualConfigScreen.tsx";
import HandlePayment from "./screens/HandlePayment.tsx";
import { ToastProvider } from "react-native-toast-notifications";

const Stack = createNativeStackNavigator({
  screens: {
    POSWebView: POSWebView,
    ManualConfig: ManualConfigScreen,
    Permissions: PermissionsScreen,
    Payment: HandlePayment,
  },
  options: {
    headerShown: false,
  },
  screenOptions: {
    headerShown: false,
  },
});

const Nav = createStaticNavigation(Stack);

function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        {/*<StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />*/}
        <AppContent />
      </ToastProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  return (
    <>
      <Nav />
    </>
  );
}

export default App;
