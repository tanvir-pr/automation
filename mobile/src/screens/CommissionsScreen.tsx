import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import { Btn, Card, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function CommissionsScreen() {
  const [rules, setRules] = useState<unknown[]>([]);
  const [entries, setEntries] = useState<unknown[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [r, e] = await Promise.all([api.commissionRules(), api.commissionEntries()]);
      setRules(Array.isArray(r) ? r : []);
      setEntries(Array.isArray(e) ? e : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen title="Commission" subtitle="Rules and entries">
      <Msg text={error} />
      <Btn label="Refresh" onPress={() => void load()} busy={busy} />
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Rules</Text>
      {rules.length === 0 ? (
        <Text style={{ color: colors.muted }}>No rules</Text>
      ) : (
        rules.slice(0, 20).map((r, i) => (
          <Card key={i}>
            <Text style={{ color: colors.ink, fontSize: 12 }}>{JSON.stringify(r)}</Text>
          </Card>
        ))
      )}
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Entries</Text>
      {entries.slice(0, 20).map((e, i) => (
        <Card key={`e-${i}`}>
          <Text style={{ color: colors.ink, fontSize: 12 }}>{JSON.stringify(e)}</Text>
        </Card>
      ))}
    </Screen>
  );
}
