import { verifyAdminPin } from "../src/lib/adminPin.ts";

const auth = {
  backendUrl: "http://10.0.2.2:3000",
  deviceId: "dev-1",
  deviceToken: "tok-1",
};

describe("verifyAdminPin", () => {
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
    jest.clearAllMocks();
  });

  it("returns unavailable when any auth field is missing", async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      verifyAdminPin("1234", { ...auth, backendUrl: undefined }),
    ).resolves.toBe("unavailable");
    await expect(
      verifyAdminPin("1234", { ...auth, deviceId: undefined }),
    ).resolves.toBe("unavailable");
    await expect(
      verifyAdminPin("1234", { ...auth, deviceToken: undefined }),
    ).resolves.toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns ok when backend reports valid and configured", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ valid: true, configured: true }),
    })) as unknown as typeof fetch;

    await expect(verifyAdminPin("1234", auth)).resolves.toBe("ok");
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://10.0.2.2:3000/api/v1/config/devices/dev-1/verify-pin",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer tok-1",
        },
        body: JSON.stringify({ pin: "1234" }),
      },
    );
  });

  it("returns invalid when PIN does not match or server responds 403", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ valid: false, configured: true }),
    })) as unknown as typeof fetch;
    await expect(verifyAdminPin("0000", auth)).resolves.toBe("invalid");

    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 403,
    })) as unknown as typeof fetch;
    await expect(verifyAdminPin("0000", auth)).resolves.toBe("invalid");
  });

  it("returns revoked on 401", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
    })) as unknown as typeof fetch;

    await expect(verifyAdminPin("1234", auth)).resolves.toBe("revoked");
  });

  it("returns unset when backend reports configured: false", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ valid: false, configured: false }),
    })) as unknown as typeof fetch;

    await expect(verifyAdminPin("1234", auth)).resolves.toBe("unset");
  });

  it("returns unavailable on 429, 500, or network error", async () => {
    for (const status of [429, 500]) {
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status,
      })) as unknown as typeof fetch;
      await expect(verifyAdminPin("1234", auth)).resolves.toBe("unavailable");
    }

    globalThis.fetch = jest.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    await expect(verifyAdminPin("1234", auth)).resolves.toBe("unavailable");
  });
});
