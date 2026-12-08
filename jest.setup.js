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
  PERMISSIONS: { IOS: {}, ANDROID: {} },
  RESULTS: { GRANTED: "granted", DENIED: "denied" },
}));
jest.mock("mobile-payments-sdk-react-native", () => ({
  AuthorizationState: { AUTHORIZED: 1, NOT_AUTHORIZED: 0 },
  getAuthorizationState: jest.fn(),
  authorize: jest.fn(),
  observeAuthChanges: jest.fn(),
  hideMockReaderUI: jest.fn(),
  showMockReaderUI: jest.fn(),
  startPayment: jest.fn(),
}));
jest.mock("@react-native-async-storage/async-storage", () => {
  const store = new Map();
  const storage = {
    getItem: jest.fn(async (k) => store.get(k) ?? null),
    setItem: jest.fn(async (k, v) => void store.set(k, v)),
    removeItem: jest.fn(async (k) => void store.delete(k)),
    clear: jest.fn(async () => store.clear()),
  };
  return { __esModule: true, default: storage, ...storage };
});
