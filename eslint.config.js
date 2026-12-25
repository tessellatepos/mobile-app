const { defineConfig, globalIgnores } = require("eslint/config");
const reactNative = require("@react-native/eslint-config/flat");

// ft-flow (pulled in by the RN config) is incompatible with ESLint 9 and
// this project has no Flow code, so its rules are switched off.
const flowRulesOff = {};
for (const config of reactNative) {
    for (const rule of Object.keys(config.rules ?? {})) {
        if (rule.startsWith("ft-flow/")) flowRulesOff[rule] = "off";
    }
}

module.exports = defineConfig([
    globalIgnores(["node_modules", "android", "ios", "vendor", ".bundle"]),
    ...reactNative,
    {
        rules: {
            ...flowRulesOff,
            "no-void": ["error", { allowAsStatement: true }],
            "react-native/no-inline-styles": "error",
        },
    },
    { files: ["jest.setup.js"], languageOptions: { globals: { jest: "readonly" } } },
]);
