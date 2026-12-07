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
import { colors, glassStyle, radius, shadow, space, type } from "./theme";

export function Atmosphere() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.blob, styles.blobA]} />
      <View style={[styles.blob, styles.blobB]} />
      <View style={[styles.blob, styles.blobC]} />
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
  return (
    <BlurView
      intensity={intensity}
      tint="systemUltraThinMaterialLight"
      experimentalBlurMethod="dimezisBlurView"
      style={[glassStyle, { borderRadius: radius.lg }, style]}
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
  const body = (
    <>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          {subtitle ? <Text style={type.subhead}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </>
  );
  if (scroll) {
    return (
      <View style={styles.root}>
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
    <View style={[styles.root, styles.pad]}>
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
  const bg =
    tone === "primary"
      ? colors.accent
      : tone === "danger"
        ? colors.danger
        : tone === "soft"
          ? colors.accentSoft
          : "transparent";
  const fg =
    tone === "ghost" ? colors.ink : tone === "soft" ? colors.accent : colors.accentText;
  const inner = (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        compact ? styles.btnCompact : null,
        { backgroundColor: bg, borderColor: colors.glassBorder },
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
  return (
    <TextInput
      {...props}
      placeholderTextColor={colors.muted}
      style={[styles.input, props.style]}
    />
  );
}

export function Msg({ text, tone = "err" }: { text: string; tone?: "err" | "ok" }) {
  if (!text) return null;
  return (
    <View
      style={[
        styles.msg,
        { backgroundColor: tone === "ok" ? colors.okSoft : colors.dangerSoft },
      ]}
    >
      <Text style={{ color: tone === "ok" ? colors.ok : colors.danger, fontWeight: "600" }}>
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
  return (
    <Pressable
      style={({ pressed }) => [
        grouped ? styles.linkRowGrouped : styles.linkRow,
        pressed ? { opacity: 0.72 } : null,
      ]}
      onPress={onPress}
    >
      <View style={{ flex: 1 }}>
        <Text style={type.headline}>{title}</Text>
        {subtitle ? <Text style={[type.footnote, { marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      <Text style={{ color: colors.muted, fontSize: 20, fontWeight: "400" }}>›</Text>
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
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active ? styles.chipOn : null]}
      accessibilityRole="button"
    >
      <Text style={[styles.chipText, active ? styles.chipTextOn : null]}>{label}</Text>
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
