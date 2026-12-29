import {
  AuthorizationState,
  authorize,
  cancelPayment,
  deauthorize,
  getAuthorizationState,
  getAuthorizedLocation,
  hideMockReaderUI,
  showMockReaderUI,
  startPayment,
} from "mobile-payments-sdk-react-native";
import {
  cancelReaderPayment,
  runCardPayment,
  type PaymentRequest,
} from "../src/lib/payment.ts";
import { createNativeStartPayment } from "../nativeStartPayment.js";

const baseRequest: PaymentRequest = {
  orderId: "ord-100",
  amountCents: 1599,
  backendUrl: "http://10.0.2.2:3000",
  deviceId: "dev-1",
  deviceToken: "tok-1",
  mockReader: false,
};

const tokenBody = {
  accessToken: "sq-access-123",
  locationId: "LOC_1",
  expiresAt: null,
  environment: "sandbox",
};

function mockTokenFetch(
  overrides: Partial<{
    ok: boolean;
    status: number;
    body: Record<string, unknown>;
  }> = {},
) {
  const { ok = true, status = 200, body = tokenBody } = overrides;
  globalThis.fetch = jest.fn(async () => ({
    ok,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe("runCardPayment", () => {
  const realFetch = globalThis.fetch;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getAuthorizationState as jest.Mock).mockResolvedValue(
      AuthorizationState.NOT_AUTHORIZED,
    );
    (getAuthorizedLocation as jest.Mock).mockResolvedValue({
      id: "LOC_1",
      currencyCode: "USD",
    });
    (authorize as jest.Mock).mockResolvedValue(undefined);
    (deauthorize as jest.Mock).mockResolvedValue(undefined);
    (showMockReaderUI as jest.Mock).mockResolvedValue(undefined);
    (hideMockReaderUI as jest.Mock).mockResolvedValue(undefined);
    (startPayment as jest.Mock).mockImplementation(createNativeStartPayment());
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    errorSpy.mockRestore();
  });

  it("rejects invalid amounts before calling backend or SDK", async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    for (const amountCents of [0, -50, Number.NaN, 12.5]) {
      await expect(
        runCardPayment({ ...baseRequest, amountCents }),
      ).rejects.toThrow(`Invalid amount: ${amountCents}`);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
  });

  it("rejects when device is not paired", async () => {
    await expect(
      runCardPayment({ ...baseRequest, deviceToken: undefined }),
    ).rejects.toThrow("This device isn't paired yet");
    await expect(
      runCardPayment({ ...baseRequest, deviceId: undefined }),
    ).rejects.toThrow("This device isn't paired yet");
    await expect(
      runCardPayment({ ...baseRequest, backendUrl: undefined }),
    ).rejects.toThrow("This device isn't paired yet");
  });

  it("fetches a mobile token, authorizes, runs payment, and deauthorizes", async () => {
    mockTokenFetch();

    const paymentId = await runCardPayment(baseRequest);

    expect(paymentId).toBe("pay-abc");
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://10.0.2.2:3000/api/v1/square/oauth/mobile-token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer tok-1",
        },
        body: JSON.stringify({ deviceId: "dev-1" }),
      },
    );
    expect(authorize).toHaveBeenCalledWith("sq-access-123", "LOC_1");
    expect(showMockReaderUI).not.toHaveBeenCalled();
    expect(startPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        amountMoney: { amount: 1599, currencyCode: "USD" },
        locationId: "LOC_1",
        orderId: "ord-100",
        referenceId: "ord-100",
        paymentAttemptId: expect.any(String),
      }),
      expect.objectContaining({
        additionalMethods: [0],
      }),
    );
    expect(hideMockReaderUI).not.toHaveBeenCalled();
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it("sends the attempt id and order id the native bridges need", async () => {
    mockTokenFetch();
    await runCardPayment(baseRequest);
    const params = (startPayment as jest.Mock).mock.calls[0][0];
    expect(params.paymentAttemptId).toEqual(expect.any(String));
    expect(params.paymentAttemptId).not.toBe("");
    expect(params.orderId).toBe("ord-100");
    expect(params).not.toHaveProperty("idempotencyKey");
  });

  it("uses a new attempt id for every payment, even in the same millisecond", async () => {
    mockTokenFetch();
    const now = jest.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    try {
      // The mock refuses a reused id, so a repeat would reject here.
      await runCardPayment(baseRequest);
      await runCardPayment(baseRequest);
    } finally {
      now.mockRestore();
    }
    const [first, second] = (startPayment as jest.Mock).mock.calls.map(
      ([params]) => params.paymentAttemptId,
    );
    expect(first).not.toBe(second);
  });

  it("surfaces a refused startPayment as an ordinary failure", async () => {
    mockTokenFetch();
    (startPayment as jest.Mock).mockRejectedValue(
      Object.assign(new Error("Attempt id already used"), {
        code: "USAGE_ERROR",
      }),
    );
    await expect(runCardPayment(baseRequest)).rejects.toThrow(
      "Attempt id already used",
    );
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ id: "LOC_1", currencyCode: "CAD", name: "Store", mcc: "1234" }, "CAD"],
    [{ id: "LOC_1", currency: "USD", name: "Store", mcc: "1234" }, "USD"],
    [{ id: "LOC_1", currency: "CAD", currencyCode: "CAD" }, "CAD"],
    [{ id: "LOC_1", currencyCode: "JPY" }, "JPY"],
  ])("uses the authorized location %j", async (location, currencyCode) => {
    mockTokenFetch();
    (getAuthorizedLocation as jest.Mock).mockResolvedValue(location);
    await runCardPayment(baseRequest);
    expect(startPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amountMoney: { amount: 1599, currencyCode } }),
      expect.anything(),
    );
  });

  it.each([
    [null, /location/i],
    [{ id: "LOC_1" }, /currency/i],
    [{ id: "LOC_1", currencyCode: "XYZ" }, /currency/i],
    [{ id: "LOC_1", currencyCode: "CAD", currency: "USD" }, /currency/i],
    [{ id: "OTHER", currencyCode: "CAD" }, /location/i],
  ] as const)("refuses unsafe location %j", async (location, message) => {
    mockTokenFetch();
    (getAuthorizedLocation as jest.Mock).mockResolvedValue(location);
    await expect(
      runCardPayment({ ...baseRequest, mockReader: true }),
    ).rejects.toThrow(message);
    expect(startPayment).not.toHaveBeenCalled();
    expect(showMockReaderUI).not.toHaveBeenCalled();
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it.each([{ currencyCode: "USD" }, { currency: "USD" }])(
    "charges the backend's currency over the SDK's sandbox placeholder %j",
    async (placeholder) => {
      mockTokenFetch({ body: { ...tokenBody, currency: "CAD" } });
      (getAuthorizedLocation as jest.Mock).mockResolvedValue({
        id: "LOC_1",
        name: "sandbox",
        ...placeholder,
      });
      await runCardPayment(baseRequest);
      expect(startPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          amountMoney: { amount: 1599, currencyCode: "CAD" },
        }),
        expect.anything(),
      );
    },
  );

  it("falls back to the SDK's currency when the backend has none", async () => {
    mockTokenFetch({ body: { ...tokenBody, currency: null } });
    (getAuthorizedLocation as jest.Mock).mockResolvedValue({
      id: "LOC_1",
      currencyCode: "CAD",
    });
    await runCardPayment(baseRequest);
    expect(startPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        amountMoney: { amount: 1599, currencyCode: "CAD" },
      }),
      expect.anything(),
    );
  });

  it.each([
    [{ currency: "XYZ" }, { id: "LOC_1", currencyCode: "USD" }, /currency/i],
    [{ currency: "CAD" }, { id: "OTHER", currencyCode: "CAD" }, /location/i],
  ] as const)(
    "refuses backend currency %j with location %j",
    async (extra, location, message) => {
      mockTokenFetch({ body: { ...tokenBody, ...extra } });
      (getAuthorizedLocation as jest.Mock).mockResolvedValue(location);
      await expect(runCardPayment(baseRequest)).rejects.toThrow(message);
      expect(startPayment).not.toHaveBeenCalled();
    },
  );

  it("refuses missing ids even when both are absent", async () => {
    mockTokenFetch({ body: { accessToken: "token" } });
    (getAuthorizedLocation as jest.Mock).mockResolvedValue({
      currencyCode: "CAD",
    });
    await expect(runCardPayment(baseRequest)).rejects.toThrow(/location/i);
    expect(startPayment).not.toHaveBeenCalled();
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it("cancels during location lookup before showing the reader", async () => {
    mockTokenFetch();
    const controller = new AbortController();
    (getAuthorizedLocation as jest.Mock).mockImplementationOnce(async () => {
      controller.abort();
      return { id: "LOC_1", currencyCode: "CAD" };
    });
    await expect(
      runCardPayment({
        ...baseRequest,
        mockReader: true,
        signal: controller.signal,
      }),
    ).rejects.toThrow(/canceled/);
    expect(showMockReaderUI).not.toHaveBeenCalled();
    expect(startPayment).not.toHaveBeenCalled();
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it("deauthorizes a stale SDK session before authorizing", async () => {
    mockTokenFetch();
    (getAuthorizationState as jest.Mock).mockResolvedValue(
      AuthorizationState.AUTHORIZED,
    );

    await runCardPayment(baseRequest);

    expect(deauthorize).toHaveBeenCalledTimes(2);
    expect(authorize).toHaveBeenCalledTimes(1);
  });

  it("shows and hides mock reader UI in sandbox when mockReader is enabled", async () => {
    mockTokenFetch();

    await runCardPayment({ ...baseRequest, mockReader: true });

    expect(showMockReaderUI).toHaveBeenCalledTimes(1);
    expect(hideMockReaderUI).toHaveBeenCalledTimes(1);
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  it("does not show mock reader UI in production even if mockReader is enabled", async () => {
    mockTokenFetch({
      body: {
        accessToken: "sq-prod-token",
        locationId: "LOC_1",
        expiresAt: null,
        environment: "production",
      },
    });

    await runCardPayment({ ...baseRequest, mockReader: true });

    expect(showMockReaderUI).not.toHaveBeenCalled();
    expect(hideMockReaderUI).not.toHaveBeenCalled();
  });

  it("throws server message when mobile-token endpoint fails", async () => {
    mockTokenFetch({
      ok: false,
      status: 400,
      body: { message: "Square is not configured on this server." },
    });

    await expect(runCardPayment(baseRequest)).rejects.toThrow(
      "Square is not configured on this server.",
    );
    expect(authorize).not.toHaveBeenCalled();
    expect(deauthorize).not.toHaveBeenCalled();
  });

  it("throws fallback status message when mobile-token error is non-JSON", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error("bad json");
      },
    })) as unknown as typeof fetch;

    await expect(runCardPayment(baseRequest)).rejects.toThrow(
      "Could not get a Square token from the POS (status 502).",
    );
  });

  it("still hides mock reader and deauthorizes when startPayment rejects", async () => {
    mockTokenFetch();
    (startPayment as jest.Mock).mockRejectedValue(new Error("Card declined"));

    await expect(
      runCardPayment({ ...baseRequest, mockReader: true }),
    ).rejects.toThrow("Card declined");

    expect(hideMockReaderUI).toHaveBeenCalledTimes(1);
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });

  // Android's hideMockReaderUI returns undefined, not a promise.
  it("keeps the payment's own result when hideMockReaderUI returns undefined", async () => {
    mockTokenFetch();
    (hideMockReaderUI as jest.Mock).mockReturnValue(undefined);
    const request = { ...baseRequest, mockReader: true };

    await expect(runCardPayment(request)).resolves.toBe("pay-abc");
    (startPayment as jest.Mock).mockRejectedValue(new Error("Card declined"));
    await expect(runCardPayment(request)).rejects.toThrow("Card declined");
    expect(deauthorize).toHaveBeenCalledTimes(2);
  });

  it("does not fail payment if cleanup calls throw", async () => {
    mockTokenFetch();
    (hideMockReaderUI as jest.Mock).mockRejectedValue(new Error("hide err"));
    (deauthorize as jest.Mock).mockRejectedValue(new Error("deauth err"));

    await expect(
      runCardPayment({ ...baseRequest, mockReader: true }),
    ).resolves.toBe("pay-abc");
  });

  it("does not fail payment if cleanup calls throw synchronously", async () => {
    mockTokenFetch();
    const fail = () => {
      throw new Error("native module missing");
    };
    (hideMockReaderUI as jest.Mock).mockImplementationOnce(fail);
    (deauthorize as jest.Mock).mockImplementationOnce(fail);

    await expect(
      runCardPayment({ ...baseRequest, mockReader: true }),
    ).resolves.toBe("pay-abc");
    expect(deauthorize).toHaveBeenCalledTimes(1);
  });
});

