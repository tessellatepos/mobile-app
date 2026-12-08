import { parseStorefrontMessage } from "../src/lib/bridge.ts";

describe("parseStorefrontMessage", () => {
  it("accepts a START_PAYMENT message", () => {
    const raw = JSON.stringify({
      type: "START_PAYMENT",
      orderId: "o1",
      amount: 1250,
    });
    expect(parseStorefrontMessage(raw)).toEqual({
      type: "START_PAYMENT",
      orderId: "o1",
      amount: "1250",
    });
  });

  it("ignores unknown types, malformed payloads and non-JSON", () => {
    expect(parseStorefrontMessage('{"type":"OTHER"}')).toBeNull();
    expect(parseStorefrontMessage('{"type":"START_PAYMENT"}')).toBeNull();
    expect(parseStorefrontMessage("not json")).toBeNull();
  });
});
