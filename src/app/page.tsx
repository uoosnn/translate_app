"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Flame,
  Plus,
  RefreshCw,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { StudyStats } from "@/types/card";
import { speakJapanese } from "@/lib/tts";
import { QuickAddModal } from "@/components/QuickAddModal";

export default function HomePage() {
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const fetchStats = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError("");
    try {
      const res = await fetch("/api/study", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "데이터를 불러오지 못했습니다.");
      }
      const data = (await res.json()) as { stats: StudyStats };
      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchStats(false);

    // Auto-sync when user switches back from Telegram to this PWA
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchStats(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [fetchStats]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-rose-400">
            MY JP ANKI
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            일상 일본어
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchStats(true)}
            aria-label="새로고침"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin text-sky-400" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-rose-500 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-400"
          >
            <Plus className="h-4 w-4" />
            추가
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          <p className="font-semibold">연결 확인이 필요합니다</p>
          <p className="mt-1 text-rose-300/90">{error}</p>
          <p className="mt-2 text-[11px] text-slate-400">
            Supabase SQL Editor에 <code>supabase/schema.sql</code>이 실행되었는지 확인해 주세요.
          </p>
        </div>
      )}

      {/* Main Review Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/40 p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">
              오늘 복습할 카드
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-black tracking-tight text-white">
                {loading ? "—" : stats?.dueCount ?? 0}
              </span>
              <span className="text-sm font-medium text-slate-400">장</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-amber-300">
            <Flame className="h-4 w-4" />
            <span className="text-xs font-bold">
              {stats?.streakDays ?? 0}일 연속
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl bg-slate-950/60 px-2 py-2.5">
            <p className="text-[11px] text-slate-400">신규</p>
            <p className="mt-0.5 text-base font-bold text-sky-400">
              {stats?.newCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-950/60 px-2 py-2.5">
            <p className="text-[11px] text-slate-400">학습중</p>
            <p className="mt-0.5 text-base font-bold text-amber-400">
              {stats?.learningCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-950/60 px-2 py-2.5">
            <p className="text-[11px] text-slate-400">오늘 완료</p>
            <p className="mt-0.5 text-base font-bold text-emerald-400">
              {stats?.reviewedToday ?? 0}
            </p>
          </div>
        </div>

        <Link
          href="/study"
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 active:scale-[0.99]"
        >
          {stats && stats.dueCount > 0 ? (
            <>
              지금 복습 시작하기
              <ArrowRight className="h-4 w-4" />
            </>
          ) : (
            <>
              학습 화면 보기
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Link>
      </section>

      {/* Recently Collected via Telegram or Quick Add */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-200">
            최근 수집한 표현 ({stats?.totalCards ?? 0})
          </h2>
          <Link
            href="/cards"
            className="text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            전체 보기
          </Link>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl bg-slate-900"
              />
            ))}
          </div>
        ) : stats && stats.recentCards.length > 0 ? (
          <div className="space-y-2.5">
            {stats.recentCards.map((card) => (
              <div
                key={card.id}
                className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span
                        className="text-lg font-bold text-white"
                        dangerouslySetInnerHTML={{ __html: card.ruby_html }}
                      />
                      {card.pos && (
                        <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {card.pos}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-300">
                      {card.meaning_ko}
                    </p>
                    {card.user_context && (
                      <p className="mt-1 text-xs text-amber-300/80">
                        📌 {card.user_context}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(card.word)}
                    aria-label="발음 듣기"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-rose-400/80" />
            <p className="mt-3 text-sm font-semibold text-slate-200">
              아직 수집된 단어가 없어요
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              텔레그램 봇에 &ldquo;니가이? 니갓떼이루?&rdquo;처럼 궁금한 표현을 보내거나,
              우측 상단 추가 버튼으로 첫 카드를 만들어 보세요.
            </p>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              첫 단어 바로 추가하기
            </button>
          </div>
        )}
      </section>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onAdded={() => void fetchStats(false)}
      />
    </div>
  );
}
