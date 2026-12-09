#!/usr/bin/env node
/**
 * Vercel 배포 후 텔레그램 봇 Webhook을 등록하는 스크립트입니다.
 * 사용법:
 *   node scripts/set-webhook.mjs https://your-app.vercel.app
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  const result = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    result[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return result;
}

const env = { ...loadEnvLocal(), ...process.env };
const baseUrl = process.argv[2]?.replace(/\/+$/, "");

if (!baseUrl || !baseUrl.startsWith("https://")) {
  console.error("사용법: node scripts/set-webhook.mjs https://your-app.vercel.app");
  process.exit(1);
}

const token = env.TELEGRAM_BOT_TOKEN;
const secret = env.TELEGRAM_WEBHOOK_SECRET;

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN이 .env.local 또는 환경변수에 없습니다.");
  process.exit(1);
}

const webhookUrl = `${baseUrl}/api/telegram/webhook`;
const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    url: webhookUrl,
    ...(secret ? { secret_token: secret } : {}),
    allowed_updates: ["message", "callback_query"],
  }),
});

const json = await res.json();
console.log("Webhook 등록 결과:", json);
if (!json.ok) process.exit(1);
