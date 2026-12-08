import {
  fetchFrontendUrl,
  pairDevice,
  testConnection,
} from "../src/lib/pairing.ts";

describe("pairing helpers", () => {
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
    jest.clearAllMocks();
  });

  describe("testConnection", () => {
    it("returns true when the server responds 200 OK", async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: true,
      })) as unknown as typeof fetch;

      await expect(testConnection("http://10.0.2.2:3000")).resolves.toBe(true);
      expect(globalThis.fetch).toHaveBeenCalledWith("http://10.0.2.2:3000/");
    });

    it("returns false when the server responds with a non-OK status", async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status: 503,
      })) as unknown as typeof fetch;

      await expect(testConnection("http://10.0.2.2:3000")).resolves.toBe(false);
    });

    it("returns false when fetch throws a network error", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new Error("ECONNREFUSED");
      }) as unknown as typeof fetch;

      await expect(testConnection("http://10.0.2.2:3000")).resolves.toBe(false);
    });
  });

  describe("fetchFrontendUrl", () => {
    it("returns the url the backend reports", async () => {
      globalThis.fetch = jest.fn(async () => ({
        json: async () => ({ url: "http://10.0.0.5:5173" }),
      })) as unknown as typeof fetch;

      await expect(fetchFrontendUrl("http://backend")).resolves.toBe(
        "http://10.0.0.5:5173",
      );
      expect(globalThis.fetch).toHaveBeenCalledWith("http://backend/frontend");
    });

    it("returns undefined when the backend omits url", async () => {
      globalThis.fetch = jest.fn(async () => ({
        json: async () => ({}),
      })) as unknown as typeof fetch;

      await expect(fetchFrontendUrl("http://backend")).resolves.toBeUndefined();
    });

    it("returns undefined when the response is invalid JSON", async () => {
      globalThis.fetch = jest.fn(async () => ({
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      })) as unknown as typeof fetch;

      await expect(fetchFrontendUrl("http://backend")).resolves.toBeUndefined();
    });

    it("returns undefined when the backend is unreachable", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new Error("network down");
      }) as unknown as typeof fetch;

      await expect(fetchFrontendUrl("http://backend")).resolves.toBeUndefined();
    });
  });

  describe("pairDevice", () => {
    it("pairs with PUT and returns deviceId and token on success", async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ id: "dev-123", token: "tok-secret" }),
      })) as unknown as typeof fetch;

      const result = await pairDevice("http://10.0.2.2:3000", "ABCD1234");
      expect(result).toEqual({
        ok: true,
        deviceId: "dev-123",
        token: "tok-secret",
      });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "http://10.0.2.2:3000/api/v1/config/devices/pair-device/ABCD1234",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceHardwareId: "test-device",
            deviceType: "MOBILE_READER",
          }),
        },
      );
    });

    it("surfaces server error message on non-OK response", async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status: 404,
        json: async () => ({ message: "Pairing code not found" }),
      })) as unknown as typeof fetch;

      await expect(
        pairDevice("http://10.0.2.2:3000", "BADCODE1"),
      ).resolves.toEqual({
        ok: false,
        message: "Pairing failed (404): Pairing code not found",
      });
    });

    it("falls back to a generic error message when error body is not JSON", async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error("not json");
        },
      })) as unknown as typeof fetch;

      await expect(
        pairDevice("http://10.0.2.2:3000", "ABCD1234"),
      ).resolves.toEqual({
        ok: false,
        message: "Pairing failed (500): check the code and try again.",
      });
    });

    it("returns an unreachable error when fetch throws", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new Error("network error");
      }) as unknown as typeof fetch;

      await expect(
        pairDevice("http://10.0.2.2:3000", "ABCD1234"),
      ).resolves.toEqual({
        ok: false,
        message: "Couldn't reach the server.",
      });
    });
  });
});
