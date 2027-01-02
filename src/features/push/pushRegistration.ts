import { deleteToken, getMessaging, getToken } from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";

import { refreshAccessToken } from "@/features/auth/authSession";
import { getRefreshToken } from "@/features/auth/refreshTokenStorage";
import {
  clearPushRegistration,
  getPushRegistration,
  type PushRegistration,
  savePushRegistration,
} from "@/features/push/pushRegistrationStorage";
import { requestApi } from "@/lib/apiRequest";

const FCM_TOKEN_PATH = "/v1/app/members/me/fcm-token";

// 등록하려면 액세스 토큰을 재발급받아야 하고, 그때마다 리프레시 토큰이 바뀐다. 재발급 응답이 유실되면
// 로그인이 풀리므로 앱을 켤 때마다 등록하지 않는다. 서버가 토큰을 잃었을 때를 대비해 이 주기로만 다시 올린다.
const REGISTRATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// 등록·해제가 겹치면 로그아웃한 회원에게 새 토큰이 붙을 수 있다. 부른 순서대로 하나씩 처리한다.
let queue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>): Promise<void> {
  // 푸시는 실패해도 로그인과 화면 사용을 막지 않는다. 여기서 잡아야 뒤에 줄 선 작업도 이어진다.
  queue = queue.then(task).catch((error) => {
    console.warn("[push] FCM 토큰 처리 실패", error);
  });
  return queue;
}

interface RegisterPushOptions {
  /** 방금 로그인했는지. 알림 권한을 묻고, 회원이 바뀌었을 수 있어 기록과 상관없이 등록한다. */
  afterLogin: boolean;
}

/**
 * 이 기기의 FCM 토큰을 로그인한 회원에게 등록한다. 로그인하지 않았거나 알림을 허용하지 않았으면
 * 아무것도 하지 않는다. 실패하면 기록이 남지 않아, 다음에 부를 때 다시 시도한다.
 */
export function registerPush({ afterLogin }: RegisterPushOptions): Promise<void> {
  return enqueue(() => register(afterLogin));
}

/**
 * 이 기기의 FCM 토큰을 지워 이전 회원의 알림이 오지 않게 한다. 서버에는 해제 API가 없고, 서버가 다음에
 * 보낼 때 무효 토큰인 걸 알고 회원에게서 지운다.
 *
 * `loggedOut`(로그아웃 처리)이 끝난 뒤에 지운다. 먼저 지우면 새로 나온 토큰이 `onTokenRefresh`를 타고
 * 아직 로그인 상태인 이전 회원에게 다시 등록된다. 순서는 부른 시점에 정해져, 바로 이어진 로그인의
 * 등록은 해제 뒤에 실행된다.
 */
export function unregisterPush(loggedOut: Promise<void>): Promise<void> {
  return enqueue(async () => {
    await loggedOut;

    try {
      await deleteToken(getMessaging());
    } finally {
      await clearPushRegistration();
    }
  });
}

async function register(afterLogin: boolean): Promise<void> {
  if ((await getRefreshToken()) === null) {
    return;
  }

  // 권한은 로그인 직후에만 묻는다. Android는 한 번 거부해도 또 물을 수 있어, 앱을 켤 때마다 팝업이 뜨게 된다.
  const { status } = afterLogin
    ? await Notifications.requestPermissionsAsync()
    : await Notifications.getPermissionsAsync();

  if (status !== Notifications.PermissionStatus.GRANTED) {
    return;
  }

  const fcmToken = await getToken(getMessaging());

  if (__DEV__) {
    // Firebase 콘솔에서 테스트 메시지를 보낼 때 쓴다.
    console.info("[push] FCM 토큰", fcmToken);
  }

  if (!afterLogin && isUpToDate(await getPushRegistration(), fcmToken)) {
    return;
  }

  const refreshed = await refreshAccessToken();

  if ("error" in refreshed) {
    console.warn("[push] 액세스 토큰을 받지 못해 FCM 토큰을 등록하지 못함", refreshed.error);
    return;
  }

  const response = await requestApi(FCM_TOKEN_PATH, {
    accessToken: refreshed.accessToken,
    body: { fcmToken },
    method: "PATCH",
  });

  if (!response.ok) {
    console.warn("[push] FCM 토큰 등록 실패", response.status);
    return;
  }

  await savePushRegistration({ fcmToken, registeredAt: Date.now() });
}

function isUpToDate(registration: PushRegistration | null, fcmToken: string): boolean {
  return (
    registration !== null &&
    registration.fcmToken === fcmToken &&
    Date.now() - registration.registeredAt < REGISTRATION_TTL_MS
  );
}
