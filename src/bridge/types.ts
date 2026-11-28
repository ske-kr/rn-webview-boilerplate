/**
 * 1:1 Shared Bridge Contract with `ske-kr/nextjs-webview-boilerplate` (`src/lib/webview/types.ts`)
 */
export interface BridgeRequest<TAction extends string = string, TPayload = unknown> {
  id: string;
  action: TAction;
  payload?: TPayload;
  timestamp: number;
}

export interface BridgeResponse<TResult = unknown> {
  id?: string;
  action?: string;
  success: boolean;
  data?: TResult;
  error?: {
    code: string;
    message: string;
  };
  timestamp?: number;
}

export interface WebToNativeActionMap {
  "DEVICE:GET_INFO": {
    request: undefined;
    response: {
      platform: "ios" | "android" | "web";
      osVersion: string;
      appVersion: string;
      deviceModel: string;
    };
  };
  "AUTH:GET_TOKEN": {
    request: undefined;
    response: {
      accessToken: string | null;
      refreshToken?: string | null;
    };
  };
  "UI:HAPTIC_FEEDBACK": {
    request: {
      type: "light" | "medium" | "heavy" | "success" | "warning" | "error";
    };
    response: {
      triggered: boolean;
    };
  };
  "UI:SHOW_TOAST": {
    request: {
      message: string;
      duration?: "short" | "long";
    };
    response: {
      shown: boolean;
    };
  };
  "NAVIGATION:CLOSE_WEBVIEW": {
    request: {
      reason?: string;
    };
    response: {
      closed: boolean;
    };
  };
  "SHARE:NATIVE_SHARE": {
    request: {
      title: string;
      text?: string;
      url?: string;
    };
    response: {
      shared: boolean;
    };
  };
}

export interface NativeToWebEventMap {
  "LIFECYCLE:APP_STATE_CHANGE": {
    state: "active" | "background" | "inactive";
  };
  "AUTH:TOKEN_UPDATED": {
    accessToken: string | null;
  };
  "NAVIGATION:BACK_PRESSED": {
    canGoBackInWeb: boolean;
  };
  "PUSH:NOTIFICATION_RECEIVED": {
    title: string;
    body: string;
    data?: Record<string, unknown>;
  };
}

export type WebToNativeAction = keyof WebToNativeActionMap;
export type NativeToWebEvent = keyof NativeToWebEventMap;
