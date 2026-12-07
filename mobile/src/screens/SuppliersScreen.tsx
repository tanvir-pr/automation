import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Supplier } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

type PayMethod = "cash" | "bkash" | "nagad" | "bank";

export function SuppliersScreen() {
  const [items, setItems] = useState<Supplier[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payAmt, setPayAmt] = useState("500");
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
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
        method: payMethod,
        txn_id: `SP-${payMethod.toUpperCase()}-${Date.now()}`,
      });
      setMsg(`Payment · ${payMethod}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Pay failed");
    } finally {
      setBusy(false);
    }
  }

  function dueOf(s: Supplier) {
    return s.current_due ?? s.balance ?? "0";
  }

  return (
    <Screen title="Suppliers" subtitle="Add and pay · cash / mobile / bank">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="Name" value={name} onChangeText={setName} />
      <Field placeholder="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Btn label="Add supplier" onPress={() => void create()} busy={busy} />
      {selected ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink }}>Pay {selected.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
            Due {money(dueOf(selected))}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            {(["cash", "bkash", "nagad", "bank"] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setPayMethod(m)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: payMethod === m ? colors.accent : colors.border,
                  backgroundColor: payMethod === m ? colors.accent : colors.panel,
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    fontSize: 12,
                    color: payMethod === m ? "#fff" : colors.ink,
                  }}
                >
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>
          <Field value={payAmt} onChangeText={setPayAmt} keyboardType="decimal-pad" />
          <Btn label="Pay" onPress={() => void pay()} busy={busy} />
        </Card>
      ) : null}
      {items.map((s) => (
        <Card key={s.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{s.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {s.phone || "—"} · due {money(dueOf(s))}
          </Text>
          <Btn label="Select to pay" tone="ghost" onPress={() => setSelected(s)} />
        </Card>
      ))}
    </Screen>
  );
}
