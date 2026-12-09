export function getErrorMessage(err: unknown, fallback = "알 수 없는 오류"): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === "object" && err !== null) {
    const obj = err as {
      message?: unknown;
      code?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    const parts: string[] = [];
    if (typeof obj.code === "string" && obj.code) parts.push(`[${obj.code}]`);
    if (typeof obj.message === "string" && obj.message) parts.push(obj.message);
    if (typeof obj.hint === "string" && obj.hint) parts.push(`(${obj.hint})`);
    if (parts.length > 0) return parts.join(" ");
  }
  if (typeof err === "string" && err.trim()) {
    return err;
  }
  return fallback;
}
