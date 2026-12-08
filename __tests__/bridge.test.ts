import {
  parseStorefrontMessage,
  serializeForStorefront,
  type PaymentResultMessage,
} from "../src/lib/bridge.ts";

describe("parseStorefrontMessage", () => {
  it("accepts a START_PAYMENT message with numeric amount", () => {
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

  it("accepts a START_PAYMENT message with string amount and ignores extra fields", () => {
    const raw = JSON.stringify({
      type: "START_PAYMENT",
      orderId: "order-42",
      amount: "2599",
      currency: "USD",
    });
    expect(parseStorefrontMessage(raw)).toEqual({
      type: "START_PAYMENT",
      orderId: "order-42",
      amount: "2599",
    });
  });

  it("ignores unknown types, malformed payloads and non-JSON", () => {
    expect(parseStorefrontMessage('{"type":"OTHER"}')).toBeNull();
    expect(parseStorefrontMessage('{"type":"START_PAYMENT"}')).toBeNull();
    expect(parseStorefrontMessage("not json")).toBeNull();
    expect(parseStorefrontMessage("")).toBeNull();
  });

  it("ignores JSON primitives, null, and arrays", () => {
    expect(parseStorefrontMessage("null")).toBeNull();
    expect(parseStorefrontMessage("123")).toBeNull();
    expect(parseStorefrontMessage('"START_PAYMENT"')).toBeNull();
    expect(parseStorefrontMessage("[]")).toBeNull();
  });

  it("ignores START_PAYMENT when orderId is missing or non-string", () => {
    expect(
      parseStorefrontMessage(
        JSON.stringify({ type: "START_PAYMENT", amount: 500 }),
      ),
    ).toBeNull();
    expect(
      parseStorefrontMessage(
        JSON.stringify({ type: "START_PAYMENT", orderId: 123, amount: 500 }),
      ),
    ).toBeNull();
  });

  it("ignores START_PAYMENT when amount is missing", () => {
    expect(
      parseStorefrontMessage(
        JSON.stringify({ type: "START_PAYMENT", orderId: "o1" }),
      ),
    ).toBeNull();
  });
});

describe("serializeForStorefront", () => {
  it("serializes PAYMENT_RESULT messages as JSON", () => {
    const msg: PaymentResultMessage = {
      type: "PAYMENT_RESULT",
      orderId: "ord-1",
      paymentId: "sq-pay-99",
    };
    expect(JSON.parse(serializeForStorefront(msg))).toEqual(msg);
  });

  it("serializes PAYMENT_FAILED messages as JSON", () => {
    const msg: PaymentResultMessage = {
      type: "PAYMENT_FAILED",
      orderId: "ord-1",
      reason: "Card declined",
    };
    expect(JSON.parse(serializeForStorefront(msg))).toEqual(msg);
  });
});
