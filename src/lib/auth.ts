import { cookies } from "next/headers";
import crypto from "node:crypto";

const COOKIE_NAME = "jp_anki_pin_session";

function computeSessionToken(pin: string): string {
  return crypto
    .createHmac("sha256", `${pin}:jp-anki-auth-v1`)
    .update(process.env.TELEGRAM_WEBHOOK_SECRET || "local-salt")
    .digest("hex");
}

export function isPinEnabled(): boolean {
  return Boolean(process.env.APP_PIN && process.env.APP_PIN.trim().length > 0);
}

export function verifyPin(inputPin: string): boolean {
  const configured = process.env.APP_PIN?.trim();
  if (!configured) return true;
  return inputPin.trim() === configured;
}

export async function isAuthenticated(): Promise<boolean> {
  const configured = process.env.APP_PIN?.trim();
  if (!configured) return true;

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return false;

  const expected = computeSessionToken(configured);
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export async function setAuthCookie(): Promise<void> {
  const configured = process.env.APP_PIN?.trim();
  if (!configured) return;

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, computeSessionToken(configured), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90 days
  });
}

export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
