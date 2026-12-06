import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import { Btn, Card, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function InsightsScreen() {
  const [reorder, setReorder] = useState<Record<string, unknown>[]>([]);
  const [seasonal, setSeasonal] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const [r, s] = await Promise.all([api.reorder(14), api.seasonal()]);
      setReorder(r.suggestions || []);
      setSeasonal(s.items || []);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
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
    <Screen title="Insights" subtitle="Reorder & seasonal tips">
      <Msg text={error} />
      <Btn label="Refresh" onPress={() => void load()} busy={busy} />
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Reorder</Text>
      {reorder.length === 0 ? (
        <Text style={{ color: colors.muted }}>No suggestions</Text>
      ) : (
        reorder.slice(0, 15).map((row, i) => (
          <Card key={i}>
            <Text style={{ color: colors.ink, fontSize: 12 }}>{JSON.stringify(row)}</Text>
          </Card>
        ))
      )}
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Seasonal</Text>
      {seasonal.slice(0, 15).map((row, i) => (
        <Card key={`s-${i}`}>
          <Text style={{ color: colors.ink, fontSize: 12 }}>{JSON.stringify(row)}</Text>
        </Card>
      ))}
    </Screen>
  );
}
