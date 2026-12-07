import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import type { Product, StockCount } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function StockScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [history, setHistory] = useState<StockCount[]>([]);
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("0");
  const [damageQty, setDamageQty] = useState("1");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [data, counts] = await Promise.all([
        api.products(),
        api.stockCounts().catch(() => [] as StockCount[]),
      ]);
      setProducts(data.items);
      setHistory(counts);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function submitCount() {
    if (!variantId) {
      setError("Select a variant");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await api.createStockCount({
        lines: [{ variant_id: variantId, counted_qty: qty }],
        apply_adjustments: true,
        note: "Mobile stock count / correction",
      });
      setMsg("স্টক মিলানো হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Count failed");
    } finally {
      setBusy(false);
    }
  }

  async function recordDamage() {
    if (!variantId) {
      setError("Select a variant");
      return;
    }
    const n = Number(damageQty);
    if (!n || n <= 0) {
      setError("Damage qty needed");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await api.adjustStock({
        variant_id: variantId,
        qty_delta: String(-Math.abs(n)),
        note: "Mobile damage / spoilage",
      });
      setMsg("ক্ষতি রেকর্ড · স্টক কমেছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Damage failed");
    } finally {
      setBusy(false);
    }
  }

  const lines = products.flatMap((p) =>
    p.variants.map((v) => ({
      id: v.id,
      label: `${p.name} · ${v.name} (stock ${v.current_stock})`,
      stock: Number(v.current_stock),
    })),
  );

  return (
    <Screen title="Stock" subtitle="Count / match · damage · history">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      {lines.slice(0, 40).map((l) => (
        <Card key={l.id}>
          <Text
            style={{
              fontWeight: "600",
              color: variantId === l.id ? colors.accent : colors.ink,
            }}
            onPress={() => {
              setVariantId(l.id);
              setQty(String(l.stock));
            }}
          >
            {l.label}
          </Text>
          <Btn
            label={variantId === l.id ? "Selected" : "Select"}
            tone={variantId === l.id ? "primary" : "ghost"}
            onPress={() => {
              setVariantId(l.id);
              setQty(String(l.stock));
            }}
          />
        </Card>
      ))}
      <Field value={qty} onChangeText={setQty} keyboardType="decimal-pad" placeholder="Counted qty" />
      <Btn label="মিলিয়ে সেভ (count)" onPress={() => void submitCount()} busy={busy} />
      <Field
        value={damageQty}
        onChangeText={setDamageQty}
        keyboardType="decimal-pad"
        placeholder="Damage qty"
      />
      <Btn label="ক্ষতি রেকর্ড" tone="ghost" onPress={() => void recordDamage()} busy={busy} />

      <Card>
        <Text style={{ fontWeight: "800", color: colors.ink, marginBottom: 8 }}>
          Count history
        </Text>
        {!history.length ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>এখনো কোনো কাউন্ট নেই</Text>
        ) : (
          history.slice(0, 12).map((c) => (
            <Text key={c.id} style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
              {new Date(c.created_at).toLocaleString()} · {c.lines.length} lines
              {c.note ? ` · ${c.note}` : ""}
            </Text>
          ))
        )}
      </Card>
    </Screen>
  );
}
