import { getMessaging, onTokenRefresh } from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import { registerPush } from "@/features/push/pushRegistration";

// 서버는 채널을 지정하지 않고 보낸다. 백그라운드 알림도 이 채널로 오도록 firebase.json의
// `messaging_android_notification_channel_id`와 같은 값이어야 한다.
const PUSH_CHANNEL_ID = "default";

/** 푸시 알림을 준비한다. 특정 화면이 아니라 앱 전체의 일이라 루트 레이아웃에서 한 번만 부른다. */
export function usePushNotifications(): void {
  useEffect(() => {
    createPushChannel().catch((error) => {
      console.warn("[push] 알림 채널 생성 실패", error);
    });

    registerPush({ afterLogin: false });

    // 설정 앱에서 알림을 켜고 돌아온 경우와, 네트워크 문제로 등록하지 못한 경우를 여기서 다시 등록한다.
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        registerPush({ afterLogin: false });
      }
    });

    const unsubscribeTokenRefresh = onTokenRefresh(getMessaging(), () => {
      registerPush({ afterLogin: false });
    });

    return () => {
      appStateSubscription.remove();
      unsubscribeTokenRefresh();
    };
  }, []);
}

async function createPushChannel(): Promise<void> {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    // 사용하는 중에도 화면 위에 배너로 뜨는 중요도다.
    importance: Notifications.AndroidImportance.HIGH,
    name: "알림",
  });
}
