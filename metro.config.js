const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */

module.exports = (async () => {
  const defaultConfig = await getDefaultConfig(__dirname);

  // Ensure Metro can resolve helper files that may be published as .cjs/.mjs
  defaultConfig.resolver.sourceExts = [
    ...defaultConfig.resolver.sourceExts,
    "cjs",
    "mjs",
  ];

  return defaultConfig;
})();
