/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import {
	SafeAreaProvider,
	useSafeAreaInsets,
} from 'react-native-safe-area-context';
import POSWebView from './components/POSWebView.tsx';
import { createStaticNavigation, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PermissionsScreen from "./screens/PermissionsScreen.tsx";
import ManualConfigScreen from "./screens/ManualConfigScreen.tsx";
import {ConfigProvider} from "./context/ConfigContext.tsx";
import HandlePayment from "./screens/HandlePayment.tsx";

const Stack = createNativeStackNavigator({
	screens: {
		POSWebView: POSWebView,
		ManualConfig: ManualConfigScreen,
		Permissions: PermissionsScreen,
		Payment: HandlePayment,
	},
});

const Nav = createStaticNavigation(Stack);

function App() {
	const isDarkMode = useColorScheme() === 'dark';

	return (
		<SafeAreaProvider>
			<ConfigProvider>
				<StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
				<AppContent />
			</ConfigProvider>
		</SafeAreaProvider>
	);
}

function AppContent() {
	const safeAreaInsets = useSafeAreaInsets();
	return (
		<>
			<Nav />
		</>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
});

export default App;
