// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { Montserrat_600SemiBold, Montserrat_700Bold, useFonts } from "@expo-google-fonts/montserrat";
import Constants from "expo-constants";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovableApiGate } from "../components/lovable-api-gate";
import { platformStackOptions } from "../components/native/stackOptions";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { navigationThemes, useAppColorScheme, useThemeColors } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle: "light" | "dark" | "automatic" = (require("../app.json") as { expo: { userInterfaceStyle?: "light" | "dark" | "automatic" } }).expo.userInterfaceStyle ?? Constants.expoConfig?.userInterfaceStyle ?? "light";

// Direct product and policy links must also have a route back into the shop.
export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const colors = useThemeColors();
  const [fontsLoaded, fontError] = useFonts({ Montserrat_600SemiBold, Montserrat_700Bold });

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady || (!fontsLoaded && !fontError)) return null;

  const pushed = {
    headerShown: true,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
    contentStyle: { backgroundColor: colors.background },
  } as const;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationThemes[scheme]}>
          <ReduceMotionSync />
          <StatusBar style="auto" />
          <ExpandHost>
            <LovableApiGate>
              <Stack screenOptions={{ headerShown: false, ...platformStackOptions }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="item/[id]" options={{ ...pushed, title: "" }} />
                <Stack.Screen name="send-in" options={{ ...pushed, title: "Send in an item", presentation: "modal" }} />
                <Stack.Screen name="change-password" options={{ ...pushed, title: "Change password", presentation: "modal" }} />
                <Stack.Screen name="sign-in" options={{ ...pushed, title: "Your account", presentation: "modal" }} />
                <Stack.Screen name="add-product" options={{ ...pushed, title: "Add product", presentation: "modal" }} />
                <Stack.Screen name="staff" options={{ ...pushed, title: "Staff" }} />
                <Stack.Screen name="policy/[id]" options={{ ...pushed, title: "" }} />
                <Stack.Screen name="welcome" options={{ presentation: "fullScreenModal", animation: "fade", gestureEnabled: false }} />
              </Stack>
            </LovableApiGate>
          </ExpandHost>
          <ToastHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
