import { Platform, type TextStyle, type ViewStyle } from "react-native";

export const colors = {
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
};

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
