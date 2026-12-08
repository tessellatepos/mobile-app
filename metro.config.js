const fs = require("fs");
const path = require("path");
const { getDefaultConfig } = require("@react-native/metro-config");

/** Walk up from startDir to find the pnpm workspace root's node_modules, if any. */
function findWorkspaceNodeModules(startDir) {
  let dir = path.dirname(startDir);
  while (true) {
    const candidate = path.join(dir, "node_modules");
    if (
      fs.existsSync(path.join(dir, "pnpm-workspace.yaml")) &&
      fs.existsSync(candidate)
    ) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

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
  // virtual store) are symlinked out of the workspace root's node_modules,
  // which Metro doesn't watch by default. Walk up to locate the workspace root
  // (supporting both monorepo and git worktree layouts) so symlinked packages
  // (e.g. @babel/runtime) resolve while bundling.
  const rootNodeModules = findWorkspaceNodeModules(__dirname);
  if (rootNodeModules) {
    defaultConfig.watchFolders = [
      ...(defaultConfig.watchFolders ?? []),
      rootNodeModules,
    ];
    defaultConfig.resolver.nodeModulesPaths = [
      path.resolve(__dirname, "node_modules"),
      rootNodeModules,
    ];
  }

  return defaultConfig;
})();
