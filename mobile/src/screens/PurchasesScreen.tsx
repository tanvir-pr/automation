import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Purchase, Supplier } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function PurchasesScreen() {
  const [items, setItems] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [total, setTotal] = useState("0");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api.purchases(), api.suppliers()]);
      setItems(p);
      setSuppliers(s);
      setSupplierId((prev) => prev || s[0]?.id || "");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function create() {
    if (!supplierId) {
      setError("Pick a supplier first (Suppliers screen)");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await api.createPurchase({
        supplier_id: supplierId,
        items: [],
        total,
        note: "Mobile purchase",
      });
      setMsg("Purchase created");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Purchases" subtitle="Supplier buys">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Text style={{ color: colors.muted, marginBottom: 6 }}>
        Supplier: {suppliers.find((s) => s.id === supplierId)?.name || "—"}
      </Text>
      {suppliers.map((s) => (
        <Btn
          key={s.id}
          label={s.name}
          tone={s.id === supplierId ? "primary" : "ghost"}
          onPress={() => setSupplierId(s.id)}
        />
      ))}
      <Field value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="Total" />
      <Btn label="Create purchase" onPress={() => void create()} busy={busy} />
      {items.map((p) => (
        <Card key={p.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {p.supplier_name || "Purchase"} · {money(p.total)}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {p.status} · {p.created_at?.slice(0, 10)}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
