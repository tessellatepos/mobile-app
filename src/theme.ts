import { useColorScheme } from "react-native";

/**
 * Native mirror of the frontend's design tokens (frontend/src/app/index.css),
 * so native screens read as part of the same product as the storefront.
 */
const light = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  card: "#ffffff",
  muted: "#f5f5f5",
  mutedForeground: "#737373",
  border: "#e5e5e5",
  primary: "#171717",
  primaryForeground: "#fafafa",
  destructive: "#dc2626",
  success: "#16a34a",
  backdrop: "rgba(0,0,0,0.45)",
};

const dark: typeof light = {
  background: "#0a0a0a",
  foreground: "#fafafa",
  card: "#171717",
  muted: "#262626",
  mutedForeground: "#a3a3a3",
  border: "#2e2e2e",
  primary: "#e5e5e5",
  primaryForeground: "#171717",
  destructive: "#f87171",
  success: "#4ade80",
  backdrop: "rgba(0,0,0,0.65)",
};

export type Theme = typeof light;

export const radius = 10;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}
