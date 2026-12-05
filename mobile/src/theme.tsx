import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Platform, type TextStyle, type ViewStyle } from "react-native";
import { storageGet, storageSet } from "./storage";

export type ThemeId =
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

export type ColorPack = {
  canvas: string;
  panel: string;
  panelSolid: string;
  ink: string;
  muted: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  accentBright: string;
  border: string;
  glassBorder: string;
  danger: string;
  dangerSoft: string;
  ok: string;
  okSoft: string;
  warn: string;
  chip: string;
  chipOn: string;
  chipOnText: string;
  overlay: string;
  blobA: string;
  blobB: string;
  blobC: string;
  statusBar: "dark" | "light";
  tabBlur: "systemChromeMaterialLight" | "systemChromeMaterialDark";
};

export const THEME_LIST: { id: ThemeId; en: string; bn: string; swatch: [string, string] }[] = [
  { id: "light", en: "Light", bn: "লাইট", swatch: ["#F2F2F7", "#0E7C74"] },
  { id: "dark", en: "Dark", bn: "ডার্ক", swatch: ["#0A1412", "#2DD4BF"] },
  { id: "ocean", en: "Ocean", bn: "ওশান", swatch: ["#EEF5FB", "#0369A1"] },
  { id: "sunset", en: "Sunset", bn: "সানসেট", swatch: ["#FFF7ED", "#C2410C"] },
  { id: "forest", en: "Forest", bn: "ফরেস্ট", swatch: ["#F3FAF4", "#166534"] },
  { id: "midnight", en: "Midnight", bn: "মিডনাইট", swatch: ["#0B1220", "#60A5FA"] },
  { id: "slate", en: "Slate", bn: "স্লেট", swatch: ["#F1F5F9", "#334155"] },
  { id: "rose", en: "Rose", bn: "রোজ", swatch: ["#FFF1F2", "#E11D48"] },
  { id: "amber", en: "Amber", bn: "অ্যাম্বার", swatch: ["#FFFBEB", "#D97706"] },
  { id: "graphite", en: "Graphite", bn: "গ্রাফাইট", swatch: ["#111827", "#22D3EE"] },
];

