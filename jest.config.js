module.exports = {
  preset: '@react-native/jest-preset',
  // The preset's pattern doesn't account for pnpm's node_modules/.pnpm/<pkg>/
  // layout, so RN's Flow/ESM files would be skipped by babel-jest.
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm|(jest-)?react-native|@react-native(-community)?|react-native-.*)/)',
  ],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // The first render in a suite transforms React Native on a cold cache, which
  // can take longer than the 5s default on CI runners.
  testTimeout: 20000,
};
