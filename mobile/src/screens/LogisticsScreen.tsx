import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import type { Delivery, Van } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

export function LogisticsScreen() {
  const [vans, setVans] = useState<Van[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [vanName, setVanName] = useState("");
  const [area, setArea] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [v, d] = await Promise.all([api.vans(), api.deliveries()]);
      setVans(v);
      setDeliveries(d);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function addVan() {
    setBusy(true);
    try {
      await api.createVan({ name: vanName.trim() });
      setVanName("");
      setMsg("Van added");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function addDelivery() {
    setBusy(true);
    try {
      await api.createDelivery({
        area: area.trim() || "General",
        van_id: vans[0]?.id,
        status: "pending",
      });
      setArea("");
      setMsg("Delivery created");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Vans / Logistics" subtitle="Vans and deliveries">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="New van name" value={vanName} onChangeText={setVanName} />
      <Btn label="Add van" onPress={() => void addVan()} busy={busy} />
      {vans.map((v) => (
        <Card key={v.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{v.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{v.plate || "—"}</Text>
        </Card>
      ))}
      <Field placeholder="Delivery area" value={area} onChangeText={setArea} />
      <Btn label="Create delivery" tone="ghost" onPress={() => void addDelivery()} busy={busy} />
      {deliveries.map((d) => (
        <Card key={d.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {d.area || "Delivery"} · {d.status}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{d.van_name || "—"}</Text>
        </Card>
      ))}
    </Screen>
  );
}
