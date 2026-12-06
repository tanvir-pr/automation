import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import type { AgentAction, AutomationSettings } from "../types";
import { Btn, Card, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

export function AutomationScreen() {
  const [settings, setSettings] = useState<AutomationSettings | null>(null);
  const [actions, setActions] = useState<AgentAction[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([
        api.automationSettings(),
        api.automationActions("pending"),
      ]);
      setSettings(s);
      setActions(a);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function scan() {
    setBusy(true);
    setMsg("");
    try {
      const res = await api.automationScan();
      setMsg(`Scan done · created ${res.created ?? 0}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    setBusy(true);
    try {
      setSettings(
        await api.updateAutomationSettings({ enabled: !(settings?.enabled ?? false) }),
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, ok: boolean) {
    setBusy(true);
    try {
      if (ok) await api.approveAction(id);
      else await api.rejectAction(id);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Shop alerts" subtitle="Automation scan & approvals">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Card>
        <Text style={{ color: colors.ink }}>
          Enabled: {settings?.enabled ? "Yes" : "No"}
        </Text>
        <Btn
          label={settings?.enabled ? "Disable" : "Enable"}
          tone="ghost"
          onPress={() => void toggle()}
          busy={busy}
        />
      </Card>
      <Btn label="Run scan" onPress={() => void scan()} busy={busy} />
      {actions.map((a) => (
        <Card key={a.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {a.title || a.kind || "Action"}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{a.summary || a.status}</Text>
          <Row>
            <Btn label="Approve" onPress={() => void decide(a.id, true)} busy={busy} />
            <Btn label="Reject" tone="danger" onPress={() => void decide(a.id, false)} busy={busy} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
