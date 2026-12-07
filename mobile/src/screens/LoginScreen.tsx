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
import { colors, radius, shadow, space, type } from "../theme";
import { Atmosphere, Glass } from "../ui";
import { BUSINESS_TYPE_LIST, type BusinessType } from "../shopProfiles";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, refresh } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("grocery");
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
          business_type: businessType,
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
      <Atmosphere />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.pad,
            { paddingTop: Math.max(insets.top, 24) + 28, paddingBottom: 40 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={type.kicker}>Dokan Assistant</Text>
          <Text style={[type.largeTitle, { marginTop: 4 }]}>Dokan</Text>
          <Text style={[type.subhead, { marginBottom: 22 }]}>কাউন্টারে দ্রুত, হিসাবে পরিষ্কার</Text>

          <Glass style={styles.card} intensity={56}>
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
                <Text style={styles.label}>Shop type</Text>
                <View style={styles.typeWrap}>
                  {BUSINESS_TYPE_LIST.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => setBusinessType(p.id)}
                      style={[
                        styles.typeChip,
                        businessType === p.id ? { backgroundColor: p.accent, borderColor: p.accent } : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeChipText,
                          businessType === p.id ? { color: "#fff" } : null,
                        ]}
                      >
                        {p.bn}
                      </Text>
                    </Pressable>
                  ))}
                </View>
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
          </Glass>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  pad: { padding: space.lg },
  card: { padding: space.lg },
  tabs: {
    flexDirection: "row",
    gap: 4,
    marginBottom: space.lg,
    backgroundColor: "rgba(16,24,23,0.06)",
    borderRadius: radius.pill,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: radius.pill, alignItems: "center" },
  tabOn: { backgroundColor: colors.accent },
  tabText: { fontWeight: "600", color: colors.muted, fontSize: 15 },
  tabTextOn: { color: "#fff" },
  label: { fontSize: 13, color: colors.muted, marginBottom: 6, fontWeight: "600" },
  input: {
    borderWidth: 0,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 14,
    color: colors.ink,
    backgroundColor: "#F2F2F7",
    fontSize: 17,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  showBtn: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  showText: { fontWeight: "600", color: colors.accent, fontSize: 13 },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
    ...shadow.btn,
  },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 17 },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 10,
  },
  error: { color: colors.danger, fontWeight: "600" },
  typeWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 14 },
  typeChip: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  typeChipText: { fontSize: 12, fontWeight: "700", color: colors.ink },
});
