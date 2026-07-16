import NotificationBanner from "@/components/notifications/NotificationBanner";
import { useSessionStore } from "@/lib/auth/session";
import { startAutoSync } from "@/lib/sync/engine";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "./../../global.css";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const status = useSessionStore((s) => s.status);
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  const [loaded] = useFonts({
    league_medium: require("../../assets/fonts/LeagueSpartan-Medium.ttf"),
    league_bold: require("../../assets/fonts/LeagueSpartan-Bold.ttf"),
    league_regular: require("../../assets/fonts/LeagueSpartan-Regular.ttf"),
    league_semi_bold: require("../../assets/fonts/LeagueSpartan-SemiBold.ttf"),
    league_light: require("../../assets/fonts/LeagueSpartan-Light.ttf"),
  });

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (status !== "signedIn") return;
    return startAutoSync();
  }, [status]);

  useEffect(() => {
    if (status !== "bootstrapping" && loaded) {
      SplashScreen.hideAsync();
    }
  }, [status, loaded]);

  if (status === "bootstrapping" || !loaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerShown: false,
            headerShadowVisible: false,
            headerTitleStyle: {
              fontFamily: "league_semi_bold",
              color: isDark ? "#f5f5f5" : "#171717",
            },
            headerStyle: { backgroundColor: isDark ? "#171717" : "#ffffff" },
            headerTintColor: isDark ? "#f5f5f5" : "#171717",
          }}
        >
          <Stack.Protected guard={status === "signedIn"}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="property/[id]"
              options={{ headerShown: true, title: "Property" }}
            />
            <Stack.Screen
              name="inspection/[id]"
              options={{ headerShown: true, title: "Inspection" }}
            />
            <Stack.Screen
              name="inspection-detail/[id]"
              options={{ headerShown: true, title: "Inspection" }}
            />
            <Stack.Screen
              name="account-settings"
              options={{ headerShown: true, title: "Account Settings" }}
            />
          </Stack.Protected>
          <Stack.Protected guard={status === "signedOut"}>
            <Stack.Screen name="login" />
          </Stack.Protected>
        </Stack>
        <NotificationBanner />
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
