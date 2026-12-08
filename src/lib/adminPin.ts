export type PinCheck = "ok" | "invalid" | "revoked" | "unset" | "unavailable";

export const PIN_LENGTH = 4;

/**
 * Checks the settings PIN against the one an owner set in the admin panel
 * (Settings > Devices). The PIN never lives on the device.
 *
 *   POST {backendUrl}/api/v1/config/devices/:deviceId/verify-pin
 *   Authorization: Bearer <deviceToken>      body: { pin }
 *   200 { valid: boolean, configured: boolean }
 *   429 after 5 wrong guesses (per device, 15 minute window)
 *
 * "revoked" means the server rejected the device token itself (401), e.g. the
 * device was deleted or revoked. "unset" means no PIN has been configured yet;
 * "unavailable" covers every transport or server failure, including rate limits.
 */
export async function verifyAdminPin(
  pin: string,
  auth: { backendUrl?: string; deviceId?: string; deviceToken?: string },
): Promise<PinCheck> {
  const { backendUrl, deviceId, deviceToken } = auth;
  if (!backendUrl || !deviceId || !deviceToken) return "unavailable";
  try {
    const response = await fetch(
      `${backendUrl}/api/v1/config/devices/${deviceId}/verify-pin`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${deviceToken}`,
        },
        body: JSON.stringify({ pin }),
      },
    );
    if (response.status === 401) return "revoked";
    if (response.status === 403) return "invalid";
    if (!response.ok) return "unavailable";
    const body: { valid?: boolean; configured?: boolean } =
      await response.json();
    if (body.configured === false) return "unset";
    return body.valid ? "ok" : "invalid";
  } catch {
    return "unavailable";
  }
}
