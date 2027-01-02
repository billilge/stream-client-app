/**
 * 웹뷰로 띄울 stream-client-web 주소.
 *
 * 개발 중에는 실행 환경(시뮬레이터·에뮬레이터·실제 기기)마다 가리켜야 하는 주소가 달라
 * 커밋에 박을 수 없으므로 `.env.local`의 `EXPO_PUBLIC_WEB_URL`로 주입한다.
 * 환경별 주소는 `docs/local-development.md` 참고.
 */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "";

export const KCONNECT_URL = process.env.EXPO_PUBLIC_KCONNECT_URL ?? "";

/**
 * 앱이 재발급·로그아웃을 부르는 API 주소. 로그인 때 서버가 심은 리프레시 쿠키도 이 주소에서 읽으므로
 * 웹이 API를 부르는 주소와 같아야 한다.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
