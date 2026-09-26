import { useNavigation } from "@react-navigation/native";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  Platform,
  Button,
} from "react-native";
import DismissButton from "../components/DismissButton";
import PermissionRow from "../components/PermissionRow";
import {
  getAuthorizationState,
  deauthorize,
  AuthorizationState,
  observeAuthorizationChanges,
  stopObservingAuthorizationChanges,
} from "mobile-payments-sdk-react-native";
import { SetStateAction, useEffect, useState } from "react";
import {
  checkMultiple,
  PERMISSIONS,
  request,
  requestMultiple,
  RESULTS,
} from "react-native-permissions";

export const requestBluetooth = (
  setBluetoothPermissionGranted?: (value: boolean) => void,
) => {
  requestMultiple(
    // @ts-ignore
    Platform.select({
      android: [
        PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
        PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
      ],
      ios: [PERMISSIONS.IOS.BLUETOOTH],
    }),
  ).then((statuses) => {
    console.log(statuses);
    if (Object.values(statuses).some((s) => s === "granted")) {
      setBluetoothPermissionGranted?.(true);
    }
  });
};

const requestLocation = (
  setLocationPermissionGranted?: (value: boolean) => void,
) => {
  request(
    // @ts-ignore
    Platform.select({
      android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
      ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
    }),
  ).then((status) => {
    console.log(status);
    if (status === "granted") {
      setLocationPermissionGranted?.(true);
    }
  });
};

const requestReadPhoneState = (
  setReadPhoneStateGranted?: (value: boolean) => void,
) => {
  request(
    // @ts-ignore
    Platform.select({
      android: PERMISSIONS.ANDROID.READ_PHONE_STATE,
      ios: undefined,
    }),
  ).then((status) => {
    console.log(status);
    if (status === "granted") {
      setReadPhoneStateGranted?.(true);
    }
  });
};

const checkPermissions = (
  // @ts-ignore
  setLocationPermission,
  // @ts-ignore
  setBluetoothPermission,
  // @ts-ignore
  setReadPhoneStateGranted,
) => {
  const permissions = Platform.select({
    android: [
      PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
      PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
      PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
      PERMISSIONS.ANDROID.READ_PHONE_STATE,
    ],
    ios: [
      PERMISSIONS.IOS.BLUETOOTH,
      PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
      PERMISSIONS.IOS.LOCATION_ALWAYS,
    ],
  });
  // @ts-ignore
  checkMultiple(permissions).then((statuses) => {
    if (
      statuses[PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION] === RESULTS.GRANTED ||
      statuses[PERMISSIONS.IOS.LOCATION_WHEN_IN_USE] === RESULTS.GRANTED ||
      statuses[PERMISSIONS.IOS.LOCATION_ALWAYS] === RESULTS.GRANTED
    ) {
      setLocationPermission(true);
    }
    if (
      (statuses[PERMISSIONS.ANDROID.BLUETOOTH_SCAN] === RESULTS.GRANTED &&
        statuses[PERMISSIONS.ANDROID.BLUETOOTH_CONNECT] === RESULTS.GRANTED) ||
      statuses[PERMISSIONS.IOS.BLUETOOTH] === RESULTS.GRANTED
    ) {
      setBluetoothPermission(true);
    }
    if (
      statuses[PERMISSIONS.ANDROID.READ_PHONE_STATE] === RESULTS.GRANTED ||
      Platform.OS === "ios" // This permission is not available on iOS
    ) {
      setReadPhoneStateGranted(true);
    }
  });
};

const observeAuthChanges = async (setIsAuthorized: {
  (value: SetStateAction<boolean>): void;
  (arg0: boolean): void;
}) => {
  observeAuthorizationChanges((newStatus) => {
    if (newStatus === AuthorizationState.NOT_AUTHORIZED) {
      // You can handle deauthorization here calling, for instance, your own authorization method.
      setIsAuthorized(false);
    } else if (newStatus === AuthorizationState.AUTHORIZED) {
      setIsAuthorized(true);
    }
  });
};

const PermissionsView = () => {
  const isIos = Platform.OS === "ios";
  const [locationPermissionGranted, setLocationPermissionGranted] =
    useState(false);
  const [bluetoothPermissionGranted, setBluetoothPermissionGranted] =
    useState(false);
  const [readPhoneStateGranted, setReadPhoneStateGranted] = useState(isIos);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const navigation = useNavigation();

  const handleDeauthorize = async () => {
    await deauthorize();
    console.log("Deauthorization successful. The app is no longer authorized.");
  };

  useEffect(() => {
    // First we fetch the current Authorization state to set the button to the correct state
    const fetchAuthorizationState = async () => {
      let authorizationState = await getAuthorizationState();
      console.log("is authorized is currently " + authorizationState);
      if (authorizationState === AuthorizationState.AUTHORIZED) {
        setIsAuthorized(true);
      } else if (authorizationState === AuthorizationState.NOT_AUTHORIZED) {
        setIsAuthorized(false);
      }
    };
    fetchAuthorizationState();
    // It's recommended you observe authorization changes while using the SDK
    observeAuthChanges(setIsAuthorized);
    checkPermissions(
      setLocationPermissionGranted,
      setBluetoothPermissionGranted,
      setReadPhoneStateGranted,
    );
    return () => {
      // Remember to remove your observer once the component has been removed from the DOM
      stopObservingAuthorizationChanges();
    };
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <DismissButton onDismiss={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Permissions</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scrollView}>
        <PermissionRow
          title={STRINGS.bluetoothTitle}
          description={STRINGS.bluetoothDescription}
          isGranted={bluetoothPermissionGranted}
          onRequest={() => requestBluetooth(setBluetoothPermissionGranted)}
        />
        <PermissionRow
          title={STRINGS.locationTitle}
          description={STRINGS.locationDescription}
          isGranted={locationPermissionGranted}
          onRequest={() => requestLocation(setLocationPermissionGranted)}
        />
        {Platform.OS === "android" && (
          <PermissionRow
            title={STRINGS.readPhoneStateTitle}
            description={STRINGS.readPhoneStateDescription}
            isGranted={readPhoneStateGranted}
            onRequest={() => requestReadPhoneState(setReadPhoneStateGranted)}
          />
        )}
        <Button
          title="Forward to POS"
          // @ts-ignore
          onPress={() => navigation.navigate("POSWebView")}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    justifyContent: "center",
    flex: 1,
    textAlign: "center",
  },
  scrollView: {
    paddingTop: 16,
    paddingLeft: 16,
    paddingRight: 16,
  },
  statusText: {
    fontSize: 14,
    color: "#007D2A",
    fontWeight: "bold",
  },
  statusTextInactive: {
    fontSize: 14,
    color: "#945C25",
    fontWeight: "bold",
  },
});

const STRINGS = {
  bluetoothTitle: "Bluetooth",
  bluetoothDescription:
    "Square uses Bluetooth to connect and communicate with Square devices. \nYou should ask for this permission if you are using readers that connect via Bluetooth.",
  locationTitle: "Location",
  locationDescription:
    "Square uses location to know where transactions take place. This reduces risk and minimizes payment disputes.",
  readPhoneStateTitle: "Read Phone State",
  readPhoneStateDescription:
    "Square needs phone access in order to uniquely identify the devices associated with your account and ensure that unauthorized devices are not able to act on your behalf.",
};

export default PermissionsView;
