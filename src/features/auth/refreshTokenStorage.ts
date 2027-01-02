import * as SecureStore from "expo-secure-store";

// iOS 키체인·Android Keystore로 암호화해 저장한다. 웹 스크립트는 여기 닿지 못한다.
const REFRESH_TOKEN_KEY = "refreshToken";

export function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export function saveRefreshToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export function clearRefreshToken(): Promise<void> {
  return SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
