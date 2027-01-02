import {
  getMessaging,
  onMessage,
  onTokenRefresh,
  type RemoteMessage,
} from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import { registerPush } from "@/features/push/pushRegistration";

// 앱을 쓰는 중에 온 알림도 띄운다. 정하지 않으면 expo-notifications는 포그라운드 알림을 표시하지 않는다.
const FOREGROUND_BEHAVIOR: Notifications.NotificationBehavior = {
  shouldPlaySound: true,
  shouldSetBadge: false,
  shouldShowBanner: true,
  shouldShowList: true,
};

// 서버는 채널을 지정하지 않고 보낸다. 백그라운드 알림도 이 채널로 오도록 firebase.json의
// `messaging_android_notification_channel_id`와 같은 값이어야 한다.
const PUSH_CHANNEL_ID = "default";

/** 푸시 알림을 준비한다. 특정 화면이 아니라 앱 전체의 일이라 루트 레이아웃에서 한 번만 부른다. */
export function usePushNotifications(): void {
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => FOREGROUND_BEHAVIOR,
    });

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

    // iOS에서도 불리지만 iOS는 OS가 위 설정대로 표시한다. 둘 다 띄우면 알림이 두 번 뜬다.
    const unsubscribeMessage = onMessage(getMessaging(), (message) => {
      if (Platform.OS === "android") {
        presentMessage(message).catch((error) => {
          console.warn("[push] 알림 표시 실패", error);
        });
      }
    });

    return () => {
      appStateSubscription.remove();
      unsubscribeTokenRefresh();
      unsubscribeMessage();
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

// Android는 앱을 쓰는 중에 온 원격 알림을 표시하지 않아, 같은 내용의 로컬 알림을 직접 띄운다.
async function presentMessage({ data, notification }: RemoteMessage): Promise<void> {
  if (notification === undefined) {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    content: { body: notification.body, data, title: notification.title },
    trigger: { channelId: PUSH_CHANNEL_ID },
  });
}
