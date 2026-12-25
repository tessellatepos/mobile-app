// Native modules have no implementation under jest; stub the ones App imports.
jest.mock("react-native-webview", () => {
  const { View } = require("react-native");
  return { __esModule: true, default: View, WebView: View };
});
jest.mock("react-native-device-info", () => ({
  getUniqueId: jest.fn(() => Promise.resolve("test-device")),
  getVersion: jest.fn(() => "0.0.0"),
  getBuildNumber: jest.fn(() => "0"),
}));
jest.mock("react-native-permissions", () => ({
  check: jest.fn(),
  checkMultiple: jest.fn(() => Promise.resolve({})),
  request: jest.fn(),
  requestMultiple: jest.fn(),
  PERMISSIONS: {
    IOS: {
      BLUETOOTH: "ios.permission.BLUETOOTH",
      LOCATION_WHEN_IN_USE: "ios.permission.LOCATION_WHEN_IN_USE",
      LOCATION_ALWAYS: "ios.permission.LOCATION_ALWAYS",
    },
    ANDROID: {
      BLUETOOTH_CONNECT: "android.permission.BLUETOOTH_CONNECT",
      BLUETOOTH_SCAN: "android.permission.BLUETOOTH_SCAN",
      ACCESS_FINE_LOCATION: "android.permission.ACCESS_FINE_LOCATION",
      READ_PHONE_STATE: "android.permission.READ_PHONE_STATE",
    },
  },
  RESULTS: { GRANTED: "granted", DENIED: "denied", BLOCKED: "blocked" },
}));
jest.mock("mobile-payments-sdk-react-native", () => ({
  AuthorizationState: { AUTHORIZED: 1, NOT_AUTHORIZED: 0 },
  CurrencyCode: { USD: "USD", CAD: "CAD", JPY: "JPY" },
  ProcessingMode: { ONLINE_ONLY: 0, AUTO_DETECT: 1 },
  PromptMode: { DEFAULT: 0 },
  AdditionalPaymentMethodType: { KEYED: 0 },
  getAuthorizationState: jest.fn(),
  getAuthorizedLocation: jest.fn(),
  authorize: jest.fn(),
  deauthorize: jest.fn(),
  observeAuthChanges: jest.fn(),
  hideMockReaderUI: jest.fn(),
  showMockReaderUI: jest.fn(),
  startPayment: jest.fn(
    require("./nativeStartPayment").createNativeStartPayment(),
  ),
  cancelPayment: jest.fn(),
}));
jest.mock("@react-native-async-storage/async-storage", () => {
  const store = new Map();
  const storage = {
    getItem: jest.fn(async (k) => store.get(k) ?? null),
    setItem: jest.fn(async (k, v) => {
      void store.set(k, v);
    }),
    removeItem: jest.fn(async (k) => {
      void store.delete(k);
    }),
    clear: jest.fn(async () => store.clear()),
  };
  return { __esModule: true, default: storage, ...storage };
});
