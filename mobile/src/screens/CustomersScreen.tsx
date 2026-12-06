import { useCallback, useState } from "react";
import { Linking, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Customer, CustomerHistoryItem, PartyLedgerEntry } from "../types";
import { Btn, Card, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

function dueOf(c: Customer) {
  return c.current_due ?? c.due_balance ?? "0";
}

function waDueLink(phone: string, name: string, due: string | number) {
  const digits = phone.replace(/\D/g, "");
  const withCountry = digits.startsWith("880")
    ? digits
    : digits.startsWith("0")
      ? `88${digits}`
      : digits.length === 11
        ? `88${digits}`
        : digits;
  const text = `প্রিয় ${name}, আপনার বাকি টাকা ৳${money(due)}। অনুগ্রহ করে পরিশোধ করুন। — Dokan`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function CustomersScreen() {
  const [area, setArea] = useState("");
  const [items, setItems] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [history, setHistory] = useState<CustomerHistoryItem[]>([]);
  const [ledger, setLedger] = useState<PartyLedgerEntry[]>([]);
  const [collectAmt, setCollectAmt] = useState("500");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await api.customers(area.trim() || undefined));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, [area]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function open(c: Customer) {
    setSelected(c);
    setError("");
    try {
      const [h, l] = await Promise.all([
        api.customerHistory(c.id),
        api.customerLedger(c.id),
      ]);
      setHistory(h);
      setLedger(l);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "History failed");
    }
  }

  async function collect() {
    if (!selected) return;
    setBusy(true);
    setMsg("");
    try {
      const updated = await api.collectDue(selected.id, {
        amount: collectAmt,
        method: "cash",
      });
      setSelected(updated);
      setMsg("Collection saved");
      setLedger(await api.customerLedger(updated.id));
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Collect failed");
    } finally {
      setBusy(false);
    }
  }

  async function reminders() {
    setBusy(true);
    try {
      await api.dueReminders();
      setMsg("Due reminders queued");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Customers" subtitle="Party ledger, due, WhatsApp">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Row>
        <Field
          style={{ flex: 1 }}
          placeholder="Filter area"
          value={area}
          onChangeText={setArea}
        />
        <Btn label="Load" onPress={() => void load()} />
      </Row>
      <Btn label="Run due SMS" tone="ghost" onPress={() => void reminders()} busy={busy} />
      {selected ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{selected.name}</Text>
          <Text style={{ color: colors.muted }}>
            Due {money(dueOf(selected))} · {selected.phone || "—"}
          </Text>
          {Number(dueOf(selected)) > 0 && selected.phone ? (
            <Btn
              label="WhatsApp due reminder"
              tone="ghost"
              onPress={() =>
                void Linking.openURL(
                  waDueLink(selected.phone!, selected.name, dueOf(selected)),
                )
              }
            />
          ) : null}
          <Row>
            <Field
              style={{ flex: 1 }}
              value={collectAmt}
              onChangeText={setCollectAmt}
              keyboardType="decimal-pad"
            />
            <Btn label="Collect" onPress={() => void collect()} busy={busy} />
          </Row>
          <Text style={{ fontWeight: "700", color: colors.ink, marginTop: 8 }}>Ledger</Text>
          {ledger.slice(0, 12).map((e) => (
            <Text key={e.id} style={{ color: colors.muted, fontSize: 12 }}>
              {e.label}
              {e.bill_no ? ` · ${e.bill_no}` : ""} · {money(e.amount)} · bal{" "}
              {money(e.balance_after)}
            </Text>
          ))}
          {!ledger.length ? (
            <Text style={{ color: colors.muted, fontSize: 12 }}>No credit/collections</Text>
          ) : null}
          <Text style={{ fontWeight: "700", color: colors.ink, marginTop: 8 }}>Bills</Text>
          {history.slice(0, 6).map((h) => (
            <Text key={"sale_id" in h ? (h as { sale_id: string }).sale_id : h.id} style={{ color: colors.muted, fontSize: 12 }}>
              {"bill_no" in h
                ? `${(h as { bill_no: string }).bill_no} · ${money((h as { total: string }).total)}`
                : `${h.kind} · ${money(h.amount || "0")}`}
            </Text>
          ))}
        </Card>
      ) : null}
      {items.map((c) => (
        <Card key={c.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }} onPress={() => void open(c)}>
            {c.name}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {c.area || "—"} · due {money(dueOf(c))}
          </Text>
          <Btn label="Open" tone="ghost" onPress={() => void open(c)} />
        </Card>
      ))}
    </Screen>
  );
}
