import { NextRequest, NextResponse } from "next/server";
import { getStudyDashboardData } from "@/lib/card-service";
import { sendMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cronSecret =
    process.env.CRON_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chatId = process.env.TELEGRAM_ALLOWED_CHAT_ID?.split(",")[0]?.trim();
  if (!chatId) {
    return NextResponse.json({
      skipped: true,
      reason: "TELEGRAM_ALLOWED_CHAT_ID가 설정되지 않았습니다.",
    });
  }

  try {
    const { stats } = await getStudyDashboardData();
    if (stats.dueCount === 0) {
      return NextResponse.json({ ok: true, sent: false, dueCount: 0 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    await sendMessage(
      chatId,
      [
        "☀️ <b>오늘의 일본어 복습 알림</b>",
        "",
        `복습 대기 카드가 <b>${stats.dueCount}장</b> 있습니다!`,
        stats.streakDays > 0
          ? `🔥 현재 <b>${stats.streakDays}일 연속</b> 학습 중이에요.`
          : "오늘 딱 3분만 복습해 볼까요?",
      ].join("\n"),
      appUrl && appUrl.startsWith("https://")
        ? {
            inline_keyboard: [
              [{ text: "📱 지금 복습하기", url: `${appUrl}/study` }],
            ],
          }
        : undefined
    );

    return NextResponse.json({ ok: true, sent: true, dueCount: stats.dueCount });
  } catch (err) {
    console.error("[GET /api/cron/remind]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "알림 발송 실패" },
      { status: 500 }
    );
  }
}
