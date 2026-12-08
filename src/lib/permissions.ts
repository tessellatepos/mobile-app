import { Platform } from "react-native";
import {
  check,
  checkMultiple,
  PERMISSIONS,
  request,
  requestMultiple,
  RESULTS,
  type Permission,
} from "react-native-permissions";

export type PermissionKind = "bluetooth" | "location" | "phone";

export type PermissionState = Record<PermissionKind, boolean>;

/** Permissions each kind needs on this platform; empty means not applicable. */
function permissionsFor(kind: PermissionKind): Permission[] {
  const { ANDROID, IOS } = PERMISSIONS;
  const map: Record<PermissionKind, Permission[]> =
    Platform.OS === "android"
      ? {
          bluetooth: [ANDROID.BLUETOOTH_CONNECT, ANDROID.BLUETOOTH_SCAN],
          location: [ANDROID.ACCESS_FINE_LOCATION],
          phone: [ANDROID.READ_PHONE_STATE],
        }
      : {
          bluetooth: [IOS.BLUETOOTH],
          location: [IOS.LOCATION_WHEN_IN_USE],
          phone: [],
        };
  return map[kind];
}

/** Kinds worth showing to the user on this platform. */
export function relevantPermissions(): PermissionKind[] {
  return Platform.OS === "android"
    ? ["bluetooth", "location", "phone"]
    : ["bluetooth", "location"];
}

export async function readPermissions(): Promise<PermissionState> {
  const state: PermissionState = {
    bluetooth: false,
    location: false,
    phone: false,
  };
  for (const kind of relevantPermissions()) {
    const perms = permissionsFor(kind);
    const statuses = await checkMultiple(perms);
    state[kind] = perms.every((p) => statuses[p] === RESULTS.GRANTED);
  }
  // iOS location may have been granted as "always", which also satisfies us.
  if (Platform.OS === "ios" && !state.location) {
    state.location =
      (await check(PERMISSIONS.IOS.LOCATION_ALWAYS)) === RESULTS.GRANTED;
  }
  return state;
}

export async function requestPermissionKind(
  kind: PermissionKind,
): Promise<void> {
  const perms = permissionsFor(kind);
  if (perms.length === 1) await request(perms[0]);
  else if (perms.length > 1) await requestMultiple(perms);
}