const PACKS: Record<ThemeId, ColorPack> = {
  light: {
    canvas: "#F2F2F7",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#1C1C1E",
    muted: "#6C6C70",
    accent: "#0E7C74",
    accentHover: "#0B6660",
    accentSoft: "rgba(14, 124, 116, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#14B8A6",
    border: "rgba(60, 60, 67, 0.12)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#E11D48",
    dangerSoft: "rgba(225, 29, 72, 0.12)",
    ok: "#0F9F6E",
    okSoft: "rgba(15, 159, 110, 0.14)",
    warn: "#C2410C",
    chip: "#FFFFFF",
    chipOn: "#0E7C74",
    chipOnText: "#FFFFFF",
    overlay: "rgba(28, 28, 30, 0.4)",
    blobA: "rgba(14, 124, 116, 0.09)",
    blobB: "rgba(90, 130, 160, 0.07)",
    blobC: "rgba(210, 190, 150, 0.08)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  dark: {
    canvas: "#0A1412",
    panel: "rgba(18,32,29,0.94)",
    panelSolid: "#12201D",
    ink: "#E8F2F0",
    muted: "#8AA39D",
    accent: "#2DD4BF",
    accentHover: "#5EEAD4",
    accentSoft: "rgba(45, 212, 191, 0.16)",
    accentText: "#042F2E",
    accentBright: "#5EEAD4",
    border: "rgba(232, 242, 240, 0.12)",
    glassBorder: "rgba(232,242,240,0.14)",
    danger: "#F87171",
    dangerSoft: "rgba(248, 113, 113, 0.16)",
    ok: "#34D399",
    okSoft: "rgba(52, 211, 153, 0.16)",
    warn: "#FB923C",
    chip: "#16302B",
    chipOn: "#2DD4BF",
    chipOnText: "#042F2E",
    overlay: "rgba(0, 0, 0, 0.55)",
    blobA: "rgba(15, 118, 110, 0.22)",
    blobB: "rgba(45, 212, 191, 0.1)",
    blobC: "rgba(90, 130, 160, 0.08)",
    statusBar: "light",
    tabBlur: "systemChromeMaterialDark",
  },
  ocean: {
    canvas: "#EEF5FB",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#0C1B2A",
    muted: "#5B738A",
    accent: "#0369A1",
    accentHover: "#075985",
    accentSoft: "rgba(3, 105, 161, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#38BDF8",
    border: "rgba(12, 27, 42, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.12)",
    ok: "#059669",
    okSoft: "rgba(5, 150, 105, 0.14)",
    warn: "#C2410C",
    chip: "#FFFFFF",
    chipOn: "#0369A1",
    chipOnText: "#FFFFFF",
    overlay: "rgba(12, 27, 42, 0.4)",
    blobA: "rgba(56, 189, 248, 0.16)",
    blobB: "rgba(3, 105, 161, 0.1)",
    blobC: "rgba(147, 197, 253, 0.12)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  sunset: {
    canvas: "#FFF7ED",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#1C1917",
    muted: "#78716C",
    accent: "#C2410C",
    accentHover: "#9A3412",
    accentSoft: "rgba(194, 65, 12, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#FB923C",
    border: "rgba(28, 25, 23, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.12)",
    ok: "#059669",
    okSoft: "rgba(5, 150, 105, 0.14)",
    warn: "#B45309",
    chip: "#FFFFFF",
    chipOn: "#C2410C",
    chipOnText: "#FFFFFF",
    overlay: "rgba(28, 25, 23, 0.4)",
    blobA: "rgba(251, 146, 60, 0.18)",
    blobB: "rgba(194, 65, 12, 0.1)",
    blobC: "rgba(253, 186, 116, 0.14)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  forest: {
    canvas: "#F3FAF4",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#14261A",
    muted: "#5F7466",
    accent: "#166534",
    accentHover: "#14532D",
    accentSoft: "rgba(22, 101, 52, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#4ADE80",
    border: "rgba(20, 38, 26, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.12)",
    ok: "#15803D",
    okSoft: "rgba(21, 128, 61, 0.14)",
    warn: "#C2410C",
    chip: "#FFFFFF",
    chipOn: "#166534",
    chipOnText: "#FFFFFF",
    overlay: "rgba(20, 38, 26, 0.4)",
    blobA: "rgba(74, 222, 128, 0.16)",
    blobB: "rgba(22, 101, 52, 0.1)",
    blobC: "rgba(134, 239, 172, 0.12)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  midnight: {
    canvas: "#0B1220",
    panel: "rgba(18,26,43,0.94)",
    panelSolid: "#121A2B",
    ink: "#E8EEFC",
    muted: "#7B8DB0",
    accent: "#60A5FA",
    accentHover: "#93C5FD",
    accentSoft: "rgba(96, 165, 250, 0.16)",
    accentText: "#0B1220",
    accentBright: "#93C5FD",
    border: "rgba(232, 238, 252, 0.12)",
    glassBorder: "rgba(232,238,252,0.14)",
    danger: "#F87171",
    dangerSoft: "rgba(248, 113, 113, 0.16)",
    ok: "#34D399",
    okSoft: "rgba(52, 211, 153, 0.16)",
    warn: "#FBBF24",
    chip: "#182338",
    chipOn: "#60A5FA",
    chipOnText: "#0B1220",
    overlay: "rgba(0, 0, 0, 0.55)",
    blobA: "rgba(96, 165, 250, 0.16)",
    blobB: "rgba(37, 99, 235, 0.12)",
    blobC: "rgba(148, 163, 184, 0.08)",
    statusBar: "light",
    tabBlur: "systemChromeMaterialDark",
  },
  slate: {
    canvas: "#F1F5F9",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#0F172A",
    muted: "#64748B",
    accent: "#334155",
    accentHover: "#1E293B",
    accentSoft: "rgba(51, 65, 85, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#94A3B8",
    border: "rgba(15, 23, 42, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.12)",
    ok: "#059669",
    okSoft: "rgba(5, 150, 105, 0.14)",
    warn: "#C2410C",
    chip: "#FFFFFF",
    chipOn: "#334155",
    chipOnText: "#FFFFFF",
    overlay: "rgba(15, 23, 42, 0.4)",
    blobA: "rgba(148, 163, 184, 0.2)",
    blobB: "rgba(51, 65, 85, 0.1)",
    blobC: "rgba(203, 213, 225, 0.16)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  rose: {
    canvas: "#FFF1F2",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#1C0A0F",
    muted: "#9F6A78",
    accent: "#E11D48",
    accentHover: "#BE123C",
    accentSoft: "rgba(225, 29, 72, 0.12)",
    accentText: "#FFFFFF",
    accentBright: "#FB7185",
    border: "rgba(28, 10, 15, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#BE123C",
    dangerSoft: "rgba(190, 18, 60, 0.12)",
    ok: "#059669",
    okSoft: "rgba(5, 150, 105, 0.14)",
    warn: "#C2410C",
    chip: "#FFFFFF",
    chipOn: "#E11D48",
    chipOnText: "#FFFFFF",
    overlay: "rgba(28, 10, 15, 0.4)",
    blobA: "rgba(251, 113, 133, 0.2)",
    blobB: "rgba(225, 29, 72, 0.1)",
    blobC: "rgba(254, 205, 211, 0.2)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  amber: {
    canvas: "#FFFBEB",
    panel: "rgba(255,255,255,0.92)",
    panelSolid: "#FFFFFF",
    ink: "#1C1408",
    muted: "#8A7355",
    accent: "#D97706",
    accentHover: "#B45309",
    accentSoft: "rgba(217, 119, 6, 0.14)",
    accentText: "#FFFFFF",
    accentBright: "#FBBF24",
    border: "rgba(28, 20, 8, 0.1)",
    glassBorder: "rgba(255,255,255,0.95)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.12)",
    ok: "#059669",
    okSoft: "rgba(5, 150, 105, 0.14)",
    warn: "#B45309",
    chip: "#FFFFFF",
    chipOn: "#D97706",
    chipOnText: "#FFFFFF",
    overlay: "rgba(28, 20, 8, 0.4)",
    blobA: "rgba(251, 191, 36, 0.22)",
    blobB: "rgba(217, 119, 6, 0.12)",
    blobC: "rgba(253, 230, 138, 0.2)",
    statusBar: "dark",
    tabBlur: "systemChromeMaterialLight",
  },
  graphite: {
    canvas: "#111827",
    panel: "rgba(31,41,55,0.94)",
    panelSolid: "#1F2937",
    ink: "#F3F4F6",
    muted: "#9CA3AF",
    accent: "#22D3EE",
    accentHover: "#67E8F9",
    accentSoft: "rgba(34, 211, 238, 0.14)",
    accentText: "#0F172A",
    accentBright: "#67E8F9",
    border: "rgba(243, 244, 246, 0.12)",
    glassBorder: "rgba(243,244,246,0.14)",
    danger: "#F87171",
    dangerSoft: "rgba(248, 113, 113, 0.16)",
    ok: "#34D399",
    okSoft: "rgba(52, 211, 153, 0.16)",
    warn: "#FBBF24",
    chip: "#273449",
    chipOn: "#22D3EE",
    chipOnText: "#0F172A",
    overlay: "rgba(0, 0, 0, 0.55)",
    blobA: "rgba(34, 211, 238, 0.14)",
    blobB: "rgba(99, 102, 241, 0.08)",
    blobC: "rgba(148, 163, 184, 0.08)",
    statusBar: "light",
    tabBlur: "systemChromeMaterialDark",
  },
};

