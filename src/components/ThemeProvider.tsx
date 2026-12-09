"use client";

import { useEffect } from "react";
import {
  loadSettings,
  THEME_CHANGE_EVENT,
  type ThemePreference,
} from "@/lib/settings-storage";

function applyTheme(preference: ThemePreference) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark =
    preference === "dark" || (preference === "system" && prefersDark);

  root.classList.toggle("dark", isDark);

  // Sync browser / PWA status bar theme-color dynamically
  const color = isDark ? "#0f172a" : "#f8fafc";
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]:not([media])'
  );
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = color;
}

export function ThemeProvider() {
  useEffect(() => {
    const sync = () => applyTheme(loadSettings().theme);
    sync();

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (loadSettings().theme === "system") {
        applyTheme("system");
      }
    };
    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<ThemePreference>).detail;
      applyTheme(detail || loadSettings().theme);
    };
    const onStorage = () => sync();

    mq.addEventListener("change", onMediaChange);
    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    window.addEventListener("storage", onStorage);

    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return null;
}
