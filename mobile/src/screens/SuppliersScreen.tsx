import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Supplier } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function SuppliersScreen() {
  const [items, setItems] = useState<Supplier[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payAmt, setPayAmt] = useState("500");
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await api.suppliers());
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
    setBusy(true);
    setMsg("");
    try {
      await api.createSupplier({ name: name.trim(), phone: phone.trim() || null });
      setName("");
      setPhone("");
      setMsg("Supplier added");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!selected) return;
    setBusy(true);
    try {
      await api.paySupplier(selected.id, {
        amount: payAmt,
        method: "cash",
        txn_id: `SP-${Date.now()}`,
      });
      setMsg("Payment saved");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Pay failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Suppliers" subtitle="Add and pay">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="Name" value={name} onChangeText={setName} />
      <Field placeholder="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Btn label="Add supplier" onPress={() => void create()} busy={busy} />
      {selected ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink }}>Pay {selected.name}</Text>
          <Field value={payAmt} onChangeText={setPayAmt} keyboardType="decimal-pad" />
          <Btn label="Pay" onPress={() => void pay()} busy={busy} />
        </Card>
      ) : null}
      {items.map((s) => (
        <Card key={s.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{s.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {s.phone || "—"} · bal {money(s.balance)}
          </Text>
          <Btn label="Select to pay" tone="ghost" onPress={() => setSelected(s)} />
        </Card>
      ))}
    </Screen>
  );
}
