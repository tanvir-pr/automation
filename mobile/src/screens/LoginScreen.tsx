import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError, useAuth } from "../auth";
import { api, setToken } from "../api";
import { colors, radius, shadow, space } from "../theme";

export function LoginScreen() {
  const { login, refresh } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit() {
    if (!email.trim() || !password) {
      setError("Email ও password দাও");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        if (!shopName.trim() || !ownerName.trim()) {
          setError("Shop name ও owner name লাগবে");
          setBusy(false);
          return;
        }
        const tok = await api.signupShop({
          shop_name: shopName.trim(),
          owner_name: ownerName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
        await setToken(tok.access_token);
        await refresh();
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Text style={styles.brand}>Dokan</Text>
        <Text style={styles.tag}>কাউন্টারে দ্রুত, হিসাবে পরিষ্কার</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.pad}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.tabs}>
              <Pressable
                style={[styles.tab, mode === "login" ? styles.tabOn : null]}
                onPress={() => setMode("login")}
              >
                <Text style={[styles.tabText, mode === "login" ? styles.tabTextOn : null]}>
                  Login
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tab, mode === "signup" ? styles.tabOn : null]}
                onPress={() => setMode("signup")}
              >
                <Text style={[styles.tabText, mode === "signup" ? styles.tabTextOn : null]}>
                  New shop
                </Text>
              </Pressable>
            </View>

            {mode === "signup" ? (
              <>
                <Text style={styles.label}>Shop name</Text>
                <TextInput
                  style={styles.input}
                  value={shopName}
                  onChangeText={setShopName}
                  placeholder="My dokan"
                  placeholderTextColor={colors.muted}
                />
                <Text style={styles.label}>Owner name</Text>
                <TextInput
                  style={styles.input}
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder="Your name"
                  placeholderTextColor={colors.muted}
                />
                <Text style={styles.label}>Phone</Text>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="01…"
                  placeholderTextColor={colors.muted}
                />
              </>
            ) : null}

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@shop.com"
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
              />
              <Pressable style={styles.showBtn} onPress={() => setShowPassword((v) => !v)}>
                <Text style={styles.showText}>{showPassword ? "Hide" : "Show"}</Text>
              </Pressable>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [styles.btn, pressed || busy ? { opacity: 0.85 } : null]}
              onPress={() => void onSubmit()}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnText}>
                  {mode === "login" ? "Continue" : "Create shop"}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  hero: {
    backgroundColor: colors.accent,
    paddingTop: 72,
    paddingBottom: 36,
    paddingHorizontal: space.xl,
  },
  brand: { fontSize: 40, fontWeight: "900", color: "#fff", letterSpacing: -1 },
  tag: { marginTop: 6, color: "rgba(255,255,255,0.85)", fontSize: 15, fontWeight: "600" },
  pad: { padding: space.lg, marginTop: -20 },
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.xl,
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    marginBottom: space.lg,
    backgroundColor: colors.canvas,
    borderRadius: radius.md,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: "center" },
  tabOn: { backgroundColor: colors.accent },
  tabText: { fontWeight: "700", color: colors.muted },
  tabTextOn: { color: "#fff" },
  label: { fontSize: 12, color: colors.muted, marginBottom: 6, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    color: colors.ink,
    backgroundColor: "#fff",
    fontSize: 15,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  showBtn: {
    height: 46,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    backgroundColor: colors.chip,
  },
  showText: { fontWeight: "700", color: colors.accent, fontSize: 12 },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: 10,
    marginBottom: 10,
  },
  error: { color: colors.danger, fontWeight: "600" },
});
