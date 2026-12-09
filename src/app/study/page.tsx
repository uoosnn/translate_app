"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  CardRecord,
  RatingNumber,
  ReviewSchedulePreview,
} from "@/types/card";
import { loadSettings, type AppSettings } from "@/lib/settings-storage";
import { speakJapanese } from "@/lib/tts";

type StudyCardItem = CardRecord & { previews: ReviewSchedulePreview };

const RATING_BUTTONS: Array<{
  rating: RatingNumber;
  label: string;
  keyHint: string;
  className: string;
}> = [
  {
    rating: 1,
    label: "다시",
    keyHint: "1",
    className:
      "border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25",
  },
  {
    rating: 2,
    label: "어려움",
    keyHint: "2",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25",
  },
  {
    rating: 3,
    label: "좋음",
    keyHint: "3",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25",
  },
  {
    rating: 4,
    label: "쉬움",
    keyHint: "4",
    className:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25",
  },
];

export default function StudyPage() {
  const [queue, setQueue] = useState<StudyCardItem[]>([]);
  const [initialCount, setInitialCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showFrontFurigana, setShowFrontFurigana] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");

  const currentCard = queue[0] ?? null;

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const s = loadSettings();
      setSettings(s);
      setShowFrontFurigana(s.showFuriganaOnFront);

      const res = await fetch("/api/study", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "복습 카드를 불러오지 못했습니다.");
      }
      const data = (await res.json()) as { dueCards: StudyCardItem[] };
      setQueue(data.dueCards);
      setInitialCount(data.dueCards.length);
      setCompletedCount(0);
      setFlipped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleRate = useCallback(
    async (rating: RatingNumber) => {
      if (!currentCard || submitting) return;
      setSubmitting(true);
      setError("");

      try {
        const res = await fetch("/api/study/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: currentCard.id, rating }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || "복습 기록 저장에 실패했습니다.");
        }
        const data = (await res.json()) as { card: CardRecord };

        setQueue((prev) => {
          const [, ...rest] = prev;
          if (rating === 1) {
            return [...rest, { ...data.card, previews: currentCard.previews }];
          }
          return rest;
        });

        if (rating !== 1) {
          setCompletedCount((c) => c + 1);
        }
        setFlipped(false);
        setShowFrontFurigana(settings.showFuriganaOnFront);
      } catch (err) {
        setError(err instanceof Error ? err.message : "저장 중 오류");
      } finally {
        setSubmitting(false);
      }
    },
    [currentCard, settings.showFuriganaOnFront, submitting]
  );

  async function handleRegenerateExample() {
    if (!currentCard || regenerating) return;
    setRegenerating(true);
    try {
      const res = await fetch(`/api/cards/${currentCard.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate_example" }),
      });
      if (!res.ok) throw new Error("예문 재생성 실패");
      const data = (await res.json()) as { card: CardRecord };
      setQueue((prev) =>
        prev.map((item, idx) =>
          idx === 0 ? { ...item, ...data.card } : item
        )
      );
    } catch {
      setError("예문을 다시 만들지 못했습니다.");
    } finally {
      setRegenerating(false);
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!currentCard) return;

      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (!flipped) setFlipped(true);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void handleRate(Number(e.key) as RatingNumber);
      } else if (e.key.toLowerCase() === "f") {
        setShowFrontFurigana((v) => !v);
      } else if (e.key.toLowerCase() === "s") {
        speakJapanese(currentCard.word, settings.ttsRate);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, flipped, handleRate, settings.ttsRate]);

  if (loading) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-7 w-7 animate-spin text-rose-500 dark:text-rose-400" />
        <p className="text-sm">오늘의 복습 카드를 불러오는 중...</p>
      </div>
    );
  }

  if (!currentCard) {
    return (
      <div className="flex min-h-[72dvh] flex-col items-center justify-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold text-slate-900 dark:text-white">
          오늘의 복습 완료!
        </h1>
        <p className="mt-2 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          {completedCount > 0
            ? `이번 세션에서 ${completedCount}장의 카드를 복습했습니다. 망각 곡선에 맞춰 다음 복습 일정이 계산되었어요.`
            : "지금 복습할 카드가 없습니다. 텔레그램으로 새 단어를 보내면 자동으로 여기에 올라옵니다."}
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => void loadQueue()}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            새 카드 확인
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-400"
          >
            홈으로
          </Link>
        </div>
      </div>
    );
  }

  const progressPct =
    initialCount > 0
      ? Math.min(100, Math.round((completedCount / initialCount) * 100))
      : 0;

  const isKoToJa = settings.studyDirection === "ko-to-ja";

  return (
    <div className="flex min-h-[calc(100dvh-7.5rem)] flex-col justify-between gap-4">
      {/* Progress Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            남은 카드 {queue.length}장
          </span>
          <span>
            {completedCount} / {initialCount} 완료
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-sky-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* Flashcard Surface */}
      <div
        onClick={() => {
          if (!flipped) setFlipped(true);
        }}
        className={`flex flex-1 flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 transition dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-2xl ${
          !flipped ? "cursor-pointer active:scale-[0.995]" : ""
        }`}
      >
        {/* Top Row Badges */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                currentCard.state === 0
                  ? "bg-sky-500/15 text-sky-600 dark:text-sky-300"
                  : currentCard.state === 2
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              {currentCard.state === 0
                ? "NEW"
                : currentCard.state === 2
                  ? "REVIEW"
                  : "LEARNING"}
            </span>
            {currentCard.pos && (
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {currentCard.pos}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {!flipped && !isKoToJa && (
              <button
                type="button"
                onClick={() => setShowFrontFurigana((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {showFrontFurigana ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    후리가나 숨김
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    후리가나 힌트
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => speakJapanese(currentCard.word, settings.ttsRate)}
              aria-label="단어 발음 듣기"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Word Display */}
        <div className="my-auto py-6 text-center">
          {!flipped ? (
            isKoToJa ? (
              <div className="space-y-3">
                <p className="text-2xl font-bold leading-snug text-slate-900 dark:text-white">
                  {currentCard.meaning_ko}
                </p>
                {currentCard.user_context && (
                  <p className="text-xs text-amber-600 dark:text-amber-300/80">
                    📌 {currentCard.user_context}
                  </p>
                )}
              </div>
            ) : (
              <div
                className={showFrontFurigana ? "ruby-visible" : "ruby-hidden"}
              >
                <div
                  className="text-4xl font-extrabold leading-relaxed tracking-wide text-slate-900 dark:text-white"
                  dangerouslySetInnerHTML={{ __html: currentCard.ruby_html }}
                />
              </div>
            )
          ) : (
            <div className="space-y-5 text-left">
              {/* Revealed Word + Meaning */}
              <div className="text-center">
                <div
                  className="ruby-visible text-4xl font-extrabold leading-relaxed text-slate-900 dark:text-white"
                  dangerouslySetInnerHTML={{ __html: currentCard.ruby_html }}
                />
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {currentCard.reading}
                </p>
                <p className="mt-3 text-xl font-bold text-rose-600 dark:text-rose-300">
                  {currentCard.meaning_ko}
                </p>
              </div>

              {/* Example Sentence */}
              {currentCard.example_ja && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="ruby-visible text-base font-medium leading-loose text-slate-900 dark:text-slate-100"
                      dangerouslySetInnerHTML={{
                        __html:
                          currentCard.example_ruby_html ||
                          currentCard.example_ja,
                      }}
                    />
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          speakJapanese(
                            currentCard.example_ja || "",
                            settings.ttsRate
                          )
                        }
                        aria-label="예문 발음 듣기"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={regenerating}
                        onClick={() => void handleRegenerateExample()}
                        aria-label="새 예문 생성"
                        title="AI로 새 예문 생성"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-sky-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-300"
                      >
                        <RotateCcw
                          className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`}
                        />
                      </button>
                    </div>
                  </div>
                  {currentCard.example_ko && (
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      {currentCard.example_ko}
                    </p>
                  )}
                </div>
              )}

              {/* Nuance & User Context */}
              {(currentCard.nuance_note || currentCard.user_context) && (
                <div className="space-y-2 rounded-2xl bg-slate-100/80 p-3.5 text-xs leading-relaxed dark:bg-slate-800/40">
                  {currentCard.nuance_note && (
                    <p className="text-slate-700 dark:text-slate-300">
                      <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
                      {currentCard.nuance_note}
                    </p>
                  )}
                  {currentCard.user_context && (
                    <p className="text-amber-700 dark:text-amber-300">
                      📌 내 메모: {currentCard.user_context}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Hint inside card */}
        {!flipped && (
          <p className="text-center text-xs text-slate-400 dark:text-slate-500">
            카드를 탭하거나 Space 키를 눌러 정답 확인
          </p>
        )}
      </div>

      {/* Action Controls */}
      {!flipped ? (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="w-full rounded-2xl bg-slate-900 py-4 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-[0.99] dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          정답 보기
        </button>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {RATING_BUTTONS.map((btn) => (
            <button
              key={btn.rating}
              type="button"
              disabled={submitting}
              onClick={() => void handleRate(btn.rating)}
              className={`flex flex-col items-center justify-center rounded-2xl border py-3 transition active:scale-[0.97] disabled:opacity-50 ${btn.className}`}
            >
              <span className="text-sm font-bold">{btn.label}</span>
              <span className="mt-0.5 text-[11px] opacity-80">
                {currentCard.previews[btn.rating]}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
