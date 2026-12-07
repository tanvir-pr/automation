import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Coupon } from "../types";
import { Btn, Card, Chip, Field, Msg, Row, Screen } from "../ui";
import { colors } from "../theme";

export function CouponsScreen() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [code, setCode] = useState("");
  const [dtype, setDtype] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("10");
  const [minBill, setMinBill] = useState("0");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await api.coupons());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function create() {
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api.createCoupon({
        code: code.trim().toUpperCase(),
        discount_type: dtype,
        value,
        min_bill: minBill,
      });
      setCode("");
      setMsg("কুপন তৈরি হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(c: Coupon) {
    setBusy(true);
    try {
      await api.updateCoupon(c.id, { is_active: !c.is_active });
      setMsg(c.is_active ? "কুপন বন্ধ" : "কুপন চালু");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Coupons" subtitle="POS-এ কোড দিয়ে ছাড়">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field placeholder="EID10" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" />
      <Row>
        <Chip label="%" active={dtype === "percent"} onPress={() => setDtype("percent")} />
        <Chip label="Fixed ৳" active={dtype === "fixed"} onPress={() => setDtype("fixed")} />
      </Row>
      <Row>
        <Field style={{ flex: 1 }} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="Value" />
        <Field style={{ flex: 1 }} value={minBill} onChangeText={setMinBill} keyboardType="decimal-pad" placeholder="Min bill" />
      </Row>
      <Btn label="Add coupon" onPress={() => void create()} busy={busy} disabled={!code.trim()} />

      {items.length === 0 ? (
        <Card>
          <Text style={{ color: colors.muted }}>এখনো কুপন নেই</Text>
        </Card>
      ) : (
        items.map((c) => (
          <Card key={c.id}>
            <Text style={{ fontWeight: "800", color: colors.ink }}>{c.code}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {c.discount_type === "percent" ? `${c.value}%` : money(c.value)} off · min {money(c.min_bill)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Used {c.used_count}
              {c.usage_limit != null ? ` / ${c.usage_limit}` : ""}
              {c.is_active ? "" : " · off"}
            </Text>
            <Btn
              label={c.is_active ? "Disable" : "Enable"}
              tone="ghost"
              onPress={() => void toggle(c)}
              busy={busy}
            />
          </Card>
        ))
      )}
    </Screen>
  );
}
