import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import { useAuth } from "../auth";
import type { User } from "../types";
import { Btn, Card, Chip, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

type Rule = { id: string; user_id: string; name: string; basis: string; rate: string; is_active: boolean };
type Entry = { id: string; user_id: string; sale_id: string; amount: string; created_at: string };

export function CommissionsScreen() {
  const { user } = useAuth();
  const [rules, setRules] = useState<Rule[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [staff, setStaff] = useState<User[]>([]);
  const [staffId, setStaffId] = useState("");
  const [rate, setRate] = useState("2");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [r, e, team] = await Promise.all([
        api.commissionRules() as Promise<Rule[]>,
        api.commissionEntries() as Promise<Entry[]>,
        api.shopStaff().catch(() => [] as User[]),
      ]);
      setRules(Array.isArray(r) ? r : []);
      setEntries(Array.isArray(e) ? e : []);
      setStaff(team);
      setStaffId((prev) => prev || team[0]?.id || user?.id || "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen title="Commission" subtitle="Staff rule → auto on sales">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      {staff.map((s) => (
        <Chip key={s.id} label={s.name} active={staffId === s.id} onPress={() => setStaffId(s.id)} />
      ))}
      <Field value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="Rate %" />
      <Btn
        label="Add % rule"
        busy={busy}
        onPress={() => {
          const uid = staffId || user?.id;
          if (!uid) return;
          void api
            .createCommissionRule({
              user_id: uid,
              name: "Sale percent",
              basis: "percent_of_sale",
              rate,
            })
            .then(() => {
              setMsg("Rule saved");
              return load();
            })
            .catch((e) => setError(e instanceof ApiError ? e.message : "Failed"));
        }}
      />
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Rules</Text>
      {rules.length === 0 ? (
        <Text style={{ color: colors.muted }}>No rules</Text>
      ) : (
        rules.map((r) => (
          <Card key={r.id}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>{r.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {r.basis} · {r.rate}% {r.is_active ? "" : "· off"}
            </Text>
          </Card>
        ))
      )}
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Entries</Text>
      {entries.slice(0, 20).map((e) => (
        <Card key={e.id}>
          <Text style={{ color: colors.ink }}>{money(e.amount)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{e.created_at?.slice(0, 16)}</Text>
        </Card>
      ))}
    </Screen>
  );
}
