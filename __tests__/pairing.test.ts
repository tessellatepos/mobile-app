import { fetchFrontendUrl } from "../src/lib/pairing.ts";

describe("fetchFrontendUrl", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("returns the url the backend reports", async () => {
    globalThis.fetch = jest.fn(async () => ({
      json: async () => ({ url: "http://10.0.0.5:5173" }),
    })) as unknown as typeof fetch;
    await expect(fetchFrontendUrl("http://backend")).resolves.toBe(
      "http://10.0.0.5:5173",
    );
    expect(globalThis.fetch).toHaveBeenCalledWith("http://backend/frontend");
  });

  it("returns undefined when the backend is unreachable", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    await expect(fetchFrontendUrl("http://backend")).resolves.toBeUndefined();
  });
});
