"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";

export function PinGate({ children }: { children: ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { pinEnabled?: boolean; authenticated?: boolean }) => {
        if (data.pinEnabled && !data.authenticated) {
          setLocked(true);
        }
      })
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        setLocked(false);
        setPin("");
      } else {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "PIN이 올바르지 않습니다.");
      }
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-rose-500 dark:border-slate-700 dark:border-t-rose-400" />
      </div>
    );
  }

  if (!locked) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-6 dark:bg-slate-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500 dark:text-rose-400">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-center text-lg font-bold text-slate-900 dark:text-white">
          일상 일본어 단어장
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
          접속 PIN을 입력해 주세요
        </p>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="PIN 입력"
          className="mt-5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center text-lg tracking-[0.35em] text-slate-900 outline-none focus:border-rose-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />

        {error && (
          <p className="mt-2 text-center text-xs text-rose-500 dark:text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !pin.trim()}
          className="mt-4 w-full rounded-xl bg-rose-500 py-3 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
        >
          {submitting ? "확인 중..." : "잠금 해제"}
        </button>
      </form>
    </div>
  );
}
