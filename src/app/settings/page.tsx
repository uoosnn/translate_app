"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Monitor,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
  Volume2,
} from "lucide-react";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type AppSettings,
  type ThemePreference,
} from "@/lib/settings-storage";
import { speakJapanese } from "@/lib/tts";

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "dev";
const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || "";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Monitor;
}> = [
  { value: "system", label: "시스템", icon: Monitor },
  { value: "light", label: "라이트", icon: Sun },
  { value: "dark", label: "다크", icon: Moon },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [updateMsg, setUpdateMsg] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());

    const onUpdateStatus = (e: Event) => {
      const detail = (e as CustomEvent<{ status: string; version?: string }>)
        .detail;
      setCheckingUpdate(false);
      if (detail.status === "latest") {
        setUpdateMsg(`이미 최신 버전(${detail.version})입니다.`);
      } else if (detail.status === "available") {
        setUpdateMsg(
          `새 버전(${detail.version})을 발견했습니다! 상단 배너에서 적용을 눌러주세요.`
        );
      } else {
        setUpdateMsg("업데이트 확인 중 네트워크 오류가 발생했습니다.");
      }
    };

    window.addEventListener("jp-anki-update-status", onUpdateStatus);
    return () =>
      window.removeEventListener("jp-anki-update-status", onUpdateStatus);
  }, []);

  function updateSetting<K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveSettings(next);
  }

  function handleCheckUpdate() {
    setCheckingUpdate(true);
    setUpdateMsg("");
    window.dispatchEvent(new Event("jp-anki-check-update"));
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          설정
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          화면 테마, 학습 방식, 앱 자동 업데이트 옵션을 관리합니다.
        </p>
      </header>

      {/* Theme Preferences */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          화면 테마
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = settings.theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => updateSetting("theme", value)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border py-3 text-xs font-semibold transition ${
                  active
                    ? "border-rose-400 bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-slate-700"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Study Preferences */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          학습 설정
        </h2>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            카드 출제 방향
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "ja-to-ko", label: "일본어 → 한국어" },
                { value: "ko-to-ja", label: "한국어 → 일본어" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateSetting("studyDirection", opt.value)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  settings.studyDirection === opt.value
                    ? "border-rose-400 bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                    : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                }`}
              >
                {settings.studyDirection === opt.value && (
                  <Check className="h-3.5 w-3.5" />
                )}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              앞면에 후리가나 기본 표시
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              끄면 한자만 먼저 보고 필요할 때 힌트를 누릅니다.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.showFuriganaOnFront}
            onChange={(e) =>
              updateSetting("showFuriganaOnFront", e.target.checked)
            }
            className="h-5 w-5 accent-rose-500"
          />
        </label>

        <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              TTS 발음 속도 ({settings.ttsRate.toFixed(2)}x)
            </p>
            <button
              type="button"
              onClick={() =>
                speakJapanese("こんにちは、今日も頑張りましょう。", settings.ttsRate)
              }
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Volume2 className="h-3.5 w-3.5" />
              테스트
            </button>
          </div>
          <input
            type="range"
            min="0.65"
            max="1.25"
            step="0.05"
            value={settings.ttsRate}
            onChange={(e) => updateSetting("ttsRate", Number(e.target.value))}
            className="w-full accent-rose-500"
          />
        </div>
      </section>

      {/* PWA Auto-Update Section */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-sky-500 dark:text-sky-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            PWA 앱 업데이트
          </h2>
        </div>

        <label className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              앱 실행 시 자동 업데이트
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              배포된 새 기능이 있으면 재설치 없이 자동으로 최신 버전을 적용합니다.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.autoUpdateOnIdle}
            onChange={(e) =>
              updateSetting("autoUpdateOnIdle", e.target.checked)
            }
            className="h-5 w-5 accent-sky-500"
          />
        </label>

        <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-500 dark:bg-slate-950/70 dark:text-slate-400">
          <div className="flex items-center justify-between">
            <span>현재 앱 버전</span>
            <code className="rounded bg-slate-200 px-2 py-0.5 text-sky-700 dark:bg-slate-800 dark:text-sky-300">
              {APP_VERSION}
            </code>
          </div>
          {BUILD_TIME && (
            <div className="mt-1.5 flex items-center justify-between">
              <span>빌드 시각</span>
              <span>{new Date(BUILD_TIME).toLocaleString("ko-KR")}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={checkingUpdate}
          onClick={handleCheckUpdate}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-500/30 bg-sky-500/10 py-3 text-xs font-semibold text-sky-700 transition hover:bg-sky-500/20 disabled:opacity-50 dark:text-sky-300"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${checkingUpdate ? "animate-spin" : ""}`}
          />
          {checkingUpdate ? "최신 버전 확인 중..." : "지금 업데이트 확인"}
        </button>

        {updateMsg && (
          <p className="text-center text-xs text-slate-600 dark:text-slate-300">
            {updateMsg}
          </p>
        )}
      </section>

      {/* PWA Install Tip */}
      <section className="rounded-3xl border border-slate-200/80 bg-white/70 p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-400">
        <p className="font-semibold text-slate-800 dark:text-slate-200">
          📱 휴대폰에 앱처럼 설치하기
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>
            <b className="text-slate-700 dark:text-slate-300">iOS (Safari):</b>{" "}
            하단 공유 버튼 →{" "}
            <span className="text-slate-800 dark:text-slate-200">
              홈 화면에 추가
            </span>
          </li>
          <li>
            <b className="text-slate-700 dark:text-slate-300">
              Android (Chrome):
            </b>{" "}
            우측 상단 메뉴 →{" "}
            <span className="text-slate-800 dark:text-slate-200">앱 설치</span>{" "}
            또는{" "}
            <span className="text-slate-800 dark:text-slate-200">
              홈 화면에 추가
            </span>
          </li>
        </ul>
      </section>

      {/* Copyright Footer */}
      <footer className="pb-2 pt-1 text-center text-[11px] text-slate-400 dark:text-slate-500">
        <p>© 2026 uoosnn · 일상 일본어 (My JP Anki).</p>
        <p className="mt-0.5">All rights reserved.</p>
      </footer>
    </div>
  );
}
