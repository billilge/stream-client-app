package expo.modules.webviewcookies

import android.webkit.CookieManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WebViewCookiesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WebViewCookies")

    AsyncFunction("get") { url: String, name: String ->
      val header = CookieManager.getInstance().getCookie(url) ?: return@AsyncFunction null
      header.split(";")
        .map { it.trim() }
        .firstOrNull { it.startsWith("$name=") }
        ?.substring(name.length + 1)
    }.runOnQueue(Queues.MAIN)

    // 쿠키 하나만 지우는 API가 없어 만료된 쿠키로 덮어쓴다.
    AsyncFunction("remove") { url: String, name: String, path: String, promise: Promise ->
      val manager = CookieManager.getInstance()
      val secure = if (url.startsWith("https://")) "; Secure" else ""
      manager.setCookie(url, "$name=; Path=$path; Max-Age=0$secure") {
        manager.flush()
        promise.resolve(null)
      }
    }.runOnQueue(Queues.MAIN)
  }
}
