import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, radius, shadow, space } from "./theme";

export function Screen({
  title,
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
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </>
  );
  if (scroll) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.pad}
        keyboardShouldPersistTaps="handled"
      >
        {body}
      </ScrollView>
    );
  }
  return <View style={[styles.root, styles.pad]}>{body}</View>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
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
          : colors.panel;
  const fg =
    tone === "ghost" ? colors.ink : tone === "soft" ? colors.accent : colors.accentText;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        compact ? styles.btnCompact : null,
        { backgroundColor: bg, borderColor: colors.border },
        tone === "ghost" ? { borderWidth: 1 } : null,
        tone === "primary"
          ? {
              shadowColor: colors.accent,
              shadowOpacity: 0.22,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 3,
            }
          : null,
        pressed ? { opacity: 0.88, transform: [{ scale: 0.99 }] } : null,
        disabled || busy ? { opacity: 0.5 } : null,
      ]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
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
      <Text style={{ color: tone === "ok" ? colors.ok : colors.danger, fontWeight: "700" }}>
        {text}
      </Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statAccent} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function LinkRow({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.linkRow, pressed ? { opacity: 0.9 } : null]}
      onPress={onPress}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.linkTitle}>{title}</Text>
        {subtitle ? <Text style={styles.linkSub}>{subtitle}</Text> : null}
      </View>
      <Text style={{ color: colors.muted, fontSize: 18, fontWeight: "600" }}>›</Text>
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
  pad: { padding: space.lg, paddingTop: 56, paddingBottom: 40 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: space.md },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  sub: { color: colors.muted, marginTop: 4, fontSize: 13, lineHeight: 18 },
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.sm,
    ...shadow.soft,
  },
  row: { flexDirection: "row", gap: space.sm, marginBottom: space.sm, flexWrap: "wrap" },
  btn: {
    borderRadius: radius.sm,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
  },
  btnCompact: { minHeight: 36, paddingVertical: 8, paddingHorizontal: 12 },
  btnText: { fontWeight: "700", fontSize: 14 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#fff",
    color: colors.ink,
    marginBottom: space.sm,
    flexGrow: 1,
    fontSize: 15,
  },
  msg: {
    borderRadius: radius.sm,
    padding: space.md,
    marginBottom: space.sm,
  },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: space.md,
    paddingLeft: space.md + 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.sm,
    overflow: "hidden",
    ...shadow.soft,
  },
  statAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: colors.accent,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  statValue: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 6,
    letterSpacing: -0.4,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.sm,
    ...shadow.soft,
  },
  linkTitle: { color: colors.ink, fontWeight: "700", fontSize: 15 },
  linkSub: { color: colors.muted, fontSize: 12, marginTop: 3 },
  chip: {
    backgroundColor: colors.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipOn: { backgroundColor: colors.chipOn, borderColor: colors.chipOn },
  chipText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  chipTextOn: { color: colors.chipOnText },
});
