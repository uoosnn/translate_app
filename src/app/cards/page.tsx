"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { CardRecord } from "@/types/card";
import { speakJapanese } from "@/lib/tts";
import { QuickAddModal } from "@/components/QuickAddModal";

const STATE_FILTERS = [
  { key: "all", label: "전체" },
  { key: "0", label: "신규" },
  { key: "learning", label: "학습중" },
  { key: "2", label: "복습중" },
];

export default function CardsPage() {
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editing, setEditing] = useState<CardRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (stateFilter !== "all") params.set("state", stateFilter);

      const res = await fetch(`/api/cards?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { cards: CardRecord[] };
      setCards(data.cards);
    } finally {
      setLoading(false);
    }
  }, [query, stateFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCards();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadCards]);

  async function handleDelete(id: string) {
    if (!window.confirm("이 카드를 삭제할까요?")) return;
    const res = await fetch(`/api/cards/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== id));
    }
  }

  async function handleResetProgress(id: string) {
    const res = await fetch(`/api/cards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_progress" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { card: CardRecord };
      setCards((prev) => prev.map((c) => (c.id === id ? data.card : c)));
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/cards/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: editing.word,
          reading: editing.reading,
          ruby_html: editing.ruby_html,
          meaning_ko: editing.meaning_ko,
          example_ja: editing.example_ja,
          example_ko: editing.example_ko,
          nuance_note: editing.nuance_note,
          user_context: editing.user_context,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { card: CardRecord };
        setCards((prev) =>
          prev.map((c) => (c.id === editing.id ? data.card : c))
        );
        setEditing(null);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          내 단어장{" "}
          <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
            ({cards.length})
          </span>
        </h1>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
        >
          <Plus className="h-4 w-4" />
          추가
        </button>
      </header>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="한자, 후리가나, 뜻, 메모 검색..."
          className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-rose-400 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
        />
      </div>

      {/* State Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATE_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setStateFilter(f.key)}
            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              stateFilter === f.key
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950"
                : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-transparent dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Card List */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          조건에 맞는 단어가 없습니다.
        </div>
      ) : (
        <div className="space-y-2.5">
          {cards.map((card) => {
            const expanded = expandedId === card.id;
            return (
              <div
                key={card.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition dark:border-slate-800/90 dark:bg-slate-900/80"
              >
                <div
                  onClick={() => setExpandedId(expanded ? null : card.id)}
                  className="flex cursor-pointer items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span
                        className="text-lg font-bold text-slate-900 dark:text-white"
                        dangerouslySetInnerHTML={{ __html: card.ruby_html }}
                      />
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        {card.reading}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {card.meaning_ko}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakJapanese(card.word);
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                {expanded && (
                  <div className="mt-3 space-y-3 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                    {card.example_ja && (
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/70">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className="text-sm leading-relaxed text-slate-900 dark:text-slate-100"
                            dangerouslySetInnerHTML={{
                              __html: card.example_ruby_html || card.example_ja,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => speakJapanese(card.example_ja || "")}
                            className="rounded-lg p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {card.example_ko && (
                          <p className="mt-1 text-slate-500 dark:text-slate-400">
                            {card.example_ko}
                          </p>
                        )}
                      </div>
                    )}

                    {card.nuance_note && (
                      <p className="text-slate-600 dark:text-slate-300">
                        💬 {card.nuance_note}
                      </p>
                    )}
                    {card.user_context && (
                      <p className="text-amber-700 dark:text-amber-300">
                        📌 {card.user_context}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 dark:text-slate-500">
                      <span>
                        복습 {card.reps}회 · 다음:{" "}
                        {new Date(card.due).toLocaleDateString("ko-KR")}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditing(card)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Edit3 className="h-3 w-3" />
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResetProgress(card.id)}
                          title="복습 기록 초기화"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <RotateCcw className="h-3 w-3" />
                          초기화
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(card.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-rose-600 hover:bg-rose-500/25 dark:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                          삭제
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/75">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[85dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                카드 수정
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>단어</span>
                <input
                  value={editing.word}
                  onChange={(e) =>
                    setEditing({ ...editing, word: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>읽기</span>
                <input
                  value={editing.reading}
                  onChange={(e) =>
                    setEditing({ ...editing, reading: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>한국어 뜻</span>
              <input
                value={editing.meaning_ko}
                onChange={(e) =>
                  setEditing({ ...editing, meaning_ko: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>

            <label className="block space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>일본어 예문</span>
              <input
                value={editing.example_ja || ""}
                onChange={(e) =>
                  setEditing({ ...editing, example_ja: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>

            <label className="block space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>예문 해석</span>
              <input
                value={editing.example_ko || ""}
                onChange={(e) =>
                  setEditing({ ...editing, example_ko: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>

            <label className="block space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>내 상황 메모</span>
              <input
                value={editing.user_context || ""}
                onChange={(e) =>
                  setEditing({ ...editing, user_context: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>

            <button
              type="submit"
              disabled={savingEdit}
              className="w-full rounded-2xl bg-rose-500 py-3 text-sm font-bold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              {savingEdit ? "저장 중..." : "변경 사항 저장"}
            </button>
          </form>
        </div>
      )}

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onAdded={() => void loadCards()}
      />
    </div>
  );
}
