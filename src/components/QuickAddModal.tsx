"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import type { GeneratedCandidate } from "@/types/card";

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onAdded: () => void;
}

export function QuickAddModal({ open, onClose, onAdded }: QuickAddModalProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState<GeneratedCandidate[] | null>(
    null
  );
  const [clarification, setClarification] = useState("");
  const [userContext, setUserContext] = useState<string | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | "all" | null>(null);

  if (!open) return null;

  function resetAndClose() {
    setInput("");
    setError("");
    setCandidates(null);
    setClarification("");
    setUserContext(null);
    onClose();
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    setCandidates(null);

    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawInput: input.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        ambiguous?: boolean;
        clarification_note?: string;
        user_context?: string | null;
        candidates?: GeneratedCandidate[];
      };

      if (!res.ok) {
        throw new Error(data.error || "생성에 실패했습니다.");
      }

      if (data.ambiguous && data.candidates) {
        setCandidates(data.candidates);
        setClarification(data.clarification_note || "");
        setUserContext(data.user_context ?? null);
      } else {
        onAdded();
        resetAndClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function saveCandidate(candidate: GeneratedCandidate, idx: number) {
    setSavingIdx(idx);
    setError("");
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...candidate,
          user_context: userContext,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "저장 실패");
      }
      onAdded();
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장 중 오류");
    } finally {
      setSavingIdx(null);
    }
  }

  async function saveAllCandidates() {
    if (!candidates) return;
    setSavingIdx("all");
    setError("");
    try {
      for (const candidate of candidates) {
        const res = await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...candidate,
            user_context: userContext,
          }),
        });
        if (!res.ok) {
          throw new Error("일부 카드 저장에 실패했습니다.");
        }
      }
      onAdded();
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장 중 오류");
    } finally {
      setSavingIdx(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70 sm:items-center">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-rose-500 dark:text-rose-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              AI 빠른 카드 추가
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          한국어 발음, 일본어, 뜻 아무거나 적으면 AI가 한자·후리가나·예문을 만들어줍니다.
        </p>

        <form onSubmit={handleGenerate} className="mt-4 space-y-3">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='예: 니가이? 니갓떼이루? / 懐かしい / 어색하다 - 카페에서 들음'
            className="w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-rose-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
          />

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                AI가 카드를 만드는 중...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                카드 생성하기
              </>
            )}
          </button>
        </form>

        {candidates && candidates.length > 0 && (
          <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-sky-600 dark:text-sky-300">
                후보 표현을 선택해 주세요
              </p>
              <button
                type="button"
                disabled={savingIdx !== null}
                onClick={saveAllCandidates}
                className="text-xs font-medium text-rose-500 hover:text-rose-400 disabled:opacity-50 dark:text-rose-400 dark:hover:text-rose-300"
              >
                {savingIdx === "all" ? "저장 중..." : "전부 저장"}
              </button>
            </div>
            {clarification && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {clarification}
              </p>
            )}
            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {candidates.map((c, idx) => (
                <div
                  key={`${c.word}-${idx}`}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div
                        className="text-lg font-bold text-slate-900 dark:text-white"
                        dangerouslySetInnerHTML={{ __html: c.ruby_html }}
                      />
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {c.meaning_ko}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingIdx !== null}
                      onClick={() => void saveCandidate(c, idx)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/25 disabled:opacity-50 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
                    >
                      {savingIdx === idx ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      저장
                    </button>
                  </div>
                  {c.example_ja && (
                    <div className="mt-2 border-t border-slate-200/80 pt-2 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                      <p className="text-slate-800 dark:text-slate-200">
                        {c.example_ja}
                      </p>
                      <p className="mt-0.5">{c.example_ko}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
