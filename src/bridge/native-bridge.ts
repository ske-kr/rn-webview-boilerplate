import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import type { RefObject } from "react";
import { Platform, Share } from "react-native";
import type { WebView } from "react-native-webview";
import { tokenStorage } from "@/storage/token-storage";
import type {
  BridgeRequest,
  BridgeResponse,
  NativeToWebEvent,
  NativeToWebEventMap,
  WebToNativeAction,
  WebToNativeActionMap,
} from "./types";

export interface NativeBridgeCallbacks {
  onShowToast: (message: string, duration: "short" | "long") => void;
  onCloseWebView?: (reason?: string) => void;
}

export type WebViewInstance = Pick<WebView<Record<string, unknown>>, "injectJavaScript">;

/**
 * Send a response or push event from React Native -> Next.js WebView
 */
export function dispatchToWebView(
  webViewRef: RefObject<WebViewInstance | null>,
  message: BridgeResponse,
): void {
  const serialized = JSON.stringify({
    ...message,
    timestamp: message.timestamp ?? Date.now(),
  });

  const script = `
    (function() {
      if (window.__WEBVIEW_BRIDGE_DISPATCH__) {
        window.__WEBVIEW_BRIDGE_DISPATCH__(${serialized});
      } else {
        window.postMessage(${JSON.stringify(serialized)}, "*");
      }
    })();
    true;
  `;

  webViewRef.current?.injectJavaScript(script);
}

/**
 * Push a typed Native -> Web event to the Next.js WebView
 */
export function emitNativeEvent<E extends NativeToWebEvent>(
  webViewRef: RefObject<WebViewInstance | null>,
  event: E,
  data: NativeToWebEventMap[E],
): void {
  dispatchToWebView(webViewRef, {
    action: event,
    success: true,
    data,
    timestamp: Date.now(),
  });
}

/**
 * Handle an incoming BridgeRequest from Next.js (`window.ReactNativeWebView.postMessage`)
 */
export async function handleWebViewMessage(
  rawData: string,
  webViewRef: RefObject<WebViewInstance | null>,
  callbacks: NativeBridgeCallbacks,
): Promise<void> {
  let req: BridgeRequest<WebToNativeAction>;
  try {
    req = JSON.parse(rawData) as BridgeRequest<WebToNativeAction>;
  } catch {
    return;
  }

  if (!req || typeof req !== "object" || !req.id || !req.action) {
    return;
  }

  try {
    const result = await executeNativeAction(req, callbacks);
    dispatchToWebView(webViewRef, {
      id: req.id,
      action: req.action,
      success: true,
      data: result,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Native bridge execution error";
    dispatchToWebView(webViewRef, {
      id: req.id,
      action: req.action,
      success: false,
      error: {
        code: "NATIVE_ACTION_FAILED",
        message: errorMessage,
      },
    });
  }
}

async function executeNativeAction(
  req: BridgeRequest<WebToNativeAction>,
  callbacks: NativeBridgeCallbacks,
): Promise<unknown> {
  switch (req.action) {
    case "DEVICE:GET_INFO": {
      const response: WebToNativeActionMap["DEVICE:GET_INFO"]["response"] = {
        platform: Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web",
        osVersion: `${Platform.OS} ${Device.osVersion ?? Platform.Version}`,
        appVersion: Constants.expoConfig?.version ?? "0.1.0",
        deviceModel: Device.modelName ?? "Simulator / Virtual Device",
      };
      return response;
    }

    case "AUTH:GET_TOKEN": {
      const tokens = await tokenStorage.getTokens();
      const response: WebToNativeActionMap["AUTH:GET_TOKEN"]["response"] = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
      return response;
    }

    case "UI:HAPTIC_FEEDBACK": {
      const payload = req.payload as WebToNativeActionMap["UI:HAPTIC_FEEDBACK"]["request"];
      const type = payload?.type ?? "medium";

      if (Platform.OS !== "web") {
        switch (type) {
          case "light":
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            break;
          case "medium":
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            break;
          case "heavy":
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            break;
          case "success":
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            break;
          case "warning":
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            break;
          case "error":
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            break;
        }
      }
      return { triggered: true } satisfies WebToNativeActionMap["UI:HAPTIC_FEEDBACK"]["response"];
    }

    case "UI:SHOW_TOAST": {
      const payload = req.payload as WebToNativeActionMap["UI:SHOW_TOAST"]["request"];
      callbacks.onShowToast(payload?.message ?? "", payload?.duration ?? "short");
      return { shown: true } satisfies WebToNativeActionMap["UI:SHOW_TOAST"]["response"];
    }

    case "SHARE:NATIVE_SHARE": {
      const payload = req.payload as WebToNativeActionMap["SHARE:NATIVE_SHARE"]["request"];
      const messageParts = [payload?.text, payload?.url].filter(Boolean).join("\n");
      const result = await Share.share({
        title: payload?.title,
        message: messageParts || payload?.title || "",
        url: payload?.url,
      });
      return {
        shared: result.action === Share.sharedAction,
      } satisfies WebToNativeActionMap["SHARE:NATIVE_SHARE"]["response"];
    }

    case "NAVIGATION:CLOSE_WEBVIEW": {
      const payload = req.payload as WebToNativeActionMap["NAVIGATION:CLOSE_WEBVIEW"]["request"];
      callbacks.onCloseWebView?.(payload?.reason);
      return {
        closed: true,
      } satisfies WebToNativeActionMap["NAVIGATION:CLOSE_WEBVIEW"]["response"];
    }

    default:
      throw new Error(`Unsupported bridge action: ${String(req.action)}`);
  }
}
