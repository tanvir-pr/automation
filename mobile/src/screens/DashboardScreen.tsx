import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError, money, monthStartISO, todayISO } from "../api";
import type { ExpiringItem, LowStockItem, SalesSummary } from "../types";
import { Card, Msg, Stat } from "../ui";
import { colors, radius, shadow, space } from "../theme";
import { useAuth } from "../auth";

export function DashboardScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { shopName, user } = useAuth();
  const [today, setToday] = useState<SalesSummary | null>(null);
  const [month, setMonth] = useState<SalesSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = todayISO();
      const [t, m, l, e] = await Promise.all([
        api.salesSummary(d, d),
        api.salesSummary(monthStartISO(), d),
        api.lowStock(),
        api.expiring(30),
      ]);
      setToday(t);
      setMonth(m);
      setLow(l);
      setExpiring(e);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        padding: space.lg,
        paddingTop: Math.max(insets.top, 16) + 8,
        paddingBottom: 40,
      }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      <Text style={styles.kicker}>
        {new Date().getHours() < 12
          ? "শুভ সকাল"
          : new Date().getHours() < 17
            ? "শুভ অপরাহ্ন"
            : "শুভ সন্ধ্যা"}
      </Text>
      <Text style={styles.title}>{shopName || "Dashboard"}</Text>
      <Text style={styles.sub}>
        {user?.name || "Owner"} · আজকের বিক্রি ও স্টক
      </Text>

      <View style={styles.actions}>
        <Pressable style={styles.primaryBtn} onPress={() => nav.navigate("POS")}>
          <Text style={styles.primaryBtnText}>Quick sale</Text>
        </Pressable>
        <Pressable style={styles.ghostBtn} onPress={() => nav.navigate("Chat")}>
          <Text style={styles.ghostBtnText}>AI helper</Text>
        </Pressable>
      </View>

      <Msg text={error} />

      <View style={styles.stats}>
        <Stat label="Today sales" value={money(today?.total_sales)} />
        <Stat label="Today profit" value={money(today?.estimated_profit)} />
        <Stat label="Bills today" value={String(today?.bill_count ?? "—")} />
        <Stat label="Month sales" value={money(month?.total_sales)} />
      </View>

      <Text style={styles.section}>Low stock</Text>
      {low.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>সব ঠিক আছে</Text>
          <Text style={styles.cardMeta}>লো-স্টক আইটেম নেই</Text>
        </Card>
      ) : (
        low.slice(0, 6).map((i, idx) => (
          <Card key={`${i.product_name}-${idx}`}>
            <Text style={styles.cardTitle}>
              {i.product_name} · {i.variant_name}
            </Text>
            <Text style={[styles.cardMeta, { color: colors.danger, fontWeight: "700" }]}>
              Stock {i.current_stock} / thresh {i.low_stock_threshold}
            </Text>
          </Card>
        ))
      )}

      <Text style={styles.section}>Expiring (30d)</Text>
      {expiring.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>কিছু নেই</Text>
          <Text style={styles.cardMeta}>৩০ দিনের মধ্যে এক্সপায়ারি নেই</Text>
        </Card>
      ) : (
        expiring.slice(0, 6).map((i, idx) => (
          <Card key={`${i.product_name}-e-${idx}`}>
            <Text style={styles.cardTitle}>
              {i.product_name} · {i.variant_name}
            </Text>
            <Text style={styles.cardMeta}>
              {i.expiry_date} · qty {i.qty}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  kicker: {
    color: colors.accent,
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
    marginTop: 4,
  },
  sub: { color: colors.muted, marginTop: 4, marginBottom: space.lg },
  actions: { flexDirection: "row", gap: 10, marginBottom: space.md },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    ...shadow.soft,
  },
  primaryBtnText: { color: "#fff", fontWeight: "800" },
  ghostBtn: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghostBtnText: { color: colors.ink, fontWeight: "800" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  section: {
    marginTop: space.lg,
    marginBottom: space.sm,
    fontWeight: "800",
    color: colors.ink,
    fontSize: 16,
  },
  muted: { color: colors.muted, marginBottom: 8 },
  cardTitle: { fontWeight: "700", color: colors.ink },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
