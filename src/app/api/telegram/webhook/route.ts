import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase";
import {
  generateCardsFromInput,
  regenerateExampleForCard,
} from "@/lib/gemini";
import {
  findExistingCardByWord,
  getStudyDashboardData,
  insertCandidateCard,
} from "@/lib/card-service";
import {
  answerCallbackQuery,
  editMessageText,
  escapeHtml,
  sendChatAction,
  sendMessage,
} from "@/lib/telegram";
import { getErrorMessage } from "@/lib/error-utils";
import type {
  CardRecord,
  GeneratedCandidate,
  PendingDraftRecord,
} from "@/types/card";

interface TelegramUpdate {
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      message_id: number;
      chat: { id: number };
    };
  };
}

function formatSavedCardMessage(card: CardRecord, prefix = "✅ 카드가 저장되었습니다!"): string {
  const lines = [
    prefix,
    "",
    `<b>${escapeHtml(card.word)}</b>  (${escapeHtml(card.reading)})` +
      (card.pos ? `  <i>[${escapeHtml(card.pos)}]</i>` : ""),
    `💡 ${escapeHtml(card.meaning_ko)}`,
  ];

  if (card.example_ja) {
    lines.push("", `📝 ${escapeHtml(card.example_ja)}`);
    if (card.example_ko) {
      lines.push(`   ${escapeHtml(card.example_ko)}`);
    }
  }

  if (card.nuance_note) {
    lines.push("", `💬 ${escapeHtml(card.nuance_note)}`);
  }

  if (card.user_context) {
    lines.push(`📌 메모: ${escapeHtml(card.user_context)}`);
  }

  return lines.join("\n");
}

function savedCardKeyboard(cardId: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const rows: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [
    [
      { text: "🔄 예문 바꾸기", callback_data: `regen:${cardId}` },
      { text: "🗑️ 삭제", callback_data: `del:${cardId}` },
    ],
  ];
  if (appUrl && appUrl.startsWith("https://")) {
    rows.push([{ text: "📱 앱에서 복습하기", url: `${appUrl}/study` }]);
  }
  return { inline_keyboard: rows };
}

function isAllowedChat(chatId: number): boolean {
  const allowed = process.env.TELEGRAM_ALLOWED_CHAT_ID?.trim();
  if (!allowed) return true;
  const allowedIds = allowed.split(",").map((s) => s.trim());
  return allowedIds.includes(String(chatId));
}

