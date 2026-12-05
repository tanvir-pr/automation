import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money, monthStartISO, todayISO } from "../api";
import type {
  Branch,
  ExpenseSummary,
  ExpiringItem,
  InsightsAnalytics,
  LowStockItem,
  SalesSummary,
} from "../types";
import { useI18n } from "../i18n";
import { Btn, Card, Field, Msg, Screen, Stat, Row } from "../ui";
import { colors, space } from "../theme";

export function InsightsScreen() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [analytics, setAnalytics] = useState<InsightsAnalytics | null>(null);
  const [expenses, setExpenses] = useState<ExpenseSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [reorder, setReorder] = useState<Record<string, unknown>[]>([]);
  const [seasonal, setSeasonal] = useState<Record<string, unknown>[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchName, setBranchName] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const from = monthStartISO();
      const to = todayISO();
      const [s, a, e, l, x, r, se, b] = await Promise.all([
        api.salesSummary(from, to),
        api.insightsAnalytics(from, to, "auto"),
        api.expenseSummary(from, to),
        api.lowStock(),
        api.expiring(30),
        api.reorder(14),
        api.seasonal(),
        api.branches().catch(() => [] as Branch[]),
      ]);
      setSummary(s);
      setAnalytics(a);
      setExpenses(e);
      setLow(l);
      setExpiring(x);
      setReorder(r.suggestions || []);
      setSeasonal(se.items || []);
      setBranches(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const profit = Number(summary?.estimated_profit || 0);
  const ops = Number(expenses?.operating_amount || 0);
  const loss = Number(expenses?.loss_amount || 0);
  const iv = analytics?.invest_vs_profit;

  return (
    <Screen
      title={bn ? "ইনসাইট" : "Insights"}
      subtitle={bn ? "টপ প্রোডাক্ট, ক্যাটাগরি, লাভ" : "Bestsellers, category, profit"}
    >
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Btn label={bn ? "রিফ্রেশ" : "Refresh"} onPress={() => void load()} busy={busy} />

      <Row>
        <Stat label={bn ? "মাসিক বিক্রি" : "Month sales"} value={money(summary?.total_sales)} />
        <Stat label={bn ? "নেট" : "Net"} value={money(profit - ops - loss)} />
      </Row>
      {iv ? (
        <Row>
          <Stat label={bn ? "স্টক ইনভেস্ট" : "Stock invest"} value={money(iv.stock_at_cost)} />
          <Stat
            label={bn ? "ROI %" : "ROI %"}
            value={`${Number(iv.roi_on_stock_pct || 0).toFixed(1)}%`}
          />
        </Row>
      ) : null}
      {iv ? (
        <Row>
          <Stat label={bn ? "কেনা" : "Purchases"} value={money(iv.purchases_in_period)} />
          <Stat
            label={bn ? "মার্জিন %" : "Margin %"}
            value={`${Number(iv.gross_margin_pct || 0).toFixed(1)}%`}
          />
        </Row>
      ) : null}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "টপ প্রোডাক্ট" : "Top products"}
      </Text>
      {(analytics?.bestsellers || []).slice(0, 8).map((b) => (
        <Card key={b.variant_id}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>
            {b.product_name}
            {b.variant_name && b.variant_name !== "Default" ? ` · ${b.variant_name}` : ""}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {b.category} · qty {b.qty_sold} · {money(b.revenue)}
            {bn ? " · লাভ " : " · profit "}
            {money(b.est_profit)}
          </Text>
        </Card>
      ))}
      {!analytics?.bestsellers?.length ? (
        <Text style={{ color: colors.muted }}>{bn ? "ডেটা নেই" : "No data"}</Text>
      ) : null}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "ক্যাটাগরি" : "Categories"}
      </Text>
      {(analytics?.by_category || []).slice(0, 8).map((c) => (
        <Card key={c.category}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{c.category}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {money(c.revenue)} · {c.share_pct}% · {bn ? "লাভ" : "profit"} {money(c.est_profit)}
          </Text>
        </Card>
      ))}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "কাঁচা ডেটা · বিক্রি কেমন" : "Raw data · how sales look"}
      </Text>
      {(() => {
        const from = analytics?.from_date || monthStartISO();
        const to = analytics?.to_date || todayISO();
        const days = Math.max(
          1,
          Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1,
        );
        const salesAmt = Number(summary?.total_sales || 0);
        const bills = Number(summary?.bill_count || 0);
        const avgDay = salesAmt / days;
        const avgBill = bills > 0 ? salesAmt / bills : 0;
        return (
          <Card>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>
              {bn ? "গড় দৈনিক" : "Avg daily"}: {money(avgDay)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {bn ? "গড় বিল" : "Avg bill"}: {money(avgBill)} · {days} {bn ? "দিন" : "days"} ·{" "}
              {bills} {bn ? "বিল" : "bills"}
            </Text>
          </Card>
        );
      })()}
      {(analytics?.trend || []).map((t) => {
        const salesN = Number(t.sales || 0);
        const profitN = Number(t.profit || 0);
        const costsN = Number(t.costs || 0);
        return (
          <Card key={t.period}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>{t.period}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {bn ? "বিল" : "Bills"} {t.bill_count} · {bn ? "বিক্রি" : "Sales"} {money(t.sales)} ·{" "}
              {bn ? "লাভ" : "profit"} {money(t.profit)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {bn ? "কেনা" : "Buy"} {money(t.purchases)} · {bn ? "খরচ" : "costs"} {money(t.costs)} ·{" "}
              {bn ? "নেট≈" : "net≈"} {money(profitN - costsN)}
            </Text>
            {salesN <= 0 ? (
              <Text style={{ color: colors.danger, fontSize: 11 }}>
                {bn ? "এই পিরিয়ডে বিক্রি ০" : "Zero sales this period"}
              </Text>
            ) : null}
          </Card>
        );
      })}
      {!analytics?.trend?.length ? (
        <Text style={{ color: colors.muted }}>{bn ? "ট্রেন্ড ডেটা নেই" : "No trend rows"}</Text>
      ) : null}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "পেমেন্ট মিক্স" : "Payment mix"}
      </Text>
      <View style={{ gap: space.sm }}>
        {(analytics?.payment_mix || []).map((p) => (
          <Text key={p.name} style={{ color: colors.ink, fontSize: 13 }}>
            {p.name}: {money(p.amount)}
          </Text>
        ))}
      </View>

      {analytics?.returns ? (
        <>
          <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
            {bn ? "রিটার্ন" : "Returns"}
          </Text>
          <Card>
            <Text style={{ color: colors.ink }}>
              {analytics.returns.return_count} {bn ? "রিটার্ন" : "returns"} ·{" "}
              {money(analytics.returns.refund_amount)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {bn ? "নষ্ট" : "Damaged"}: {analytics.returns.damaged_count} ·{" "}
              {money(analytics.returns.damaged_refund)}
            </Text>
          </Card>
        </>
      ) : null}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "রিঅর্ডার" : "Reorder"}
      </Text>
      {reorder.length === 0 ? (
        <Text style={{ color: colors.muted }}>{bn ? "সাজেশন নেই" : "No suggestions"}</Text>
      ) : (
        reorder.slice(0, 12).map((row, i) => (
          <Card key={i}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>
              {String(row.product_name || row.name || "Item")}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {row.suggested_qty != null ? `qty ${String(row.suggested_qty)}` : ""}
              {row.current_stock != null ? ` · stock ${String(row.current_stock)}` : ""}
            </Text>
          </Card>
        ))
      )}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "মৌসুমি" : "Seasonal"}
      </Text>
      {seasonal.slice(0, 12).map((row, i) => (
        <Card key={`s-${i}`}>
          <Text style={{ color: colors.ink }}>
            {String(row.product_name || row.name || JSON.stringify(row))}
          </Text>
        </Card>
      ))}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "লো / মেয়াদ" : "Low / expiry"}
      </Text>
      {low.slice(0, 6).map((i, idx) => (
        <Card key={`l-${idx}`}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{i.product_name}</Text>
          <Text style={{ color: colors.danger, fontSize: 12 }}>stock {i.current_stock}</Text>
        </Card>
      ))}
      {expiring.slice(0, 6).map((i, idx) => (
        <Card key={`e-${idx}`}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{i.product_name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{i.expiry_date}</Text>
        </Card>
      ))}

      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>
        {bn ? "ব্রাঞ্চ" : "Branches"}
      </Text>
      <Field
        placeholder={bn ? "ব্রাঞ্চ নাম" : "Branch name"}
        value={branchName}
        onChangeText={setBranchName}
      />
      <Btn
        label={bn ? "ব্রাঞ্চ যোগ" : "Add branch"}
        onPress={() => {
          if (!branchName.trim()) return;
          void api
            .createBranch({ name: branchName.trim() })
            .then(async () => {
              setBranchName("");
              setMsg(bn ? "ব্রাঞ্চ যোগ হয়েছে" : "Branch added");
              setBranches(await api.branches());
            })
            .catch((e) => setError(e instanceof ApiError ? e.message : "Failed"));
        }}
      />
      {branches.map((b) => (
        <Card key={b.id}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{b.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{b.code || b.address || "—"}</Text>
        </Card>
      ))}
    </Screen>
  );
}
