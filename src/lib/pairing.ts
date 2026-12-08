import { getUniqueId } from "react-native-device-info";
import type { IConfigDevice } from "@tessellatepos/sdk";

export type PairResult =
  | { ok: true; deviceId: string; token: string }
  | { ok: false; message: string };

export async function testConnection(backendUrl: string): Promise<boolean> {
  try {
    return (await fetch(`${backendUrl}/`)).ok;
  } catch {
    return false;
  }
}

/** Where the storefront is served from; undefined if the server won't say. */
export async function fetchFrontendUrl(
  backendUrl: string,
): Promise<string | undefined> {
  try {
    const response = await fetch(`${backendUrl}/frontend`);
    const body: { url?: string } = await response.json();
    return body.url;
  } catch {
    return undefined;
  }
}

export async function pairDevice(
  backendUrl: string,
  code: string,
): Promise<PairResult> {
  const config: Partial<IConfigDevice> = {
    deviceHardwareId: await getUniqueId(),
    deviceType: "MOBILE_READER",
  };
  try {
    const response = await fetch(
      `${backendUrl}/api/v1/config/devices/pair-device/${code}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      },
    );
    if (response.ok) {
      const data: IConfigDevice & { token: string } = await response.json();
      return { ok: true, deviceId: data.id, token: data.token };
    }
    const body: { message?: string } = await response.json().catch(() => ({}));
    return {
      ok: false,
      message: `Pairing failed (${response.status}): ${body.message ?? "check the code and try again."}`,
    };
  } catch {
    return { ok: false, message: "Couldn't reach the server." };
  }
}