/** Mutable fallback used by screens that still import `colors` statically. */
export const colors: ColorPack = { ...PACKS.light };

const STORAGE_KEY = "dokan_theme";

type ThemeState = {
  themeId: ThemeId;
  colors: ColorPack;
  setTheme: (id: ThemeId) => void;
};

const ThemeContext = createContext<ThemeState | null>(null);

function normalizeTheme(raw: string | null): ThemeId {
  if (raw && raw in PACKS) return raw as ThemeId;
  return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>("light");

  useEffect(() => {
    void storageGet(STORAGE_KEY).then((raw) => {
      const next = normalizeTheme(raw);
      Object.assign(colors, PACKS[next]);
      setThemeId(next);
    });
  }, []);

  const setTheme = useCallback((id: ThemeId) => {
    Object.assign(colors, PACKS[id]);
    setThemeId(id);
    void storageSet(STORAGE_KEY, id);
  }, []);

  const value = useMemo(
    () => ({ themeId, colors: PACKS[themeId], setTheme }),
    [themeId, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** Space the floating glass tab bar occupies at the bottom of tab screens. */
export const tabReserve = 98;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 14,
  md: 20,
  lg: 26,
  xl: 34,
  pill: 999,
};

export const fonts = {
  ui: Platform.select({
    ios: "System",
    android: "sans-serif",
    default:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Noto Sans Bengali", sans-serif',
  }),
};

function t(partial: TextStyle): TextStyle {
  return { fontFamily: fonts.ui, color: colors.ink, ...partial };
}

export const type = {
  largeTitle: t({ fontSize: 34, fontWeight: "700", letterSpacing: -0.6, lineHeight: 41 }),
  title: t({ fontSize: 22, fontWeight: "700", letterSpacing: -0.4, lineHeight: 28 }),
  headline: t({ fontSize: 17, fontWeight: "600", letterSpacing: -0.2 }),
  body: t({ fontSize: 15, fontWeight: "400", lineHeight: 22 }),
  callout: t({ fontSize: 16, fontWeight: "600" }),
  subhead: t({ fontSize: 15, fontWeight: "500", color: colors.muted, lineHeight: 20 }),
  footnote: t({ fontSize: 13, fontWeight: "500", color: colors.muted }),
  caption: t({ fontSize: 12, fontWeight: "600", color: colors.muted, letterSpacing: 0.12 }),
  kicker: t({ fontSize: 13, fontWeight: "600", color: colors.accent }),
  money: t({
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.7,
    fontVariant: ["tabular-nums"],
  }),
  moneySm: t({
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  }),
};

const webGlass =
  Platform.OS === "web"
    ? ({
        backdropFilter: "blur(20px) saturate(140%)",
        WebkitBackdropFilter: "blur(20px) saturate(140%)",
        boxShadow: "0 1px 0 rgba(255,255,255,0.9), 0 8px 24px rgba(28,28,30,0.06)",
      } as ViewStyle)
    : null;

export const glassStyle: ViewStyle = {
  backgroundColor: Platform.OS === "web" ? "rgba(255,255,255,0.92)" : "#FFFFFF",
  borderWidth: 0,
  borderColor: "transparent",
  overflow: "hidden",
  ...(webGlass || {}),
};

export const shadow = {
  card: {
    shadowColor: "#101817",
    shadowOpacity: 0.08,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  soft: {
    shadowColor: "#101817",
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  btn: {
    shadowColor: "#0E7C74",
    shadowOpacity: 0.32,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  float: {
    shadowColor: "#101817",
    shadowOpacity: 0.14,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
};
