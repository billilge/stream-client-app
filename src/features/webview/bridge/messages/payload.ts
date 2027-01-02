// payload는 필드가 없어도 항상 객체로 온다(`{}`). 객체가 아니면(배열 포함) 우리 메시지가 아니다.
export function toRecord(payload: unknown): Record<string, unknown> | null {
  return typeof payload === "object" && payload !== null && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
}
