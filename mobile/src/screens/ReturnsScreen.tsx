import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Sale } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function ReturnsScreen() {
  const [billNo, setBillNo] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [damaged, setDamaged] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Record<string, unknown>[]>([]);

  useFocusEffect(
    useCallback(() => {
      void api
        .returns(30)
        .then((rows) => setHistory(Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []))
        .catch(() => undefined);
    }, []),
  );

  async function lookup() {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const s = await api.saleByBill(billNo.trim());
      setSale(s);
      setItemId(s.items?.[0]?.id || "");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Not found");
      setSale(null);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!sale || !itemId) {
      setError("Lookup a bill first");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.createReturn({
        bill_no: sale.bill_no,
        sale_item_id: itemId,
        qty,
        is_damaged: damaged,
        reason: damaged ? "damaged" : "customer return",
      });
      setMsg(
        damaged
          ? "রিটার্ন · নষ্ট (স্টকে ফিরবে না)"
          : "রিটার্ন · স্টকে ফিরেছে",
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Return failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Returns" subtitle="Good restocks · damaged does not">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="Bill no" value={billNo} onChangeText={setBillNo} />
      <Btn label="Lookup bill" onPress={() => void lookup()} busy={busy} />
      {sale ? (
        <>
          <Text style={{ fontWeight: "700", color: colors.ink }}>
            {sale.bill_no} · {money(sale.total)}
          </Text>
          {(sale.items || []).map((it) => (
            <Btn
              key={it.id}
              label={`${itemId === it.id ? "✓ " : ""}${it.qty} × ${money(it.unit_price)}`}
              tone={itemId === it.id ? "primary" : "ghost"}
              onPress={() => setItemId(it.id)}
            />
          ))}
          <Field placeholder="Qty" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
          <Btn
            label={damaged ? "✓ নষ্ট মাল (স্টক না)" : "ভালো মাল (স্টকে ফিরবে)"}
            tone="ghost"
            onPress={() => setDamaged((d) => !d)}
          />
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {damaged
              ? "টাকা ফেরত · স্টক বাড়বে না"
              : "টাকা ফেরত + স্টকে পরিমাণ ফিরে"}
          </Text>
          <Btn label="Save return" onPress={() => void submit()} busy={busy} />
        </>
      ) : null}
      <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 16, marginBottom: 8 }}>Recent</Text>
      {history.slice(0, 12).map((r, i) => (
        <Card key={String(r.id || i)}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>
            {String(r.bill_no || r.reason || "Return")}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {String(r.qty || "")} {r.is_damaged ? "· damaged" : ""}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
