"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Theme =
  | "light"
  | "dark"
  | "ocean"
  | "sunset"
  | "forest"
  | "midnight"
  | "slate"
  | "rose"
  | "amber"
  | "graphite";

export const THEMES: {
  id: Theme;
  en: string;
  bn: string;
  swatch: [string, string];
}[] = [
  { id: "light", en: "Light", bn: "লাইট", swatch: ["#f2f2f7", "#0e7c74"] },
  { id: "dark", en: "Dark", bn: "ডার্ক", swatch: ["#0a1412", "#2dd4bf"] },
  { id: "ocean", en: "Ocean", bn: "ওশান", swatch: ["#eef5fb", "#0369a1"] },
  { id: "sunset", en: "Sunset", bn: "সানসেট", swatch: ["#fff7ed", "#c2410c"] },
  { id: "forest", en: "Forest", bn: "ফরেস্ট", swatch: ["#f3faf4", "#166534"] },
  { id: "midnight", en: "Midnight", bn: "মিডনাইট", swatch: ["#0b1220", "#60a5fa"] },
  { id: "slate", en: "Slate", bn: "স্লেট", swatch: ["#f1f5f9", "#334155"] },
  { id: "rose", en: "Rose", bn: "রোজ", swatch: ["#fff1f2", "#e11d48"] },
  { id: "amber", en: "Amber", bn: "অ্যাম্বার", swatch: ["#fffbeb", "#d97706"] },
  { id: "graphite", en: "Graphite", bn: "গ্রাফাইট", swatch: ["#111827", "#22d3ee"] },
];

const STORAGE_KEY = "dokan_theme";
const THEME_IDS = new Set<string>(THEMES.map((t) => t.id));

type ThemeState = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  cycleTheme: () => void;
  /** @deprecated use cycleTheme — kept for older call sites */
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeState | null>(null);

function normalizeTheme(raw: string | null): Theme {
  if (raw && THEME_IDS.has(raw)) return raw as Theme;
  return "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const next = normalizeTheme(window.localStorage.getItem(STORAGE_KEY));
    setThemeState(next);
    applyTheme(next);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
  }, []);

  const cycleTheme = useCallback(() => {
    const idx = THEMES.findIndex((t) => t.id === theme);
    const next = THEMES[(idx + 1) % THEMES.length]?.id ?? "light";
    setTheme(next);
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({ theme, setTheme, cycleTheme, toggleTheme: cycleTheme }),
    [theme, setTheme, cycleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

export function ThemeSwitch({
  className = "",
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const { theme, cycleTheme } = useTheme();
  const meta = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <button
      type="button"
      className={`icon-btn ${tone === "dark" ? "icon-btn-on-dark" : ""} ${className}`}
      onClick={cycleTheme}
      aria-label={`Theme: ${meta.en}. Click to change.`}
      title={meta.en}
    >
      <span
        aria-hidden
        style={{
          width: 14,
          height: 14,
          borderRadius: 999,
          background: `linear-gradient(135deg, ${meta.swatch[0]}, ${meta.swatch[1]})`,
          border: "1px solid rgba(0,0,0,0.12)",
          display: "inline-block",
        }}
      />
    </button>
  );
}

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      className={
        compact
          ? "flex flex-wrap gap-2"
          : "grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
      }
      role="group"
      aria-label="Theme"
    >
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTheme(t.id)}
            className="flex items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition"
            style={{
              borderColor: active ? "var(--accent)" : "var(--line)",
              background: active ? "var(--accent-soft)" : "var(--surface)",
              boxShadow: active ? "0 0 0 1px var(--accent)" : undefined,
            }}
          >
            <span
              aria-hidden
              className="h-9 w-9 shrink-0 rounded-full border border-[var(--line)]"
              style={{
                background: `linear-gradient(145deg, ${t.swatch[0]} 32%, ${t.swatch[1]})`,
              }}
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{t.en}</span>
              <span className="block truncate text-xs text-[var(--muted)]">{t.bn}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
