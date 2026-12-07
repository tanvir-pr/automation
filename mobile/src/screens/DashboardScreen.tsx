import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError, money, monthStartISO, todayISO } from "../api";
import type {
  Customer,
  ExpiringItem,
  LowStockItem,
  SalesSummary,
  ShopFinanceSnapshot,
} from "../types";
import { Atmosphere, Card, Glass, Msg } from "../ui";
import { colors, radius, shadow, space, tabReserve, type } from "../theme";
import { useAuth } from "../auth";

function dueOf(c: Customer) {
  return Number(c.current_due ?? c.due_balance ?? 0);
}

export function DashboardScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { shopName, user } = useAuth();
  const [today, setToday] = useState<SalesSummary | null>(null);
  const [month, setMonth] = useState<SalesSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [finance, setFinance] = useState<ShopFinanceSnapshot | null>(null);
  const [dueCustomers, setDueCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = todayISO();
      const [t, m, l, e, f, customers] = await Promise.all([
        api.salesSummary(d, d),
        api.salesSummary(monthStartISO(), d),
        api.lowStock(),
        api.expiring(30),
        api.financeSnapshot().catch(() => null),
        api.customers().catch(() => [] as Customer[]),
      ]);
      setToday(t);
      setMonth(m);
      setLow(l);
      setExpiring(e);
      setFinance(f);
      setDueCustomers(
        [...customers]
          .filter((c) => dueOf(c) > 0)
          .sort((a, b) => dueOf(b) - dueOf(a))
          .slice(0, 8),
      );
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

  const greet =
    new Date().getHours() < 12
      ? "শুভ সকাল"
      : new Date().getHours() < 17
        ? "শুভ অপরাহ্ন"
        : "শুভ সন্ধ্যা";

  return (
    <View style={styles.root}>
      <Atmosphere />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: Math.max(insets.top, 16) + 4,
          paddingBottom: tabReserve + 16,
        }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
      >
        <Text style={type.kicker}>{greet}</Text>
        <Text style={[type.largeTitle, { marginTop: 2 }]} numberOfLines={1}>
          {shopName || "Dashboard"}
        </Text>
        <Text style={[type.subhead, { marginTop: 4, marginBottom: 16 }]}>
          {user?.name || "Owner"} · আজকের হিসাব
        </Text>

        <Glass style={styles.hero} intensity={52}>
          <Text style={type.caption}>আজকের বিক্রি</Text>
          <Text style={[type.money, { marginTop: 2 }]}>{money(today?.total_sales)}</Text>
          <View style={styles.heroRow}>
            <View style={styles.heroCell}>
              <Text style={type.caption}>লাভ</Text>
              <Text style={type.moneySm}>{money(today?.estimated_profit)}</Text>
            </View>
            <View style={styles.heroRule} />
            <View style={styles.heroCell}>
              <Text style={type.caption}>বিল</Text>
              <Text style={type.moneySm}>{String(today?.bill_count ?? "—")}</Text>
            </View>
            <View style={styles.heroRule} />
            <View style={styles.heroCell}>
              <Text style={type.caption}>বাকি</Text>
              <Text style={type.moneySm}>{money(today?.credit)}</Text>
            </View>
          </View>
        </Glass>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed ? { opacity: 0.9, transform: [{ scale: 0.985 }] } : null]}
            onPress={() => nav.navigate("POS")}
          >
            <Text style={styles.primaryBtnText}>কুইক সেল</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.ghostBtn, pressed ? { opacity: 0.85 } : null]}
            onPress={() => nav.navigate("Chat")}
          >
            <Text style={styles.ghostBtnText}>AI হেল্পার</Text>
          </Pressable>
        </View>

        <Msg text={error} />

        <View style={styles.stats}>
          <View style={{ flex: 1 }}>
            <Glass style={styles.mini}>
              <Text style={type.caption}>মাসিক বিক্রি</Text>
              <Text style={[type.moneySm, { marginTop: 6 }]}>{money(month?.total_sales)}</Text>
            </Glass>
          </View>
          {finance ? (
            <View style={{ flex: 1 }}>
              <Glass style={styles.mini}>
                <Text style={type.caption}>স্টক (বিক্রি)</Text>
                <Text style={[type.moneySm, { marginTop: 6 }]} numberOfLines={1}>
                  {money(finance.inventory.stock_at_sell)}
                </Text>
              </Glass>
            </View>
          ) : null}
        </View>

        <Text style={styles.section}>পেমেন্ট</Text>
        <Card>
          {            (
            [
              ["ক্যাশ", today?.cash],
              ["বিকাশ", today?.bkash],
              ["নগদ", today?.nagad],
              ["ব্যাংক", today?.bank],
              ["বাকি", today?.credit],
            ] as const
          ).map(([label, value]) => {
            const n = Number(value || 0);
            const peak = Math.max(
              Number(today?.cash || 0),
              Number(today?.bkash || 0),
              Number(today?.nagad || 0),
              Number(today?.bank || 0),
              Number(today?.credit || 0),
              1,
            );
            return (
              <View key={label} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={type.footnote}>{label}</Text>
                  <Text style={[type.headline, { fontSize: 15 }]}>{money(value)}</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${Math.min(100, (n / peak) * 100)}%` }]} />
                </View>
              </View>
            );
          })}
        </Card>

        <Text style={styles.section}>বাকি আদায়</Text>
        <Glass style={{ paddingVertical: 4 }}>
          {!dueCustomers.length ? (
            <View style={styles.groupPad}>
              <Text style={type.headline}>আজ কোনো বাকি নেই</Text>
              <Text style={type.footnote}>সব কাস্টমার পরিশোধ করেছে</Text>
            </View>
          ) : (
            dueCustomers.map((c, idx) => (
              <View key={c.id}>
                {idx ? <View style={styles.hairline} /> : null}
                <Pressable style={styles.groupPad} onPress={() => nav.navigate("Customers")}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={type.headline}>{c.name}</Text>
                      <Text style={type.footnote}>{c.phone || "—"}</Text>
                    </View>
                    <Text style={[type.moneySm, { color: colors.danger }]}>
                      {money(dueOf(c))}
                    </Text>
                  </View>
                </Pressable>
              </View>
            ))
          )}
        </Glass>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [styles.ghostBtn, pressed ? { opacity: 0.85 } : null]}
            onPress={() => nav.navigate("Money")}
          >
            <Text style={styles.ghostBtnText}>টাকার হিসাব</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.ghostBtn, pressed ? { opacity: 0.85 } : null]}
            onPress={() => nav.navigate("Customers")}
          >
            <Text style={styles.ghostBtnText}>কাস্টমার</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>লো স্টক</Text>
        <Glass style={{ paddingVertical: 4 }}>
          {low.length === 0 ? (
            <View style={styles.groupPad}>
              <Text style={type.headline}>সব ঠিক আছে</Text>
              <Text style={type.footnote}>লো-স্টক আইটেম নেই</Text>
            </View>
          ) : (
            low.slice(0, 6).map((i, idx) => (
              <View key={`${i.product_name}-${idx}`}>
                {idx ? <View style={styles.hairline} /> : null}
                <View style={styles.groupPad}>
                  <Text style={type.headline}>
                    {i.product_name} · {i.variant_name}
                  </Text>
                  <Text style={[type.footnote, { color: colors.danger, fontWeight: "600" }]}>
                    Stock {i.current_stock} / thresh {i.low_stock_threshold}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Glass>

        <Text style={styles.section}>এক্সপায়ারি (৩০ দিন)</Text>
        <Glass style={{ paddingVertical: 4 }}>
          {expiring.length === 0 ? (
            <View style={styles.groupPad}>
              <Text style={type.headline}>কিছু নেই</Text>
              <Text style={type.footnote}>৩০ দিনের মধ্যে এক্সপায়ারি নেই</Text>
            </View>
          ) : (
            expiring.slice(0, 6).map((i, idx) => (
              <View key={`${i.product_name}-e-${idx}`}>
                {idx ? <View style={styles.hairline} /> : null}
                <View style={styles.groupPad}>
                  <Text style={type.headline}>
                    {i.product_name} · {i.variant_name}
                  </Text>
                  <Text style={type.footnote}>
                    {i.expiry_date} · qty {i.qty}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Glass>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  hero: { padding: 20, marginBottom: 14 },
  heroRow: { flexDirection: "row", alignItems: "center", marginTop: 16 },
  heroCell: { flex: 1 },
  heroRule: { width: 1, height: 36, backgroundColor: colors.border, marginHorizontal: 8 },
  actions: { flexDirection: "row", gap: 10, marginBottom: space.md },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 15,
    alignItems: "center",
    ...shadow.btn,
  },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  ghostBtn: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderRadius: radius.pill,
    paddingVertical: 15,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  ghostBtnText: { color: colors.ink, fontWeight: "700", fontSize: 16 },
  stats: { flexDirection: "row", gap: 10 },
  mini: { padding: 14 },
  section: {
    ...type.headline,
    marginTop: 22,
    marginBottom: 8,
  },
  barTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(16,24,23,0.06)",
    overflow: "hidden",
    marginTop: 6,
  },
  barFill: { height: 5, backgroundColor: colors.accent, borderRadius: 99 },
  groupPad: { paddingHorizontal: 14, paddingVertical: 12 },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 14 },
});
