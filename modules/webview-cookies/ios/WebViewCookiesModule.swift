import ExpoModulesCore
import WebKit

public class WebViewCookiesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WebViewCookies")

    AsyncFunction("get") { (url: URL, name: String, promise: Promise) in
      WKWebsiteDataStore.default().httpCookieStore.getAllCookies { cookies in
        let cookie = cookies.first { $0.name == name && Self.matches($0, url) }
        promise.resolve(cookie?.value)
      }
    }.runOnQueue(.main)

    AsyncFunction("remove") { (url: URL, name: String, path: String, promise: Promise) in
      let store = WKWebsiteDataStore.default().httpCookieStore
      store.getAllCookies { cookies in
        let targets = cookies.filter { $0.name == name && $0.path == path && Self.matches($0, url) }
        let group = DispatchGroup()
        for cookie in targets {
          group.enter()
          store.delete(cookie) { group.leave() }
        }
        group.notify(queue: .main) { promise.resolve(nil) }
      }
    }.runOnQueue(.main)
  }

  private static func matches(_ cookie: HTTPCookie, _ url: URL) -> Bool {
    guard let host = url.host else {
      return false
    }
    let domain = cookie.domain.hasPrefix(".") ? String(cookie.domain.dropFirst()) : cookie.domain
    return (host == domain || host.hasSuffix("." + domain)) && url.path.hasPrefix(cookie.path)
  }
}
