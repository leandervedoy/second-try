import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#ffffff",
    foreground: "#141815",
    card: "#f5f8f5",
    cardForeground: "#141815",
    primary: "#1c8439",
    primaryForeground: "#ffffff",
    secondary: "#f1f4f2",
    secondaryForeground: "#141815",
    muted: "#eef2ef",
    mutedForeground: "#606862",
    destructive: "#c81e1e",
    destructiveForeground: "#ffffff",
    border: "#e5ebe6",
    input: "#f3f6f4",
    brand: "#5a9c5e",
    brandForeground: "#ffffff",
    tint: "#e6f5e9",
    tintForeground: "#16602c",
  },
  dark: {
    background: "#0c0f0c",
    foreground: "#f4f6f4",
    card: "#162018",
    cardForeground: "#f4f6f4",
    primary: "#6ec47c",
    primaryForeground: "#08140a",
    secondary: "#1f2c22",
    secondaryForeground: "#f4f6f4",
    muted: "#1f2c22",
    mutedForeground: "#a0a8a1",
    destructive: "#ff6359",
    destructiveForeground: "#000000",
    border: "#2c3a2e",
    input: "#1f2c22",
    brand: "#5a9c5e",
    brandForeground: "#ffffff",
    tint: "#182e1e",
    tintForeground: "#bee8c6",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
