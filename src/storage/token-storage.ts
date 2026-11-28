import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "auth_access_token";
const REFRESH_TOKEN_KEY = "auth_refresh_token";

let memoryAccessToken: string | null = "expo-native-initial-demo-jwt";
let memoryRefreshToken: string | null = "expo-native-initial-refresh-jwt";

export const tokenStorage = {
  async getTokens(): Promise<{ accessToken: string | null; refreshToken: string | null }> {
    if (Platform.OS === "web") {
      return { accessToken: memoryAccessToken, refreshToken: memoryRefreshToken };
    }
    try {
      const accessToken = (await SecureStore.getItemAsync(ACCESS_TOKEN_KEY)) ?? memoryAccessToken;
      const refreshToken =
        (await SecureStore.getItemAsync(REFRESH_TOKEN_KEY)) ?? memoryRefreshToken;
      return { accessToken, refreshToken };
    } catch {
      return { accessToken: memoryAccessToken, refreshToken: memoryRefreshToken };
    }
  },

  async setTokens(accessToken: string | null, refreshToken?: string | null): Promise<void> {
    memoryAccessToken = accessToken;
    if (refreshToken !== undefined) {
      memoryRefreshToken = refreshToken;
    }
    if (Platform.OS === "web") return;
    try {
      if (accessToken) {
        await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
      } else {
        await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
      }
      if (refreshToken) {
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      }
    } catch {
      // Fallback to in-memory token if SecureStore is unavailable in simulator
    }
  },
};
