import { Platform } from "react-native";
import {
  check,
  checkMultiple,
  PERMISSIONS,
  request,
  requestMultiple,
  RESULTS,
} from "react-native-permissions";
import {
  readPermissions,
  relevantPermissions,
  requestPermissionKind,
} from "../src/lib/permissions.ts";

describe("permissions", () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: originalOS, writable: true });
    jest.clearAllMocks();
  });

  it("returns bluetooth, location, phone on Android and bluetooth, location on iOS", () => {
    Object.defineProperty(Platform, "OS", { value: "android", writable: true });
    expect(relevantPermissions()).toEqual(["bluetooth", "location", "phone"]);

    Object.defineProperty(Platform, "OS", { value: "ios", writable: true });
    expect(relevantPermissions()).toEqual(["bluetooth", "location"]);
  });

  it("reads Android permissions and requires both bluetooth permissions", async () => {
    Object.defineProperty(Platform, "OS", { value: "android", writable: true });
    (checkMultiple as jest.Mock)
      .mockResolvedValueOnce({
        [PERMISSIONS.ANDROID.BLUETOOTH_CONNECT]: RESULTS.GRANTED,
        [PERMISSIONS.ANDROID.BLUETOOTH_SCAN]: RESULTS.DENIED,
      })
      .mockResolvedValueOnce({
        [PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION]: RESULTS.GRANTED,
      })
      .mockResolvedValueOnce({
        [PERMISSIONS.ANDROID.READ_PHONE_STATE]: RESULTS.GRANTED,
      });

    await expect(readPermissions()).resolves.toEqual({
      bluetooth: false,
      location: true,
      phone: true,
    });
  });

  it("falls back to LOCATION_ALWAYS on iOS when WHEN_IN_USE is not granted", async () => {
    Object.defineProperty(Platform, "OS", { value: "ios", writable: true });
    (checkMultiple as jest.Mock)
      .mockResolvedValueOnce({
        [PERMISSIONS.IOS.BLUETOOTH]: RESULTS.GRANTED,
      })
      .mockResolvedValueOnce({
        [PERMISSIONS.IOS.LOCATION_WHEN_IN_USE]: RESULTS.DENIED,
      });
    (check as jest.Mock).mockResolvedValueOnce(RESULTS.GRANTED);

    await expect(readPermissions()).resolves.toEqual({
      bluetooth: true,
      location: true,
      phone: false,
    });
    expect(check).toHaveBeenCalledWith(PERMISSIONS.IOS.LOCATION_ALWAYS);
  });

  it("uses requestMultiple for bluetooth and request for single permissions on Android", async () => {
    Object.defineProperty(Platform, "OS", { value: "android", writable: true });

    await requestPermissionKind("bluetooth");
    expect(requestMultiple).toHaveBeenCalledWith([
      PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
      PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
    ]);

    await requestPermissionKind("location");
    expect(request).toHaveBeenCalledWith(
      PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
    );

    await requestPermissionKind("phone");
    expect(request).toHaveBeenCalledWith(PERMISSIONS.ANDROID.READ_PHONE_STATE);
  });
});
