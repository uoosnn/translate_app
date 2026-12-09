export interface AppSettings {
  studyDirection: "ja-to-ko" | "ko-to-ja";
  showFuriganaOnFront: boolean;
  ttsRate: number;
  autoUpdateOnIdle: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  studyDirection: "ja-to-ko",
  showFuriganaOnFront: false,
  ttsRate: 0.95,
  autoUpdateOnIdle: true,
};

const STORAGE_KEY = "jp-anki-settings-v1";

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
  } catch {
    // ignore storage quota errors
  }
}
