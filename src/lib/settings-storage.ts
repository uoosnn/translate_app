export type ThemePreference = "system" | "light" | "dark";

export interface AppSettings {
  theme: ThemePreference;
  studyDirection: "ja-to-ko" | "ko-to-ja";
  showFuriganaOnFront: boolean;
  ttsRate: number;
  autoUpdateOnIdle: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  studyDirection: "ja-to-ko",
  showFuriganaOnFront: false,
  ttsRate: 0.95,
  autoUpdateOnIdle: true,
};

const STORAGE_KEY = "jp-anki-settings-v1";
export const THEME_CHANGE_EVENT = "jp-anki-theme-change";

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent(THEME_CHANGE_EVENT, { detail: next.theme })
    );
  } catch {
    // ignore storage quota errors
  }
}
