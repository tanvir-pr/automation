import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Sale } from "../types";
import { Btn, Card, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

export function SalesScreen() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [billNo, setBillNo] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [receipt, setReceipt] = useState<string>("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setSales(await api.sales(40));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function lookup() {
    setBusy(true);
    setError("");
    setReceipt("");
    try {
      setSelected(await api.saleByBill(billNo.trim()));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Not found");
    } finally {
      setBusy(false);
    }
  }

  async function reprint() {
    if (!selected) return;
    setBusy(true);
    try {
      const data = await api.reprintReceipt(selected.bill_no);
      setReceipt(JSON.stringify(data.payload, null, 2));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Receipt failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Sales" subtitle="Recent bills and reprint">
      <Msg text={error} />
      <Row>
        <Field
          style={{ flex: 1 }}
          placeholder="Bill no"
          value={billNo}
          onChangeText={setBillNo}
          autoCapitalize="characters"
        />
        <Btn label="Find" onPress={() => void lookup()} busy={busy} />
      </Row>
      {selected ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{selected.bill_no}</Text>
          <Text style={{ color: colors.muted }}>{money(selected.total)}</Text>
          <Btn label="Reprint receipt" onPress={() => void reprint()} busy={busy} />
          <Btn
            label="WhatsApp invoice"
            tone="ghost"
            onPress={() =>
              void api
                .notifySale(selected.bill_no, { channels: ["whatsapp"] })
                .then(() => setError(""))
                .catch((e) => setError(e instanceof ApiError ? e.message : "Notify failed"))
            }
            busy={busy}
          />
          {receipt ? (
            <Text style={{ marginTop: 8, fontSize: 11, color: colors.ink }}>{receipt}</Text>
          ) : null}
        </Card>
      ) : null}
      {sales.map((s) => (
        <Card key={s.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{s.bill_no}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {money(s.total)} · {s.created_at?.slice(0, 16) || "—"}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
