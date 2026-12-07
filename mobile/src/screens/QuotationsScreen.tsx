import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, deviceId, money } from "../api";
import type { Product, Quotation, Shift } from "../types";
import { Btn, Card, Chip, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

type Line = { variant_id: string; label: string; qty: string; unit_price: string };

export function QuotationsScreen() {
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [openShift, setOpenShift] = useState<Shift | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [list, prod, shift] = await Promise.all([
        api.quotations(),
        api.products(q.trim() || undefined),
        api.myOpenShift().catch(() => null),
      ]);
      setQuotes(list);
      setProducts(prod.items);
      setOpenShift(shift);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, [q]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function addVariant(p: Product, variantId: string) {
    const v = p.variants.find((x) => x.id === variantId);
    if (!v) return;
    setLines((prev) => [
      ...prev,
      {
        variant_id: v.id,
        label: `${p.name} · ${v.name}`,
        qty: "1",
        unit_price: String(v.retail_price),
      },
    ]);
  }

  async function saveQuote() {
    if (!lines.length) return;
    setBusy(true);
    setError("");
    try {
      await api.createQuotation({
        customer_name: name.trim() || null,
        discount: "0",
        items: lines.map((l) => ({
          variant_id: l.variant_id,
          qty: l.qty,
          unit_price: l.unit_price,
          discount: "0",
        })),
      });
      setLines([]);
      setName("");
      setMsg("কোটেশন সেভ হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function convert(item: Quotation) {
    if (!openShift) {
      setError("কনভার্টের আগে শিফট খুলুন");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const sale = await api.convertQuotation(item.id, {
        device_id: deviceId(),
        shift_id: openShift.id,
        payments: [{ method: "cash", amount: item.total }],
      });
      setMsg(`সেলে কনভার্ট · ${sale.bill_no}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Convert failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Quotations" subtitle="অফার পাঠান, পরে সেলে কনভার্ট">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      {!openShift ? (
        <Card>
          <Text style={{ color: colors.warn, fontWeight: "700" }}>
            কনভার্ট করতে শিফট খোলা থাকতে হবে
          </Text>
        </Card>
      ) : null}

      <Field placeholder="কাস্টমার নাম (ঐচ্ছিক)" value={name} onChangeText={setName} />
      <Row>
        <Field
          style={{ flex: 1 }}
          placeholder="পণ্য খুঁজুন"
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => void load()}
        />
        <Btn label="Find" onPress={() => void load()} />
      </Row>

      {products.slice(0, 8).map((p) =>
        p.variants.slice(0, 2).map((v) => (
          <Card key={v.id}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>
              {p.name} · {v.name}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{money(v.retail_price)}</Text>
            <Btn label="Add line" tone="ghost" compact onPress={() => addVariant(p, v.id)} />
          </Card>
        )),
      )}

      {lines.map((l, i) => (
        <Card key={`${l.variant_id}-${i}`}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{l.label}</Text>
          <Row>
            <Field style={{ flex: 1 }} value={l.qty} onChangeText={(v) => {
              setLines((prev) => prev.map((x, idx) => (idx === i ? { ...x, qty: v } : x)));
            }} keyboardType="decimal-pad" />
            <Field style={{ flex: 1 }} value={l.unit_price} onChangeText={(v) => {
              setLines((prev) => prev.map((x, idx) => (idx === i ? { ...x, unit_price: v } : x)));
            }} keyboardType="decimal-pad" />
          </Row>
          <Btn
            label="Remove"
            tone="danger"
            compact
            onPress={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
          />
        </Card>
      ))}

      <Btn label={`Save quote · ${lines.length} lines`} onPress={() => void saveQuote()} busy={busy} disabled={!lines.length} />

      <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 12, marginBottom: 8 }}>Saved</Text>
      {quotes.map((item) => (
        <Card key={item.id}>
          <Text style={{ fontWeight: "800", color: colors.ink }}>{item.quote_no}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {item.customer_name || "Walk-in"} · {money(item.total)} · {item.status}
          </Text>
          {item.items.slice(0, 4).map((it) => (
            <Text key={it.id} style={{ color: colors.muted, fontSize: 12 }}>
              {it.product_name || it.variant_id.slice(0, 8)} × {it.qty}
            </Text>
          ))}
          {item.status !== "converted" ? (
            <Btn label="Convert to sale" onPress={() => void convert(item)} busy={busy} />
          ) : (
            <Chip label="Converted" active onPress={() => undefined} />
          )}
        </Card>
      ))}
    </Screen>
  );
}
