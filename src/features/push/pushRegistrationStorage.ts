import * as SecureStore from "expo-secure-store";

/** 이 기기의 FCM 토큰을 서버에 마지막으로 등록한 기록. */
export interface PushRegistration {
  fcmToken: string;
  /** 등록한 시각(epoch ms). */
  registeredAt: number;
}

const PUSH_REGISTRATION_KEY = "pushRegistration";

/** 기록이 없거나 읽을 수 없는 형식이면 `null`. 그러면 다시 등록한다. */
export async function getPushRegistration(): Promise<PushRegistration | null> {
  const stored = await SecureStore.getItemAsync(PUSH_REGISTRATION_KEY);
  return stored === null ? null : parsePushRegistration(stored);
}

export function savePushRegistration(registration: PushRegistration): Promise<void> {
  return SecureStore.setItemAsync(PUSH_REGISTRATION_KEY, JSON.stringify(registration));
}

export function clearPushRegistration(): Promise<void> {
  return SecureStore.deleteItemAsync(PUSH_REGISTRATION_KEY);
}

function parsePushRegistration(stored: string): PushRegistration | null {
  let json: unknown;

  try {
    json = JSON.parse(stored);
  } catch {
    // 우리가 쓴 형식이 아니다. 기록이 없는 것과 같게 다룬다.
    return null;
  }

  const { fcmToken, registeredAt } = (json ?? {}) as Record<string, unknown>;

  if (typeof fcmToken !== "string" || typeof registeredAt !== "number") {
    return null;
  }

  return { fcmToken, registeredAt };
}
