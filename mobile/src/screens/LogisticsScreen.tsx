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
  const [destination, setDestination] = useState("");
  const [billNo, setBillNo] = useState("");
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
    if (!vans[0]?.id) {
      setError("আগে একটি ভ্যান যোগ করুন");
      return;
    }
    if (!destination.trim()) {
      setError("গন্তব্য দিন");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let sale_id: string | null = null;
      const bill = billNo.trim();
      if (bill) {
        const sale = await api.saleByBill(bill);
        sale_id = sale.id;
      }
      await api.createDelivery({
        van_id: vans[0].id,
        destination: destination.trim(),
        sale_id,
      });
      setDestination("");
      setBillNo("");
      setMsg(sale_id ? "Delivery + bill linked" : "Delivery created");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Vans / Logistics" subtitle="Destination + optional bill">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="New van name" value={vanName} onChangeText={setVanName} />
      <Btn label="Add van" onPress={() => void addVan()} busy={busy} />
      {vans.map((v) => (
        <Card key={v.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{v.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {v.plate_no || v.plate || "—"}
          </Text>
        </Card>
      ))}
      <Field
        placeholder="Destination / area"
        value={destination}
        onChangeText={setDestination}
      />
      <Field
        placeholder="Bill no (optional)"
        value={billNo}
        onChangeText={setBillNo}
        autoCapitalize="characters"
      />
      <Btn label="Create delivery" tone="ghost" onPress={() => void addDelivery()} busy={busy} />
      {deliveries.map((d) => (
        <Card key={d.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {d.destination || d.area || "Delivery"} · {d.status}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {d.van_name || "—"}
            {d.sale_id ? " · bill linked" : ""}
          </Text>
          <Btn
            label={d.status === "delivered" ? "Delivered" : "Mark delivered"}
            tone={d.status === "delivered" ? "soft" : "ghost"}
            compact
            onPress={() =>
              void api
                .updateDelivery(d.id, { status: "delivered" })
                .then(() => load())
                .catch((e) => setError(e instanceof ApiError ? e.message : "Update failed"))
            }
          />
        </Card>
      ))}
    </Screen>
  );
}
