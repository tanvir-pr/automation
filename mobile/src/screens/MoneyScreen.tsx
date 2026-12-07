import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { MoneyAccount, MoneyLedgerEntry } from "../types";
import { Btn, Card, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

const KINDS = ["cash", "bkash", "nagad", "bank"] as const;

function label(k: string) {
  if (k === "cash") return "ক্যাশ";
  if (k === "bkash") return "bKash";
  if (k === "nagad") return "নগদ";
  if (k === "bank") return "ব্যাংক";
  return k;
}

export function MoneyScreen() {
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [total, setTotal] = useState("0");
  const [ledger, setLedger] = useState<MoneyLedgerEntry[]>([]);
  const [fromKind, setFromKind] = useState<string>("cash");
  const [toKind, setToKind] = useState<string>("bkash");
  const [amount, setAmount] = useState("500");
  const [note, setNote] = useState("");
  const [adjustKind, setAdjustKind] = useState("cash");
  const [adjustBal, setAdjustBal] = useState("0");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);
  const [adjustBusy, setAdjustBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const snap = await api.moneyAccounts();
      setAccounts(snap.accounts);
      setTotal(snap.total);
      setLedger(await api.moneyLedger(undefined, 40));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function transfer() {
    setTransferBusy(true);
    setError("");
    setMsg("");
    try {
      const snap = await api.moneyTransfer({
        from_kind: fromKind,
        to_kind: toKind,
        amount,
        note: note.trim() || null,
      });
      setAccounts(snap.accounts);
      setTotal(snap.total);
      setLedger(await api.moneyLedger(undefined, 40));
      setMsg("ট্রান্সফার হয়েছে");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Transfer failed");
    } finally {
      setTransferBusy(false);
    }
  }

  async function adjust() {
    setAdjustBusy(true);
    setError("");
    setMsg("");
    try {
      const snap = await api.moneyAdjust({
        kind: adjustKind,
        balance: adjustBal,
        note: "Opening / adjust",
      });
      setAccounts(snap.accounts);
      setTotal(snap.total);
      setLedger(await api.moneyLedger(undefined, 40));
      setMsg("ব্যালেন্স সেট");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Adjust failed");
    } finally {
      setAdjustBusy(false);
    }
  }

  function KindChips({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) {
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        {KINDS.map((k) => (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: value === k ? colors.accent : colors.border,
              backgroundColor: value === k ? colors.accent : colors.panel,
            }}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 12,
                color: value === k ? "#fff" : colors.ink,
              }}
            >
              {label(k)}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <Screen title="টাকার হিসাব" subtitle="ক্যাশ · bKash · নগদ · ব্যাংক">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {accounts.map((a) => (
          <Card key={a.id} style={{ minWidth: "46%", flexGrow: 1 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: colors.muted }}>
              {label(a.kind)}
            </Text>
            <Text style={{ fontSize: 20, fontWeight: "800", color: colors.ink, marginTop: 4 }}>
              {money(a.balance)}
            </Text>
          </Card>
        ))}
        <Card style={{ minWidth: "46%", flexGrow: 1, backgroundColor: colors.canvas }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.muted }}>মোট</Text>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.accent, marginTop: 4 }}>
            {money(total)}
          </Text>
        </Card>
      </View>

      <Card>
        <Text style={{ fontWeight: "800", color: colors.ink, marginBottom: 8 }}>ট্রান্সফার</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>থেকে</Text>
        <KindChips value={fromKind} onChange={setFromKind} />
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>যেখানে</Text>
        <KindChips value={toKind} onChange={setToKind} />
        <Field
          placeholder="পরিমাণ"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />
        <Field placeholder="নোট (ঐচ্ছিক)" value={note} onChangeText={setNote} />
        <Btn label="ট্রান্সফার" onPress={() => void transfer()} busy={transferBusy} />
      </Card>

      <Card>
        <Text style={{ fontWeight: "800", color: colors.ink, marginBottom: 4 }}>
          ওপেনিং ব্যালেন্স সেট
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
          কাগজের ডে-বুক থেকে আজকের শুরুর টাকা বসান
        </Text>
        <KindChips value={adjustKind} onChange={setAdjustKind} />
        <Field
          placeholder="0"
          value={adjustBal}
          onChangeText={setAdjustBal}
          keyboardType="decimal-pad"
        />
        <Btn label="সেট করুন" tone="ghost" onPress={() => void adjust()} busy={adjustBusy} />
      </Card>

      <Card>
        <Text style={{ fontWeight: "800", color: colors.ink, marginBottom: 8 }}>লেজার</Text>
        {ledger.slice(0, 25).map((e) => (
          <View
            key={e.id}
            style={{
              paddingVertical: 8,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <Row>
              <Text style={{ color: colors.ink, fontWeight: "600", flex: 1 }}>
                {label(e.account_kind || "")}
              </Text>
              <Text
                style={{
                  fontWeight: "800",
                  color: Number(e.delta) < 0 ? colors.danger : colors.accent,
                }}
              >
                {money(e.delta)}
              </Text>
            </Row>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              {new Date(e.created_at).toLocaleString()} · bal {money(e.balance_after)}
              {e.note ? ` · ${e.note}` : ""}
            </Text>
          </View>
        ))}
        {!ledger.length ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            এখনো এন্ট্রি নেই — সেল বা ওপেনিং সেট করুন
          </Text>
        ) : null}
      </Card>
    </Screen>
  );
}
