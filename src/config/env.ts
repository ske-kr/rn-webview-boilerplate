import { Platform } from "react-native";

const rawUrl = process.env.EXPO_PUBLIC_WEBVIEW_URL ?? "http://localhost:3000";

/**
 * Automatically maps `localhost` to `10.0.2.2` when running on Android Emulator
 * so the Android WebView can reach the Next.js dev server on the host machine.
 */
export function resolveDefaultWebViewUrl(): string {
  if (Platform.OS === "android" && rawUrl.includes("localhost")) {
    return rawUrl.replace("localhost", "10.0.2.2");
  }
  return rawUrl;
}

export const env = {
  DEFAULT_WEBVIEW_URL: resolveDefaultWebViewUrl(),
  SHOW_DEBUG_BAR: process.env.EXPO_PUBLIC_DEBUG_BAR !== "false",
};
