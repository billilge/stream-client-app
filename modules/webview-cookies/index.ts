import { requireNativeModule } from "expo";

interface WebViewCookiesModule {
  get(url: string, name: string): Promise<string | null>;
  remove(url: string, name: string, path: string): Promise<void>;
}

// 웹뷰 쿠키 저장소(Android CookieManager, iOS WKHTTPCookieStore)를 읽고 지운다.
export default requireNativeModule<WebViewCookiesModule>("WebViewCookies");