describe("cancelReaderPayment", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it("delegates to Square cancelPayment", async () => {
    (cancelPayment as jest.Mock).mockResolvedValue(undefined);
    await expect(cancelReaderPayment()).resolves.toBeUndefined();
    expect(cancelPayment).toHaveBeenCalledTimes(1);
  });

  it("swallows cancelPayment errors", async () => {
    (cancelPayment as jest.Mock).mockRejectedValue(new Error("no active"));
    await expect(cancelReaderPayment()).resolves.toBeUndefined();
  });
});
describe("cancel during setup", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });
  it.each(["token", "authorization"])(
    "never starts the reader during %s",
    async (step) => {
      jest.clearAllMocks();
      mockTokenFetch();
      const token = globalThis.fetch;
      let resume!: () => void;
      const gate = new Promise<void>((resolve) => {
        resume = resolve;
      });
      let ready!: () => void;
      const pending = new Promise<void>((resolve) => {
        ready = resolve;
      });
      if (step === "token")
        globalThis.fetch = jest.fn(async () => {
          ready();
          await gate;
          return token("url");
        }) as typeof fetch;
      else
        (authorize as jest.Mock).mockImplementationOnce(() => {
          ready();
          return gate;
        });
      const controller = new AbortController();
      const payment = runCardPayment({
        ...baseRequest,
        signal: controller.signal,
      });
      await pending;
      controller.abort();
      resume();
      await expect(payment).rejects.toThrow(/canceled/);
      expect(startPayment).not.toHaveBeenCalled();
      expect(getAuthorizedLocation).not.toHaveBeenCalled();
      if (step === "token") expect(authorize).not.toHaveBeenCalled();
      else expect(deauthorize).toHaveBeenCalled();
    },
  );
});

describe("native startPayment stand-in", () => {
  const amountMoney = { amount: 100, currencyCode: "USD" };

  it.each([[undefined], [""], [7]])(
    "refuses paymentAttemptId %p",
    async (paymentAttemptId) => {
      await expect(
        createNativeStartPayment()({ amountMoney, paymentAttemptId }),
      ).rejects.toMatchObject({ code: "USAGE_ERROR" });
    },
  );

  it("refuses a reused paymentAttemptId and accepts a new one", async () => {
    const start = createNativeStartPayment();
    await start({ amountMoney, paymentAttemptId: "a" });
    await expect(
      start({ amountMoney, paymentAttemptId: "a" }),
    ).rejects.toMatchObject({ code: "USAGE_ERROR" });
    await expect(
      start({ amountMoney, paymentAttemptId: "b" }),
    ).resolves.toEqual({ id: "pay-abc" });
  });
});
