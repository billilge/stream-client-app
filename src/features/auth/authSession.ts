import WebViewCookies from "@/../modules/webview-cookies";

import { API_URL } from "@/constants/config";
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from "@/features/auth/refreshTokenStorage";
import type { AuthRefreshError } from "@/features/webview/bridge/messages/auth";

export type RefreshResult = { accessToken: string } | { error: AuthRefreshError };

// 웹은 재발급 답을 10초 기다린다. 그보다 먼저 끝내야 웹이 시간 초과 대신 실제 결과를 받는다.
const REQUEST_TIMEOUT_MS = 8000;

// 리프레시 토큰은 쓸 때마다 바뀌어서(회전), 같은 토큰으로 두 번 부르면 늦은 쪽이 401이 된다.
// 루트·스택 웹뷰가 동시에 요청해도 서버에는 한 번만 보내고 같은 결과를 나눠 준다.
let pendingRefresh: Promise<RefreshResult> | null = null;
let pendingMove: Promise<boolean> | null = null;

const REFRESH_COOKIE_NAME = "refresh_token";
const REFRESH_COOKIE_PATH = "/v1/auth";
// iOS는 쿠키가 응답 직후 바로 반영되지 않을 수 있다.
const COOKIE_READ_ATTEMPTS = 3;
const COOKIE_READ_INTERVAL_MS = 300;

/** 웹뷰의 리프레시 쿠키를 보안 저장소로 옮긴다. 쿠키가 없으면 `false`. */
export function moveRefreshTokenFromCookie(): Promise<boolean> {
  pendingMove ??= moveCookie().finally(() => {
    pendingMove = null;
  });
  return pendingMove;
}

async function moveCookie(): Promise<boolean> {
  const cookieUrl = `${API_URL}${REFRESH_COOKIE_PATH}/`;
  let token: string | null = null;

  for (let attempt = 0; attempt < COOKIE_READ_ATTEMPTS && token === null; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, COOKIE_READ_INTERVAL_MS));
    }
    token = await WebViewCookies.get(cookieUrl, REFRESH_COOKIE_NAME);
  }

  if (token === null) {
    return false;
  }

  await saveRefreshToken(token);
  await WebViewCookies.remove(cookieUrl, REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH);
  return true;
}

export function refreshAccessToken(): Promise<RefreshResult> {
  pendingRefresh ??= requestRefresh().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

/** 서버 로그아웃을 부르고 저장소를 비운다. 서버 호출이 실패해도 앱에서는 로그아웃한다. */
export async function logout(): Promise<void> {
  // 진행 중인 재발급·옮기기가 끝난 뒤 토큰을 저장하면, 비운 저장소에 토큰이 다시 생긴다.
  await Promise.allSettled([pendingRefresh, pendingMove]);

  const refreshToken = await getRefreshToken();

  if (refreshToken !== null) {
    try {
      await postAuth("/v1/auth/logout", { refreshToken });
    } catch (error) {
      console.warn("[auth] 서버 로그아웃 실패", error);
    }
  }

  await clearRefreshToken();
}

async function tryMoveRefreshTokenFromCookie(): Promise<boolean> {
  try {
    return await moveRefreshTokenFromCookie();
  } catch (error) {
    console.warn("[auth] 리프레시 쿠키 옮기기 실패", error);
    return false;
  }
}

async function requestRefresh(): Promise<RefreshResult> {
  let refreshToken = await getRefreshToken();

  // 로그인 직후 옮기지 못했거나, 쿠키 방식 빌드에서 업데이트한 경우.
  if (refreshToken === null && (await tryMoveRefreshTokenFromCookie())) {
    refreshToken = await getRefreshToken();
  }

  if (refreshToken === null) {
    return { error: "INVALID_REFRESH_TOKEN" };
  }

  let response: AuthResponse;

  try {
    response = await postAuth("/v1/auth/refresh", { refreshToken });
  } catch (error) {
    console.warn("[auth] 재발급 요청 실패", error);
    return { error: "NETWORK" };
  }

  // 요청 중에 다시 로그인했으면 저장소에는 새 토큰이 있다. 그 토큰은 건드리지 않는다.
  const isSameToken = (await getRefreshToken()) === refreshToken;

  if (response.status === 401) {
    if (isSameToken) {
      await clearRefreshToken();
    }
    return { error: "INVALID_REFRESH_TOKEN" };
  }

  if (response.status === 503) {
    return { error: "SERVICE_UNAVAILABLE" };
  }

  const tokens = response.ok ? parseTokens(response.body) : null;

  if (tokens === null) {
    console.warn("[auth] 재발급 응답을 해석하지 못함", response.status);
    return { error: "NETWORK" };
  }

  // 저장에 실패하면 다음 재발급은 401이 되지만, 이번 액세스 토큰은 유효하니 그대로 돌려준다.
  try {
    if (isSameToken) {
      await saveRefreshToken(tokens.refreshToken);
    }
  } catch (error) {
    console.warn("[auth] 리프레시 토큰 저장 실패", error);
  }

  return { accessToken: tokens.accessToken };
}

interface AuthResponse {
  status: number;
  ok: boolean;
  body: unknown;
}

// 본문까지 읽은 뒤에 시간 제한을 푼다.
async function postAuth(path: string, body: { refreshToken: string }): Promise<AuthResponse> {
  if (API_URL === "") {
    throw new Error("EXPO_PUBLIC_API_URL이 설정되지 않았습니다");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      body: JSON.stringify(body),
      // 토큰은 본문으로 보낸다. 서버는 본문이 있으면 쿠키를 보지 않는다.
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      method: "POST",
      signal: controller.signal,
    });
    const json: unknown = await response.json().catch(() => null);
    return { body: json, ok: response.ok, status: response.status };
  } finally {
    clearTimeout(timeout);
  }
}

// 응답은 `{ success, code, message, data: { accessToken, refreshToken } }`이다.
function parseTokens(json: unknown): { accessToken: string; refreshToken: string } | null {
  const data = (json as { data?: { accessToken?: unknown; refreshToken?: unknown } } | null)?.data;

  if (typeof data?.accessToken !== "string" || typeof data.refreshToken !== "string") {
    return null;
  }

  return { accessToken: data.accessToken, refreshToken: data.refreshToken };
}