async function handleTextMessage(chatId: number, text: string) {
  const trimmed = text.trim();

  // Always allow /id so the owner can easily find their chat_id
  if (trimmed === "/id") {
    await sendMessage(
      chatId,
      `🆔 현재 채팅 ID: <code>${chatId}</code>\n\n이 값을 <code>TELEGRAM_ALLOWED_CHAT_ID</code> 환경변수에 넣으면 본인만 봇을 사용할 수 있습니다.`
    );
    return;
  }

  if (!isAllowedChat(chatId)) {
    await sendMessage(chatId, "⛔ 허가되지 않은 사용자입니다.");
    return;
  }

  if (trimmed === "/start" || trimmed === "/help") {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    const msg = [
      "🇯🇵 <b>일상 일본어 단어장 봇</b>",
      "",
      "궁금한 일본어 표현을 편하게 보내주세요!",
      "• 한국어 발음 그대로: <code>니가이? 니갓떼이루?</code>",
      "• 일본어 원문: <code>懐かしい</code>",
      "• 한국어 뜻: <code>어색하다 일본어로</code>",
      "• 상황 메모 추가: <code>니가이 - 오늘 맥주 마시다 들음</code>",
      "",
      "명령어: /stats (학습 현황), /id (채팅 ID 확인)",
    ].join("\n");

    await sendMessage(
      chatId,
      msg,
      appUrl && appUrl.startsWith("https://")
        ? { inline_keyboard: [[{ text: "📱 단어장 앱 열기", url: appUrl }]] }
        : undefined
    );
    return;
  }

  if (trimmed === "/stats") {
    const { stats } = await getStudyDashboardData();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    await sendMessage(
      chatId,
      [
        "📊 <b>학습 현황</b>",
        `• 오늘 복습 대기: <b>${stats.dueCount}장</b>`,
        `• 오늘 완료: <b>${stats.reviewedToday}회</b>`,
        `• 연속 학습: <b>${stats.streakDays}일</b>`,
        `• 전체 단어: <b>${stats.totalCards}장</b>`,
      ].join("\n"),
      appUrl && appUrl.startsWith("https://")
        ? { inline_keyboard: [[{ text: "🔥 복습 시작하기", url: `${appUrl}/study` }]] }
        : undefined
    );
    return;
  }

  await sendChatAction(chatId, "typing");

  const result = await generateCardsFromInput(trimmed);

  // Case 1: Single clear candidate
  if (!result.is_ambiguous && result.candidates.length === 1) {
    const candidate = result.candidates[0];
    const existing = await findExistingCardByWord(candidate.word);

    if (existing) {
      await sendMessage(
        chatId,
        formatSavedCardMessage(
          existing,
          "ℹ️ 이미 단어장에 있는 표현입니다!"
        ),
        {
          inline_keyboard: [
            [
              {
                text: "🔁 오늘 복습 큐에 다시 올리기",
                callback_data: `requeue:${existing.id}`,
              },
            ],
          ],
        }
      );
      return;
    }

    const saved = await insertCandidateCard(candidate, {
      sourceInput: trimmed,
      userContext: result.user_context,
    });

    await sendMessage(
      chatId,
      formatSavedCardMessage(saved),
      savedCardKeyboard(saved.id)
    );
    return;
  }

  // Case 2: Multiple or ambiguous candidates -> save draft & ask via inline buttons
  const supabase = getSupabaseServer();
  const { data: draft, error } = await supabase
    .from("pending_drafts")
    .insert({
      telegram_chat_id: chatId,
      source_input: trimmed,
      candidates: result.candidates,
      user_context: result.user_context,
    })
    .select("*")
    .single();

  if (error) throw error;
  const draftRecord = draft as PendingDraftRecord;

  const lines = [
    `🤔 <b>어떤 표현을 카드로 만들까요?</b>`,
    result.clarification_note
      ? `<i>${escapeHtml(result.clarification_note)}</i>`
      : "",
    "",
  ].filter(Boolean);

  result.candidates.forEach((c, idx) => {
    lines.push(
      `<b>${idx + 1}. ${escapeHtml(c.word)}</b> (${escapeHtml(c.reading)})`,
      `   💡 ${escapeHtml(c.meaning_ko)}`,
      `   📝 ${escapeHtml(c.example_ja)}`,
      `   ↳ ${escapeHtml(c.example_ko)}`,
      ""
    );
  });

  if (result.user_context) {
    lines.push(`📌 메모: ${escapeHtml(result.user_context)}`);
  }

  const pickButtons = result.candidates.map((c, idx) => ({
    text: `${idx + 1}. ${c.word} 저장`,
    callback_data: `pick:${draftRecord.id}:${idx}`,
  }));

  const keyboardRows = [
    pickButtons.slice(0, 2),
    ...(pickButtons.length > 2 ? [pickButtons.slice(2)] : []),
    [
      { text: "📦 전부 저장", callback_data: `pick_all:${draftRecord.id}` },
      { text: "❌ 취소", callback_data: `cancel:${draftRecord.id}` },
    ],
  ];

  await sendMessage(chatId, lines.join("\n"), {
    inline_keyboard: keyboardRows,
  });
}

