# 로컬 실행 가이드

> 이 앱은 `stream-client-web`을 WebView로 띄우는 셸이다. 따라서 **웹 서버와 앱을 함께 띄워야** 화면이 보인다.

---

## 1. 준비

```bash
corepack enable
pnpm install
cp .env.example .env.local
```

`.env.local`의 `EXPO_PUBLIC_WEB_URL`에 웹 주소를 넣는다. **실행 환경마다 주소가 다르다** — 아래 표 참고.

| 실행 환경 | 웹 주소 | 비고 |
| --- | --- | --- |
| iOS 시뮬레이터 | `http://localhost:5173` | 시뮬레이터가 맥의 네트워크를 그대로 쓴다 |
| Android 에뮬레이터 | `http://10.0.2.2:5173` | `10.0.2.2`가 호스트 PC의 `localhost`에 매핑된다 |
| 실제 기기 | `http://{개발 PC의 LAN IP}:5173` | 기기와 PC가 같은 네트워크에 있어야 한다 |

웹까지 직접 띄우기 번거로우면 배포된 dev 환경(`https://dev.stream.billilge.site`)을 가리켜도 된다. 이 경우 아래 "2. 웹 서버 띄우기"는 건너뛴다. 다만 웹을 고치면서 보려면 로컬 주소를 써야 한다.

