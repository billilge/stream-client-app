import { API_URL } from "@/constants/config";

// 웹은 재발급 답을 10초 기다린다. 그보다 먼저 끝내야 웹이 시간 초과 대신 실제 결과를 받는다.
const REQUEST_TIMEOUT_MS = 8000;

interface ApiRequestOptions {
  method: "PATCH" | "POST";
  body: Record<string, unknown>;
  /** 로그인이 필요한 API에 넣는다. */
  accessToken?: string;
}

export interface ApiResponse {
  status: number;
  ok: boolean;
  body: unknown;
}

/**
 * 앱이 stream-server를 직접 부를 때 쓴다. 4xx·5xx는 던지지 않고 `status`로 돌려준다.
 * 네트워크 오류·시간 초과는 던진다.
 */
export async function requestApi(
  path: string,
  { method, body, accessToken }: ApiRequestOptions,
): Promise<ApiResponse> {
  if (API_URL === "") {
    throw new Error("EXPO_PUBLIC_API_URL이 설정되지 않았습니다");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };

  if (accessToken !== undefined) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  // 본문까지 읽은 뒤에 시간 제한을 푼다.
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      body: JSON.stringify(body),
      // 토큰은 본문·헤더로 보낸다. 웹뷰 쿠키가 같이 실리지 않게 한다.
      credentials: "omit",
      headers,
      method,
      signal: controller.signal,
    });
    const json: unknown = await response.json().catch(() => null);
    return { body: json, ok: response.ok, status: response.status };
  } finally {
    clearTimeout(timeout);
  }
}
