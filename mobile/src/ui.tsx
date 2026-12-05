import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { colors, glassStyle, radius, shadow, space, type, useTheme } from "./theme";

export function Atmosphere() {
  const { colors: c } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.blob, styles.blobA, { backgroundColor: c.blobA }]} />
      <View style={[styles.blob, styles.blobB, { backgroundColor: c.blobB }]} />
      <View style={[styles.blob, styles.blobC, { backgroundColor: c.blobC }]} />
    </View>
  );
}

export function Glass({
  children,
  style,
  intensity = 44,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
}) {
  const { colors: c, themeId } = useTheme();
  return (
    <BlurView
      intensity={intensity}
      tint={
        themeId === "dark" || themeId === "midnight" || themeId === "graphite"
          ? "systemUltraThinMaterialDark"
          : "systemUltraThinMaterialLight"
      }
      experimentalBlurMethod="dimezisBlurView"
      style={[
        glassStyle,
        { borderRadius: radius.lg, backgroundColor: c.panel },
        style,
      ]}
    >
      {children}
    </BlurView>
  );
}

export function Screen({
  title: _title,
  subtitle,
  children,
  scroll = true,
  right,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  scroll?: boolean;
  right?: React.ReactNode;
}) {
  const { colors: c } = useTheme();
  const body = (
    <>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          {subtitle ? <Text style={[type.subhead, { color: c.muted }]}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </>
  );
  if (scroll) {
    return (
      <View style={[styles.root, { backgroundColor: c.canvas }]}>
        <Atmosphere />
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.pad}
          keyboardShouldPersistTaps="handled"
        >
          {body}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={[styles.root, styles.pad, { backgroundColor: c.canvas }]}>
      <Atmosphere />
      {body}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <Glass style={[styles.card, style]}>{children}</Glass>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Btn({
  label,
  onPress,
  busy,
  tone = "primary",
  disabled,
  compact,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  tone?: "primary" | "ghost" | "danger" | "soft";
  disabled?: boolean;
  compact?: boolean;
}) {
  const { colors: c } = useTheme();
  const bg =
    tone === "primary"
      ? c.accent
      : tone === "danger"
        ? c.danger
        : tone === "soft"
          ? c.accentSoft
          : "transparent";
  const fg = tone === "ghost" ? c.ink : tone === "soft" ? c.accent : c.accentText;
  const inner = (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        compact ? styles.btnCompact : null,
        { backgroundColor: bg, borderColor: c.glassBorder },
        tone === "ghost" ? { borderWidth: 1, backgroundColor: "rgba(255,255,255,0.35)" } : null,
        tone === "primary" ? shadow.btn : null,
        pressed ? { opacity: 0.88, transform: [{ scale: 0.985 }] } : null,
        disabled || busy ? { opacity: 0.5 } : null,
      ]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[type.callout, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
  if (tone === "ghost") {
    return (
      <Glass intensity={36} style={{ borderRadius: radius.md }}>
        {inner}
      </Glass>
    );
  }
  return inner;
}

export function Field(props: TextInputProps) {
  const { colors: c } = useTheme();
  return (
    <TextInput
      {...props}
      placeholderTextColor={c.muted}
      style={[styles.input, { backgroundColor: c.panelSolid, color: c.ink }, props.style]}
    />
  );
}

export function Msg({ text, tone = "err" }: { text: string; tone?: "err" | "ok" }) {
  const { colors: c } = useTheme();
  if (!text) return null;
  return (
    <View
      style={[
        styles.msg,
        { backgroundColor: tone === "ok" ? c.okSoft : c.dangerSoft },
      ]}
    >
      <Text style={{ color: tone === "ok" ? c.ok : c.danger, fontWeight: "600" }}>
        {text}
      </Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Glass style={styles.stat}>
      <Text style={type.caption}>{label}</Text>
      <Text style={[type.moneySm, { marginTop: 6 }]} numberOfLines={1}>
        {value}
      </Text>
    </Glass>
  );
}

export function LinkRow({
  title,
  subtitle,
  onPress,
  grouped,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  grouped?: boolean;
}) {
  const { colors: c } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        grouped ? styles.linkRowGrouped : styles.linkRow,
        pressed ? { opacity: 0.72 } : null,
      ]}
      onPress={onPress}
    >
      <View style={{ flex: 1 }}>
        <Text style={[type.headline, { color: c.ink }]}>{title}</Text>
        {subtitle ? (
          <Text style={[type.footnote, { marginTop: 2, color: c.muted }]}>{subtitle}</Text>
        ) : null}
      </View>
      <Text style={{ color: c.muted, fontSize: 20, fontWeight: "400" }}>›</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors: c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: active ? c.chipOn : c.panelSolid },
      ]}
      accessibilityRole="button"
    >
      <Text style={{ color: active ? c.chipOnText : c.ink, fontWeight: "600", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  pad: { padding: space.lg, paddingBottom: 40 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: space.sm },
  blob: {
    position: "absolute",
    borderRadius: 999,
  },
  blobA: { top: -120, left: -80, width: 320, height: 320, backgroundColor: colors.blobA },
  blobB: { top: 280, right: -100, width: 260, height: 260, backgroundColor: colors.blobB },
  blobC: { bottom: 140, left: 20, width: 220, height: 220, backgroundColor: colors.blobC },
  card: {
    padding: space.md,
    marginBottom: space.sm,
  },
  row: { flexDirection: "row", gap: space.sm, marginBottom: space.sm, flexWrap: "wrap" },
  btn: {
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  btnCompact: { minHeight: 40, paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.sm },
  input: {
    borderWidth: 0,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: colors.panelSolid,
    color: colors.ink,
    marginBottom: space.sm,
    fontSize: 17,
  },
  msg: {
    borderRadius: radius.md,
    padding: space.md,
    marginBottom: space.sm,
  },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: space.md,
    marginBottom: space.sm,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    marginBottom: space.sm,
    ...glassStyle,
    borderRadius: radius.md,
    ...shadow.soft,
  },
  linkRowGrouped: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: "transparent",
  },
  chip: {
    backgroundColor: colors.panelSolid,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 0,
    marginRight: 8,
    marginBottom: 6,
    flexShrink: 0,
  },
  chipOn: { backgroundColor: colors.chipOn, borderColor: colors.chipOn },
  chipText: { color: colors.ink, fontWeight: "600", fontSize: 13 },
  chipTextOn: { color: colors.chipOnText },
});
