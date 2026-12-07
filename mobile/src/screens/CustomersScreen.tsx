import { useCallback, useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Customer, CustomerHistoryItem, PartyLedgerEntry } from "../types";
import { Btn, Card, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

type PayMethod = "cash" | "bkash" | "nagad" | "bank";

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
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [history, setHistory] = useState<CustomerHistoryItem[]>([]);
  const [ledger, setLedger] = useState<PartyLedgerEntry[]>([]);
  const [collectAmt, setCollectAmt] = useState("500");
  const [collectMethod, setCollectMethod] = useState<PayMethod>("cash");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newOpeningDue, setNewOpeningDue] = useState("");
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

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.phone || "").includes(term) ||
        (c.area || "").toLowerCase().includes(term),
    );
  }, [items, q]);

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
        method: collectMethod,
        txn_id:
          collectMethod === "cash"
            ? undefined
            : `COL-${collectMethod.toUpperCase()}-${Date.now()}`,
      });
      setSelected(updated);
      setMsg(`কালেক্ট · ${collectMethod}`);
      setLedger(await api.customerLedger(updated.id));
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Collect failed");
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (!newName.trim() || !newPhone.trim()) {
      setError("নাম ও মোবাইল দিন");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.createCustomer({
        name: newName.trim(),
        phone: newPhone.trim(),
        email: `${newPhone.replace(/\D/g, "") || "customer"}@customer.local`,
        area: area.trim() || undefined,
        opening_due: newOpeningDue.trim() || 0,
      });
      setNewName("");
      setNewPhone("");
      setNewOpeningDue("");
      setMsg("কাস্টমার যোগ হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Create failed");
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

  async function notifySms() {
    if (!selected) return;
    setBusy(true);
    try {
      await api.notifyCustomer(selected.id, { channels: ["sms"], kind: "due" });
      setMsg("Due SMS পাঠানো হয়েছে");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "SMS failed");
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
      <Field placeholder="Search name / phone" value={q} onChangeText={setQ} />
      <Btn label="Run due SMS" tone="ghost" onPress={() => void reminders()} busy={busy} />
      <Card>
        <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 8 }}>Add customer</Text>
        <Field placeholder="Name" value={newName} onChangeText={setNewName} />
        <Field
          placeholder="01XXXXXXXXX"
          value={newPhone}
          onChangeText={setNewPhone}
          keyboardType="phone-pad"
        />
        <Field
          placeholder="Opening due (optional)"
          value={newOpeningDue}
          onChangeText={setNewOpeningDue}
          keyboardType="decimal-pad"
        />
        <Btn label="Save customer" onPress={() => void create()} busy={busy} />
      </Card>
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
          <Btn label="Due SMS" tone="ghost" onPress={() => void notifySms()} busy={busy} />
          <Btn
            label="Due share link"
            tone="ghost"
            onPress={() =>
              void api
                .ensureDueLink(selected.id)
                .then((r) =>
                  setMsg(
                    r.due_token
                      ? `Due link: https://dokan-auto.vercel.app/due/${r.due_token}`
                      : "Due link created",
                  ),
                )
                .catch((e) => setError(e instanceof ApiError ? e.message : "Link failed"))
            }
          />
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8, marginBottom: 4 }}>
            Collect method
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            {(["cash", "bkash", "nagad", "bank"] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setCollectMethod(m)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: collectMethod === m ? colors.accent : colors.border,
                  backgroundColor: collectMethod === m ? colors.accent : colors.panel,
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    fontSize: 12,
                    color: collectMethod === m ? "#fff" : colors.ink,
                  }}
                >
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>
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
            <Text
              key={"sale_id" in h ? (h as { sale_id: string }).sale_id : h.id}
              style={{ color: colors.muted, fontSize: 12 }}
            >
              {"bill_no" in h
                ? `${(h as { bill_no: string }).bill_no} · ${money((h as { total: string }).total)}`
                : `${h.kind} · ${money(h.amount || "0")}`}
            </Text>
          ))}
        </Card>
      ) : null}
      {filtered.map((c) => (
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
