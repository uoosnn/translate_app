"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { loadSettings } from "@/lib/settings-storage";

const CURRENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "dev";
const RELOADED_VERSION_KEY = "jp-anki-reloaded-version";

export function PwaManager() {
  const pathname = usePathname();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const regRef = useRef<ServiceWorkerRegistration | null>(null);

  const applyUpdate = useCallback(async (targetVersion?: string | null) => {
    setApplying(true);
    try {
      if (targetVersion) {
        window.sessionStorage.setItem(RELOADED_VERSION_KEY, targetVersion);
      }
      if (waitingWorkerRef.current) {
        waitingWorkerRef.current.postMessage({ type: "SKIP_WAITING" });
      }
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup errors
    } finally {
      window.location.reload();
    }
  }, []);

  const checkForUpdates = useCallback(
    async (manual = false) => {
      try {
        if (regRef.current) {
          await regRef.current.update().catch(() => undefined);
          if (regRef.current.waiting) {
            waitingWorkerRef.current = regRef.current.waiting;
            setUpdateAvailable(true);
          }
        }

        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };

        if (data.version && data.version !== CURRENT_VERSION) {
          setLatestVersion(data.version);
          setUpdateAvailable(true);

          const alreadyReloaded =
            window.sessionStorage.getItem(RELOADED_VERSION_KEY) ===
            data.version;
          const settings = loadSettings();
          const isStudying = pathname?.startsWith("/study");

          if (!manual && settings.autoUpdateOnIdle && !isStudying && !alreadyReloaded) {
            await applyUpdate(data.version);
            return;
          }

          if (manual) {
            window.dispatchEvent(
              new CustomEvent("jp-anki-update-status", {
                detail: { status: "available", version: data.version },
              })
            );
          }
        } else if (manual) {
          window.dispatchEvent(
            new CustomEvent("jp-anki-update-status", {
              detail: { status: "latest", version: CURRENT_VERSION },
            })
          );
        }
      } catch {
        if (manual) {
          window.dispatchEvent(
            new CustomEvent("jp-anki-update-status", {
              detail: { status: "error" },
            })
          );
        }
      }
    },
    [applyUpdate, pathname]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    let refreshing = false;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          regRef.current = reg;

          if (reg.waiting) {
            waitingWorkerRef.current = reg.waiting;
            setUpdateAvailable(true);
          }

          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                waitingWorkerRef.current = installing;
                setUpdateAvailable(true);
              }
            });
          });
        })
        .catch(() => undefined);

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    }

    // Initial check
    void checkForUpdates(false);

    // Check every time the user returns to the PWA
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdates(false);
      }
    };
    const onManualCheck = () => {
      void checkForUpdates(true);
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("jp-anki-check-update", onManualCheck);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkForUpdates(false);
      }
    }, 5 * 60 * 1000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("jp-anki-check-update", onManualCheck);
      window.clearInterval(interval);
    };
  }, [checkForUpdates]);

  if (!updateAvailable) return null;

  return (
    <div className="fixed top-3 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-sky-500/30 bg-white/95 px-4 py-3 shadow-xl shadow-slate-900/15 backdrop-blur-md dark:border-sky-400/30 dark:bg-slate-900/95 dark:shadow-black/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              새 기능이 업데이트되었습니다
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {latestVersion ? `버전 ${latestVersion}` : "최신 버전 준비 완료"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={applying}
            onClick={() => void applyUpdate(latestVersion)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${applying ? "animate-spin" : ""}`} />
            적용
          </button>
          <button
            type="button"
            onClick={() => setUpdateAvailable(false)}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