배포 빌드(`eas build`)는 `.env.local`이 아니라 `eas.json`의 프로필별 `env`로 주소를 주입한다 — [README](../README.md#배포-빌드의-웹-주소) 참고.

`EXPO_PUBLIC_API_URL`과 `EXPO_PUBLIC_KCONNECT_URL`은 팀 내부 문서의 값을 넣는다. 로컬 웹(Vite 프록시)을 쓰면 `EXPO_PUBLIC_API_URL`은 웹 주소와 같게 둔다.

LAN IP 확인:

```bash
ipconfig getifaddr en0   # 유선이면 en1 등 다른 인터페이스일 수 있다
```

## 2. 웹 서버 띄우기

별도 터미널에서 `stream-client-web`을 실행한다.

```bash
cd ../stream-client-web
pnpm dev
```

**실제 기기로 볼 때는 `--host`가 필요하다.** Vite dev 서버는 기본적으로 `localhost`에만 바인딩해서 다른 기기에서 닿지 않는다.

```bash
pnpm dev --host
```

## 3. 앱 실행

Expo Go로는 열리지 않는다. 보안 저장소·웹뷰 쿠키 네이티브 모듈이 있어 개발 빌드가 필요하다.

처음 한 번, 그리고 네이티브 코드(`modules/`, 네이티브 라이브러리)가 바뀌면 빌드해서 설치한다.

```bash
npx expo run:android   # Android 에뮬레이터·USB로 연결한 기기
npx expo run:ios       # iOS 시뮬레이터
```

그 뒤로는 개발 서버만 띄우면 설치된 개발 빌드가 붙는다.

```bash
pnpm start
```

`.env.local`을 고쳤으면 **Expo 개발 서버를 재시작해야 반영된다.** `EXPO_PUBLIC_*` 값은 번들 시점에 주입되기 때문이다.

---

## 실행 환경별 준비물

### 실제 기기

Android는 USB 디버깅을 켜고 연결한 뒤 `npx expo run:android`를 실행한다. iOS 기기는 Apple 개발자 계정으로 서명해야 한다. 기기와 PC가 같은 와이파이에 있어야 개발 서버에 붙는다.

### iOS 시뮬레이터

**Xcode가 필요하다** (App Store에서 설치, 용량이 크고 시간이 오래 걸린다). Command Line Tools만으로는 시뮬레이터가 없다.

```bash
xcode-select -p                          # /Applications/Xcode.app/... 이 나와야 한다
xcrun simctl list devices available      # 사용 가능한 시뮬레이터 목록
npx expo run:ios
```

`xcode-select -p`가 `/Library/Developer/CommandLineTools`를 가리키면 Xcode 설치 후 아래를 실행한다.

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

### Android 에뮬레이터

**Android Studio가 필요하다.** 설치 후 Device Manager에서 가상 기기(AVD)를 하나 만든다. 빌드에는 JDK 17과 `ANDROID_HOME`(보통 `~/Library/Android/sdk`)이 필요하다.

```bash
emulator -list-avds   # 만든 AVD 목록
npx expo run:android
```

### 웹 (`pnpm web`)

브라우저에서 `react-native-web`으로 렌더링된다. 화면 확인용으로는 쓸 수 있지만 **하드웨어 백 버튼, 외부 링크 처리 같은 네이티브 동작은 검증되지 않는다.** 최종 확인은 기기나 시뮬레이터에서 한다.

---

## 확인할 것

셸이 제대로 동작하는지 보려면 아래를 확인한다.

- [ ] 웹 화면이 뜨는가
- [ ] 로드 중 스피너가 보이고, 로드되면 사라지는가
- [ ] Bottom Nav로 화면을 옮긴 뒤 **Android 하드웨어 백 버튼**이 앱 종료가 아니라 웹 뒤로 가기로 동작하는가 (Android 전용)
- [ ] 네트워크를 끊고 앱을 다시 열면 오류 화면과 `다시 시도` 버튼이 뜨는가
- [ ] 외부 도메인 링크가 웹뷰 안이 아니라 시스템 브라우저로 열리는가

> 현재 웹의 `ScreenLayout`이 `375x812` 고정 프레임이라 화면이 꽉 차지 않고 가운데 정렬된 채 여백이 생긴다. 알려진 사항이며 web 레포에서 별도로 대응한다.

## 로그인 확인

앱 웹뷰에서는 리프레시 토큰을 앱 보안 저장소에 둔다. 로그인하면 서버가 웹뷰에 심은 `refresh_token` 쿠키를 앱이 보안 저장소로 옮기고, 재발급·로그아웃은 웹이 브리지로 앱에 맡긴다.

로그인은 **배포된 dev 웹**으로 확인한다. 로컬 웹은 K-CONNECT redirect 주소가 `localhost:5173`만 등록돼 있어 에뮬레이터(`10.0.2.2`)·실제 기기에서 로그인이 거부된다. 로컬 서버를 `http`로 쓸 때는 `AUTH_COOKIE_SECURE=false`를 넣어야 쿠키가 저장된다.

- [ ] 로그인 후 스택 화면이 로그인 화면 없이 같은 계정으로 뜨는가
- [ ] 액세스 토큰이 만료돼도 로그아웃되지 않는가
- [ ] 앱을 완전히 끄고 다시 열어도 로그인이 유지되는가
- [ ] 로그아웃 후 다시 열면 로그인 화면이 뜨는가

## 푸시 알림 확인

저장소 루트에 Firebase 설정 파일 `google-services.json`(Android)과 `GoogleService-Info.plist`(iOS)가 있어야 빌드된다. 서버가 쓰는 것과 **같은 Firebase 프로젝트**에서 받은 파일이어야 한다.

로그인하면 앱이 알림 권한을 묻고, 허용하면 FCM 토큰을 서버에 직접 등록한다. 같은 토큰은 7일 동안 다시 등록하지 않는다. **실제 기기**로 확인한다. Android 에뮬레이터는 Google Play가 들어 있는 이미지에서만 받을 수 있다.

앱에서만 확인하려면 개발 서버 로그의 `[push] FCM 토큰` 값을 Firebase 콘솔의 "테스트 메시지 보내기"에 넣는다. 서버까지 확인하려면 서버 환경 변수가 `PUSH_TYPE=fcm`이어야 한다. 기본값 `log`는 로그만 남긴다.

- [ ] 앱을 보고 있을 때, 백그라운드일 때, 완전히 껐을 때 알림이 한 번씩만 뜨는가
- [ ] 로그아웃한 기기에 이전 회원의 알림이 오지 않는가
- [ ] 권한을 거부해도 로그인과 화면 이동이 그대로 되는가

---

## 잘 안 될 때

| 증상 | 원인 / 해결 |
| --- | --- |
| "웹 주소가 설정되지 않았습니다" 화면 | `.env.local`에 `EXPO_PUBLIC_WEB_URL`이 없다. 채운 뒤 Expo 서버를 **재시작**한다 |
| "페이지를 불러오지 못했습니다" 화면 | 웹 dev 서버가 꺼져 있거나, 주소가 실행 환경과 맞지 않는다(위 표 확인) |
| 실제 기기에서만 안 닿는다 | 웹을 `pnpm dev --host`로 띄웠는지, 기기와 PC가 같은 네트워크인지, 맥 방화벽이 막고 있지 않은지 확인 |
| `.env.local`을 고쳤는데 그대로다 | `EXPO_PUBLIC_*`은 번들 시점에 주입된다. Expo 개발 서버를 재시작한다 |
| 빌드가 `GoogleService-Info.plist`나 `google-services.json`이 없다며 멈춘다 | 저장소 루트에 Firebase 설정 파일이 없다. "푸시 알림 확인" 참고 |
| 알림이 오지 않는다 | 기기 설정에서 알림이 꺼져 있거나, 서버가 `PUSH_TYPE=log`이거나, 같은 계정으로 다른 기기에서 로그인했다(서버는 회원당 기기 하나만 저장한다) |
| LAN IP가 자꾸 바뀐다 | 공유기가 DHCP로 새 IP를 준 것이다. `ipconfig getifaddr en0`로 다시 확인해 `.env.local`을 갱신한다 |

> iOS 개발 빌드에서 로컬 `http://` 웹에 접속하려면 ATS 예외 설정이 필요할 수 있다. 아직 확인하지 않았다.
