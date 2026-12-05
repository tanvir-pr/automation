import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Sale } from "../types";
import { useI18n } from "../i18n";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors, radius, space } from "../theme";

type RefundMethod = "cash" | "bkash" | "nagad" | "bank" | "credit";

type ReturnRow = {
  id?: string;
  bill_no?: string | null;
  product_name?: string | null;
  variant_name?: string | null;
  qty?: string | number;
  refund_amount?: string | number;
  is_damaged?: boolean;
};

const METHODS: { id: RefundMethod; en: string; bn: string }[] = [
  { id: "cash", en: "Cash", bn: "ক্যাশ" },
  { id: "bkash", en: "bKash", bn: "bKash" },
  { id: "nagad", en: "Nagad", bn: "Nagad" },
  { id: "bank", en: "Bank", bn: "ব্যাংক" },
  { id: "credit", en: "Cut from due", bn: "বাকি থেকে কাটুন" },
];

export function ReturnsScreen() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [billNo, setBillNo] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [damaged, setDamaged] = useState(false);
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("cash");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ReturnRow[]>([]);

  const refundPreview = useMemo(() => {
    if (!sale?.items?.length) return 0;
    let total = 0;
    for (const it of sale.items) {
      const qty = Number(selected[it.id] || 0);
      if (qty <= 0) continue;
      const disc = Number(it.discount || 0);
      const unitNet = Number(it.unit_price) - disc / Math.max(Number(it.qty), 1);
      total += unitNet * qty;
    }
    return total;
  }, [sale, selected]);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await api.returns(30);
      setHistory(Array.isArray(rows) ? (rows as ReturnRow[]) : []);
    } catch {
      /* optional */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
  );

  function pickDefaultRefund(s: Sale) {
    const methods = (s.payments || []).map((p) => p.method);
    const nonCredit = methods.find((m) => m && m !== "credit");
    if (nonCredit === "bkash" || nonCredit === "nagad" || nonCredit === "bank" || nonCredit === "cash") {
      setRefundMethod(nonCredit);
      return;
    }
    if (methods.includes("credit")) {
      setRefundMethod("credit");
      return;
    }
    setRefundMethod("cash");
  }

  async function lookup(bill?: string) {
    const no = (bill ?? billNo).trim();
    if (!no) {
      setError(bn ? "বিল নম্বর দিন" : "Enter bill number");
      return;
    }
    setBillNo(no);
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const s = await api.saleByBill(no);
      setSale(s);
      const init: Record<string, string> = {};
      (s.items || []).forEach((it) => {
        init[it.id] = "";
      });
      setSelected(init);
      setDamaged(false);
      pickDefaultRefund(s);
      await loadHistory();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Not found");
      setSale(null);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!sale) {
      setError(bn ? "আগে বিল খুঁজুন" : "Lookup a bill first");
      return;
    }
    const lines = Object.entries(selected).filter(([, qty]) => Number(qty) > 0);
    if (!lines.length) {
      setError(bn ? "অন্তত এক লাইনে পরিমাণ দিন" : "Enter qty on at least one line");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      for (const [sale_item_id, qty] of lines) {
        await api.createReturn({
          bill_no: sale.bill_no,
          sale_item_id,
          qty,
          is_damaged: damaged,
          reason: damaged ? "damaged" : "customer return",
          refund_method: refundMethod,
        });
      }
      setMsg(
        [
          bn ? `${lines.length} লাইন রিটার্ন` : `${lines.length} line(s) returned`,
          damaged
            ? bn
              ? "নষ্ট → ক্ষতিতে যোগ · স্টক বাড়েনি"
              : "damaged → loss · no restock"
            : bn
              ? "ভালো → স্টকে ফিরেছে"
              : "good → restocked",
          `৳${money(refundPreview)}`,
        ].join(" · "),
      );
      await loadHistory();
      await lookup(sale.bill_no);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Return failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title={bn ? "রিটার্ন" : "Returns"}
      subtitle={
        bn
          ? "বিল খুঁজুন · ভালো মাল স্টকে + রিফান্ড · নষ্ট মাল ক্ষতিতে"
          : "Lookup bill · good restocks + refund · damaged → loss"
      }
    >
      <Msg text={error} />
      <Msg text={msg} tone="ok" />

      <Field
        placeholder={bn ? "বিল নম্বর (BILL-…)" : "Bill no (BILL-…)"}
        value={billNo}
        onChangeText={setBillNo}
        autoCapitalize="characters"
      />
      <Btn label={bn ? "বিল খুঁজুন" : "Lookup bill"} onPress={() => void lookup()} busy={busy} />

      {sale ? (
        <Card>
          <Text style={{ fontWeight: "800", color: colors.ink, fontSize: 16 }}>
            {sale.bill_no} · {money(sale.total)}
          </Text>
          {sale.customer_name ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{sale.customer_name}</Text>
          ) : null}
          {sale.payments?.length ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
              {(sale.payments || []).map((p) => `${p.method} ${money(p.amount)}`).join(" · ")}
            </Text>
          ) : null}

          <View style={{ marginTop: space.md, gap: 8 }}>
            {(sale.items || []).map((it) => {
              const name = it.product_name || it.variant_id.slice(0, 8);
              const vname = it.variant_name;
              return (
                <View
                  key={it.id}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: 10,
                    gap: 6,
                  }}
                >
                  <Text style={{ fontWeight: "700", color: colors.ink }}>
                    {name}
                    {vname && vname !== "Default" ? ` · ${vname}` : ""}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {bn ? "বিক্রি" : "sold"} {it.qty} × {money(it.unit_price)}
                  </Text>
                  <Field
                    placeholder={bn ? "রিটার্ন পরিমাণ" : "Return qty"}
                    value={selected[it.id] || ""}
                    onChangeText={(v) => setSelected((prev) => ({ ...prev, [it.id]: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              );
            })}
          </View>

          <Text style={{ fontWeight: "700", color: colors.ink, marginTop: space.md, marginBottom: 6 }}>
            {bn ? "রিফান্ড মাধ্যম" : "Refund via"}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {METHODS.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => setRefundMethod(m.id)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: refundMethod === m.id ? colors.accent : colors.border,
                  backgroundColor: refundMethod === m.id ? colors.accentSoft : "transparent",
                }}
              >
                <Text
                  style={{
                    color: refundMethod === m.id ? colors.accent : colors.ink,
                    fontWeight: "600",
                    fontSize: 12,
                  }}
                >
                  {bn ? m.bn : m.en}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 10 }}>
            {bn ? "আনুমানিক রিফান্ড" : "Est. refund"}:{" "}
            <Text style={{ fontWeight: "800", color: colors.ink }}>৳{money(refundPreview)}</Text>
          </Text>

          <View style={{ marginTop: space.md }}>
            <Btn
              label={
                damaged
                  ? bn
                    ? "✓ নষ্ট মাল (ক্ষতিতে যাবে · স্টক না)"
                    : "✓ Damaged (→ loss · no restock)"
                  : bn
                    ? "ভালো মাল (স্টকে ফিরবে)"
                    : "Good stock (will restock)"
              }
              tone="ghost"
              onPress={() => setDamaged((d) => !d)}
            />
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
              {damaged
                ? bn
                  ? "টাকা রিফান্ড হবে · স্টক বাড়বে না · খরচ/ক্ষতিতে যোগ।"
                  : "Refund paid · no restock · posted to Costs / loss."
                : bn
                  ? "টাকা রিফান্ড + স্টকে পরিমাণ ফিরে যাবে।"
                  : "Refund + quantity returns to stock."}
            </Text>
          </View>

          <View style={{ marginTop: space.md }}>
            <Btn
              label={
                bn
                  ? `রিটার্ন সেভ · ৳${money(refundPreview)}`
                  : `Save return · ৳${money(refundPreview)}`
              }
              onPress={() => void submit()}
              busy={busy}
              disabled={refundPreview <= 0}
            />
          </View>
        </Card>
      ) : (
        <Card>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            {bn
              ? "বিল নম্বর দিয়ে খুঁজুন — লাইন এখানে দেখাবে।"
              : "Lookup a bill number — lines appear here."}
          </Text>
        </Card>
      )}

      <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 16, marginBottom: 8 }}>
        {bn ? "সাম্প্রতিক রিটার্ন" : "Recent returns"}
      </Text>
      {history.slice(0, 12).map((r, i) => (
        <Card key={String(r.id || i)}>
          <Pressable onPress={() => r.bill_no && void lookup(String(r.bill_no))}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>
              {String(r.bill_no || "Return")}
              {r.product_name ? ` · ${r.product_name}` : ""}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {String(r.qty || "")}
              {r.refund_amount != null ? ` · ৳${money(r.refund_amount)}` : ""}
              {r.is_damaged ? (bn ? " · নষ্ট/ক্ষতি" : " · damaged") : bn ? " · ভালো" : " · good"}
            </Text>
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}
