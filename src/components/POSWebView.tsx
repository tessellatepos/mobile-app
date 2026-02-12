import WebView from "react-native-webview";
import {useNavigation} from "@react-navigation/native";
import {Button, Platform, View} from "react-native";

export default function POSWebView() {
    const navigation = useNavigation();

    const url = Platform.OS === 'android'
        ? 'http://10.0.2.2:5173/storefront'
        : 'http://localhost:5173/storefront';
    return (
        <View style={{flex: 1}}>
            <WebView
                source={{ uri: "http://10.0.2.2:5173/storefront" }}
                style={{ flex: 1 }}
            />
            <Button
                title="Permissions"
                // @ts-ignore
                onPress={() => navigation.navigate('Permissions')}
            />
            <Button
                title="Settings"
                // @ts-ignore
                onPress={() => navigation.navigate('ManualConfig')}
            />
        </View>
    )
}