async function handleCallbackQuery(
  callbackId: string,
  chatId: number,
  messageId: number,
  data: string
) {
  if (!isAllowedChat(chatId)) {
    await answerCallbackQuery(callbackId, "허가되지 않은 사용자입니다.");
    return;
  }

  const supabase = getSupabaseServer();
  const [action, targetId, extra] = data.split(":");

  if (action === "pick" || action === "pick_all") {
    const { data: draft, error } = await supabase
      .from("pending_drafts")
      .select("*")
      .eq("id", targetId)
      .maybeSingle();

    if (error || !draft) {
      await answerCallbackQuery(callbackId, "이미 처리되었거나 만료된 요청입니다.");
      return;
    }

    const draftRecord = draft as PendingDraftRecord;
    const candidates = draftRecord.candidates as GeneratedCandidate[];
    const selected: GeneratedCandidate[] =
      action === "pick_all"
        ? candidates
        : candidates[Number(extra)]
          ? [candidates[Number(extra)]]
          : [];

    if (selected.length === 0) {
      await answerCallbackQuery(callbackId, "유효하지 않은 선택입니다.");
      return;
    }

    const savedCards: CardRecord[] = [];
    const skippedWords: string[] = [];

    for (const candidate of selected) {
      const existing = await findExistingCardByWord(candidate.word);
      if (existing) {
        skippedWords.push(candidate.word);
        continue;
      }
      const saved = await insertCandidateCard(candidate, {
        sourceInput: draftRecord.source_input,
        userContext: draftRecord.user_context,
      });
      savedCards.push(saved);
    }

    await supabase.from("pending_drafts").delete().eq("id", targetId);

    if (savedCards.length === 1 && skippedWords.length === 0) {
      await editMessageText(
        chatId,
        messageId,
        formatSavedCardMessage(savedCards[0]),
        savedCardKeyboard(savedCards[0].id)
      );
      await answerCallbackQuery(callbackId, "카드 저장 완료!");
      return;
    }

    const summaryLines: string[] = [];
    if (savedCards.length > 0) {
      summaryLines.push(`✅ <b>${savedCards.length}장의 카드가 저장되었습니다!</b>`, "");
      for (const c of savedCards) {
        summaryLines.push(
          `• <b>${escapeHtml(c.word)}</b> (${escapeHtml(c.reading)}) — ${escapeHtml(c.meaning_ko)}`
        );
      }
    }
    if (skippedWords.length > 0) {
      summaryLines.push(
        "",
        `ℹ️ 이미 있던 단어(건너뜀): ${escapeHtml(skippedWords.join(", "))}`
      );
    }

    await editMessageText(chatId, messageId, summaryLines.join("\n"));
    await answerCallbackQuery(callbackId, "처리 완료!");
    return;
  }

  if (action === "cancel") {
    await supabase.from("pending_drafts").delete().eq("id", targetId);
    await editMessageText(chatId, messageId, "🗑️ 카드 생성이 취소되었습니다.");
    await answerCallbackQuery(callbackId, "취소됨");
    return;
  }

  if (action === "regen") {
    const { data: card } = await supabase
      .from("cards")
      .select("*")
      .eq("id", targetId)
      .maybeSingle();

    if (!card) {
      await answerCallbackQuery(callbackId, "카드를 찾을 수 없습니다.");
      return;
    }

    await answerCallbackQuery(callbackId, "새 예문 생성 중...");
    const current = card as CardRecord;
    const regenerated = await regenerateExampleForCard(
      current.word,
      current.reading,
      current.meaning_ko,
      current.example_ja
    );

    const { data: updated, error } = await supabase
      .from("cards")
      .update(regenerated)
      .eq("id", targetId)
      .select("*")
      .single();

    if (error || !updated) return;

    await editMessageText(
      chatId,
      messageId,
      formatSavedCardMessage(updated as CardRecord, "🔄 예문이 변경되었습니다!"),
      savedCardKeyboard(targetId)
    );
    return;
  }

  if (action === "del") {
    await supabase.from("cards").delete().eq("id", targetId);
    await editMessageText(chatId, messageId, "🗑️ 카드가 삭제되었습니다.");
    await answerCallbackQuery(callbackId, "삭제 완료");
    return;
  }

  if (action === "requeue") {
    await supabase
      .from("cards")
      .update({ due: new Date().toISOString() })
      .eq("id", targetId);
    await answerCallbackQuery(callbackId, "오늘 복습 큐에 올렸습니다!");
    await editMessageText(
      chatId,
      messageId,
      "🔁 기존 카드를 오늘의 복습 큐로 올려두었습니다!"
    );
  }
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (incomingSecret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    if (update.callback_query?.message && update.callback_query.data) {
      await handleCallbackQuery(
        update.callback_query.id,
        update.callback_query.message.chat.id,
        update.callback_query.message.message_id,
        update.callback_query.data
      );
    } else if (update.message?.text) {
      await handleTextMessage(update.message.chat.id, update.message.text);
    }
  } catch (err) {
    console.error("[Telegram Webhook Error]", err);
    const chatId =
      update.message?.chat.id ?? update.callback_query?.message?.chat.id;
    if (chatId) {
      const msg = getErrorMessage(err, "알 수 없는 오류");
      await sendMessage(
        chatId,
        `⚠️ 처리 중 오류가 발생했습니다.\n<code>${escapeHtml(msg.slice(0, 250))}</code>`
      ).catch(() => undefined);
    }
  }

  // Always return 200 so Telegram doesn't infinitely retry failed updates
  return NextResponse.json({ ok: true });
}
