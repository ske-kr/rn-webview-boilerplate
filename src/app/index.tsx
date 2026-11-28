import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import { emitNativeEvent, handleWebViewMessage } from "@/bridge/native-bridge";
import { env } from "@/config/env";
import { tokenStorage } from "@/storage/token-storage";

export default function WebViewScreen() {
  const webViewRef = useRef<WebView<Record<string, unknown>> | null>(null);
  const [targetUrl, setTargetUrl] = useState(env.DEFAULT_WEBVIEW_URL);
  const [urlInput, setUrlInput] = useState(env.DEFAULT_WEBVIEW_URL);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showDebugModal, setShowDebugModal] = useState(false);

  const lastBackPressRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, duration: "short" | "long" = "short") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = setTimeout(
      () => {
        setToastMessage(null);
      },
      duration === "long" ? 4000 : 2200,
    );
  }, []);

  // 1. Forward Native AppState lifecycle changes -> Next.js WebView
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const mappedState =
        nextState === "active" ? "active" : nextState === "background" ? "background" : "inactive";

      emitNativeEvent(webViewRef, "LIFECYCLE:APP_STATE_CHANGE", {
        state: mappedState,
      });
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // 2. Android Hardware Back Button -> Navigate back inside WebView or double-tap to exit
  useEffect(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      emitNativeEvent(webViewRef, "NAVIGATION:BACK_PRESSED", {
        canGoBackInWeb: canGoBack,
      });

      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        BackHandler.exitApp();
        return true;
      }

      lastBackPressRef.current = now;
      showToast("뒤로가기를 한 번 더 누르면 앱이 종료됩니다.", "short");
      return true;
    };

    const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => subscription.remove();
  }, [canGoBack, showToast]);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      handleWebViewMessage(event.nativeEvent.data, webViewRef, {
        onShowToast: showToast,
        onCloseWebView: (reason) => {
          showToast(`웹뷰 닫기 요청 수신 (${reason ?? "기본"})`, "short");
        },
      });
    },
    [showToast],
  );

  const onNavigationStateChange = useCallback((navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
  }, []);

  const handleRetry = useCallback(() => {
    setLoadError(null);
    setIsLoading(true);
    webViewRef.current?.reload();
  }, []);

  const handlePushNewTokenToWeb = useCallback(async () => {
    const newToken = `expo-native-jwt-${Math.random().toString(36).slice(2, 8)}`;
    await tokenStorage.setTokens(newToken);
    emitNativeEvent(webViewRef, "AUTH:TOKEN_UPDATED", {
      accessToken: newToken,
    });
    showToast(`웹뷰로 새 토큰 푸시 완료: ${newToken}`, "short");
  }, [showToast]);

  const handleApplyUrl = useCallback(() => {
    setLoadError(null);
    setTargetUrl(urlInput.trim());
    setShowDebugModal(false);
  }, [urlInput]);

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {/* Main WebView or Error Fallback */}
      <View style={styles.webViewWrapper}>
        {loadError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorBadge}>CONNECTION ERROR</Text>
            <Text style={styles.errorTitle}>웹뷰 페이지를 불러올 수 없습니다</Text>
            <Text style={styles.errorDesc}>
              대상 URL: {targetUrl}
              {"\n"}({loadError})
            </Text>
            <Text style={styles.errorHint}>
              Next.js 개발 서버(pnpm dev)가 실행 중인지 확인해 주세요.
            </Text>
            <View style={styles.errorActions}>
              <Pressable style={styles.primaryButton} onPress={handleRetry}>
                <Text style={styles.primaryButtonText}>다시 시도</Text>
              </Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => setShowDebugModal(true)}>
                <Text style={styles.secondaryButtonText}>URL 변경</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <WebView
            ref={webViewRef}
            source={{ uri: targetUrl }}
            style={styles.webView}
            onMessage={onMessage}
            onNavigationStateChange={onNavigationStateChange}
            onLoadStart={() => setIsLoading(true)}
            onLoadEnd={() => setIsLoading(false)}
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              setIsLoading(false);
              setLoadError(nativeEvent.description || "ERR_CONNECTION_REFUSED");
            }}
            javaScriptEnabled
            domStorageEnabled
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            originWhitelist={["*"]}
          />
        )}

        {/* Loading Spinner Overlay */}
        {isLoading && !loadError && (
          <View style={styles.loadingOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color="#38BDF8" />
          </View>
        )}

        {/* Native Toast Overlay (Triggered by Next.js UI:SHOW_TOAST or BackHandler) */}
        {toastMessage && (
          <View style={styles.toastContainer} pointerEvents="none">
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        )}
      </View>

      {/* Optional Developer Debug Bar */}
      {env.SHOW_DEBUG_BAR && (
        <View style={styles.debugBar}>
          <Pressable style={styles.debugChip} onPress={() => setShowDebugModal((prev) => !prev)}>
            <Text style={styles.debugChipText}>URL 설정</Text>
          </Pressable>
          <Pressable style={styles.debugChip} onPress={handlePushNewTokenToWeb}>
            <Text style={styles.debugChipText}>Native→Web 토큰 푸시</Text>
          </Pressable>
          <Pressable style={styles.debugChip} onPress={handleRetry}>
            <Text style={styles.debugChipText}>새로고침</Text>
          </Pressable>
        </View>
      )}

      {/* URL Config Panel */}
      {showDebugModal && (
        <View style={styles.urlModal}>
          <Text style={styles.urlModalLabel}>WebView 접속 URL (Next.js 서버 주소)</Text>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.urlInput}
            placeholder="http://10.0.2.2:3000"
            placeholderTextColor="#71717A"
          />
          <View style={styles.urlModalActions}>
            <Pressable style={styles.secondaryButton} onPress={() => setShowDebugModal(false)}>
              <Text style={styles.secondaryButtonText}>닫기</Text>
            </Pressable>
            <Pressable style={styles.primaryButton} onPress={handleApplyUrl}>
              <Text style={styles.primaryButtonText}>이동</Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090B",
  },
  webViewWrapper: {
    flex: 1,
    position: "relative",
  },
  webView: {
    flex: 1,
    backgroundColor: "#09090B",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(9, 9, 11, 0.45)",
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    backgroundColor: "#09090B",
  },
  errorBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#F43F5E",
    backgroundColor: "rgba(244, 63, 94, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FAFAFA",
    textAlign: "center",
  },
  errorDesc: {
    marginTop: 8,
    fontSize: 13,
    color: "#A1A1AA",
    textAlign: "center",
    lineHeight: 19,
  },
  errorHint: {
    marginTop: 12,
    fontSize: 12,
    color: "#38BDF8",
    textAlign: "center",
  },
  errorActions: {
    marginTop: 24,
    flexDirection: "row",
    gap: 12,
  },
  primaryButton: {
    backgroundColor: "#0284C7",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  secondaryButton: {
    backgroundColor: "#27272A",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryButtonText: {
    color: "#E4E4E7",
    fontSize: 13,
    fontWeight: "500",
  },
  toastContainer: {
    position: "absolute",
    bottom: 24,
    left: 20,
    right: 20,
    backgroundColor: "rgba(24, 24, 27, 0.95)",
    borderColor: "#3F3F46",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  toastText: {
    color: "#FAFAFA",
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
  },
  debugBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#18181B",
    borderTopWidth: 1,
    borderTopColor: "#27272A",
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  debugChip: {
    backgroundColor: "#27272A",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  debugChipText: {
    color: "#E4E4E7",
    fontSize: 11,
    fontWeight: "600",
  },
  urlModal: {
    position: "absolute",
    bottom: 56,
    left: 16,
    right: 16,
    backgroundColor: "#18181B",
    borderColor: "#3F3F46",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  urlModalLabel: {
    color: "#E4E4E7",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  urlInput: {
    backgroundColor: "#09090B",
    borderColor: "#3F3F46",
    borderWidth: 1,
    borderRadius: 10,
    color: "#FAFAFA",
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  urlModalActions: {
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
});
