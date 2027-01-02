import type { RefObject } from "react";
import type { WebView } from "react-native-webview";

import { API_URL } from "@/constants/config";
import {
  logout,
  moveRefreshTokenFromCookie,
  type RefreshResult,
  refreshAccessToken,
} from "@/features/auth/authSession";
import { registerPush, unregisterPush } from "@/features/push/pushRegistration";
import { type BridgeHandlers, sendBridgeMessage } from "@/features/webview/bridge/bridge";
import {
  AUTH_REFRESH_RESULT_MESSAGE_TYPE,
  type AuthRefreshResultPayload,
} from "@/features/webview/bridge/messages/auth";

// API 주소가 없으면 앱이 재발급할 수 없어서 표시하지 않는다. 그러면 웹이 쿠키로 직접 재발급한다.
export const AUTH_SHELL_INFO: { auth?: 1 } = API_URL === "" ? {} : { auth: 1 };

/** 웹뷰마다 붙이는 auth 핸들러. 재발급 결과는 요청한 웹뷰로 보낸다. */
export function createAuthHandlers(webViewRef: RefObject<WebView | null>): BridgeHandlers {
  return {
    "auth.loggedIn": () => {
      moveRefreshTokenFromCookie()
        .then((isMoved) => {
          // 옮기지 못했으면 저장소가 비었거나 이전 회원의 토큰이 남아 있어 등록하지 않는다.
          if (isMoved) {
            registerPush({ afterLogin: true });
          }
        })
        .catch((error) => {
          console.warn("[auth] 리프레시 쿠키 옮기기 실패", error);
        });
    },
    "auth.logout": () => {
      const loggedOut = logout().catch((error) => {
        console.warn("[auth] 로그아웃 처리 실패", error);
      });
      unregisterPush(loggedOut);
    },
    "auth.refreshRequest": ({ requestId }) => {
      refreshAccessToken()
        .catch((error): RefreshResult => {
          console.warn("[auth] 재발급 처리 실패", error);
          return { error: "NETWORK" };
        })
        .then((result) => {
          sendBridgeMessage(
            webViewRef.current,
            AUTH_REFRESH_RESULT_MESSAGE_TYPE,
            toResultPayload(requestId, result),
          );
        });
    },
  };
}

function toResultPayload(requestId: string, result: RefreshResult): AuthRefreshResultPayload {
  return "accessToken" in result
    ? { accessToken: result.accessToken, error: null, requestId }
    : { accessToken: null, error: result.error, requestId };
}
