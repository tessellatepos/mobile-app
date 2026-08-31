const path = require("path");
const { getDefaultConfig } = require("@react-native/metro-config");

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

  // This package lives in a pnpm workspace: workspace deps (and pnpm's
  // virtual store) are symlinked out of the repo root's node_modules, which
  // Metro doesn't watch by default. Point both the watcher and the resolver
  // fallback at the root so symlinked packages (e.g. @babel/runtime)
  // resolve while bundling.
  const rootNodeModules = path.resolve(__dirname, "..", "node_modules");
  defaultConfig.watchFolders = [
    ...(defaultConfig.watchFolders ?? []),
    rootNodeModules,
  ];
  defaultConfig.resolver.nodeModulesPaths = [
    path.resolve(__dirname, "node_modules"),
    rootNodeModules,
  ];

  return defaultConfig;
})();
