import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Product } from "../types";
import { Btn, Card, Msg, Screen } from "../ui";
import { colors } from "../theme";

type LabelRow = { id: string; name: string; barcode: string; price: string };

export function LabelsScreen() {
  const [rows, setRows] = useState<LabelRow[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api.products();
      const next: LabelRow[] = [];
      data.items.forEach((p: Product) => {
        p.variants.forEach((v) => {
          next.push({
            id: v.id,
            name: `${p.name} · ${v.name}`,
            barcode: v.barcode || "",
            price: String(v.retail_price),
          });
        });
      });
      setRows(next);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function gen(id: string) {
    setBusy(id);
    setError("");
    try {
      await api.generateBarcode(id);
      setMsg("বারকোড জেনারেট হয়েছে");
      setSelected((s) => ({ ...s, [id]: true }));
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const printRows = rows.filter((r) => selected[r.id] && r.barcode);

  return (
    <Screen title="Barcode labels" subtitle="জেনারেট করুন, সিলেক্ট করুন, স্ক্রিনশট নিন">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Card>
        <Text style={{ fontWeight: "700", color: colors.ink }}>
          Selected {printRows.length} · screenshot this preview to print
        </Text>
      </Card>

      {printRows.map((r) => (
        <Card key={`p-${r.id}`}>
          <Text style={{ textAlign: "center", fontWeight: "800", color: colors.ink }}>{r.name}</Text>
          <Text
            style={{
              textAlign: "center",
              fontFamily: "monospace",
              fontSize: 18,
              letterSpacing: 2,
              fontWeight: "800",
              marginVertical: 8,
              color: colors.ink,
            }}
          >
            {r.barcode}
          </Text>
          <Text style={{ textAlign: "center", fontWeight: "700", color: colors.accent }}>
            {money(r.price)}
          </Text>
        </Card>
      ))}

      {!rows.length ? (
        <Card>
          <Text style={{ color: colors.muted }}>আগে পণ্য যোগ করুন</Text>
        </Card>
      ) : (
        rows.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => r.barcode && setSelected((s) => ({ ...s, [r.id]: !s[r.id] }))}
          >
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ flex: 1, fontWeight: "700", color: colors.ink }}>{r.name}</Text>
                <Text style={{ fontWeight: "800" }}>{money(r.price)}</Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                {r.barcode || "No barcode"} {selected[r.id] ? "· selected" : ""}
              </Text>
              {!r.barcode ? (
                <Btn
                  label={busy === r.id ? "…" : "Generate barcode"}
                  tone="ghost"
                  onPress={() => void gen(r.id)}
                  busy={busy === r.id}
                />
              ) : (
                <Btn
                  label={selected[r.id] ? "Unselect" : "Select for print"}
                  tone="ghost"
                  onPress={() => setSelected((s) => ({ ...s, [r.id]: !s[r.id] }))}
                />
              )}
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
