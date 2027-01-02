/**
 * 로그인 유지 — 앱 웹뷰에서는 리프레시 토큰을 앱 보안 저장소에 두고, 재발급도 앱이 한다.
 * 웹은 `ShellInfo.auth`가 있을 때만 이 메시지를 쓴다.
 *
 * 송신·수신부: stream-client-web #277. 표식 문자열과 payload 필드 이름은 양쪽이 맞춰야 한다.
 */

import { toRecord } from "@/features/webview/bridge/messages/payload";

// 웹 → 앱

/** 로그인을 마쳤다. 앱이 웹뷰의 리프레시 쿠키를 보안 저장소로 옮긴다. */
export const AUTH_LOGGED_IN_MESSAGE_TYPE = "auth.loggedIn";
export const AUTH_REFRESH_REQUEST_MESSAGE_TYPE = "auth.refreshRequest";
/** 로그아웃·탈퇴. 앱이 서버 로그아웃을 부르고 보안 저장소를 비운다. */
export const AUTH_LOGOUT_MESSAGE_TYPE = "auth.logout";

// 앱 → 웹

export const AUTH_REFRESH_RESULT_MESSAGE_TYPE = "auth.refreshResult";

export interface AuthRefreshRequestPayload {
  requestId: string;
}

/** 웹은 `INVALID_REFRESH_TOKEN`일 때만 로그아웃한다. 나머지는 잠깐의 장애일 수 있다. */
export type AuthRefreshError = "INVALID_REFRESH_TOKEN" | "SERVICE_UNAVAILABLE" | "NETWORK";

export interface AuthRefreshResultPayload {
  requestId: string;
  accessToken: string | null;
  error: AuthRefreshError | null;
}

// 웹이 만드는 짝짓기 값이라 길 이유가 없다.
const MAX_REQUEST_ID_LENGTH = 100;

/** 필드가 없는 payload(loggedIn·logout)를 확인한다. 형식이 맞지 않으면 `null`. */
export function parseAuthEmptyPayload(payload: unknown): Record<string, never> | null {
  return toRecord(payload) === null ? null : {};
}

/** 형식이 맞지 않으면 `null`. */
export function parseAuthRefreshRequestPayload(payload: unknown): AuthRefreshRequestPayload | null {
  const record = toRecord(payload);

  if (record === null) {
    return null;
  }

  const { requestId } = record;

  if (
    typeof requestId !== "string" ||
    requestId.length === 0 ||
    requestId.length > MAX_REQUEST_ID_LENGTH
  ) {
    return null;
  }

  return { requestId };
}
