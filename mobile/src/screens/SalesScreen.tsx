import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import type { Sale } from "../types";
import { Btn, Card, Field, Msg, Row, Screen } from "../ui";
import { useTheme } from "../theme";

type ReceiptPayload = {
  bill_no?: string;
  shop_name?: string | null;
  shop_phone?: string | null;
  shop_address?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  total?: string;
  subtotal?: string;
  discount?: string;
  points_discount?: string;
  points_redeemed?: number;
  points_earned?: number;
  points_balance?: number;
  loyalty?: {
    points_redeemed?: number;
    points_earned?: number;
    points_balance?: number;
    points_discount?: string;
  } | null;
  items?: { qty?: string; unit_price?: string; product_name?: string }[];
  payments?: { method?: string; amount?: string }[];
};

export function SalesScreen() {
  const { user } = useAuth();
  const { bn } = useI18n();
  const { colors: c } = useTheme();
  const [sales, setSales] = useState<Sale[]>([]);
  const [billNo, setBillNo] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setSales(await api.sales(40));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function lookup() {
    setBusy(true);
    setError("");
    setReceipt(null);
    try {
      const sale = await api.saleByBill(billNo.trim());
      setSelected(sale);
      try {
        const data = await api.reprintReceipt(sale.bill_no);
        setReceipt((data.payload || {}) as ReceiptPayload);
      } catch {
        /* optional */
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Not found");
    } finally {
      setBusy(false);
    }
  }

  async function reprint() {
    if (!selected) return;
    setBusy(true);
    try {
      const data = await api.reprintReceipt(selected.bill_no);
      setReceipt((data.payload || {}) as ReceiptPayload);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Receipt failed");
    } finally {
      setBusy(false);
    }
  }

  const customerName = selected?.customer_name || receipt?.customer_name;
  const customerPhone = selected?.customer_phone || receipt?.customer_phone;
  const customerEmail = selected?.customer_email || receipt?.customer_email;
  const pointsBalance =
    selected?.loyalty?.points_balance ?? receipt?.loyalty?.points_balance ?? receipt?.points_balance;
  const pointsEarned =
    selected?.loyalty?.points_earned ?? receipt?.loyalty?.points_earned ?? receipt?.points_earned;
  const pointsRedeemed =
    selected?.loyalty?.points_redeemed ??
    selected?.points_redeemed ??
    receipt?.loyalty?.points_redeemed ??
    receipt?.points_redeemed;

  return (
    <Screen
      title={bn ? "সেল / বিল" : "Sales"}
      subtitle={bn ? "সাম্প্রতিক বিল ও রসিদ" : "Recent bills and reprint"}
    >
      <Msg text={error} />
      <Row>
        <Field
          style={{ flex: 1 }}
          placeholder={bn ? "বিল নং" : "Bill no"}
          value={billNo}
          onChangeText={setBillNo}
          autoCapitalize="characters"
        />
        <Btn label={bn ? "খুঁজুন" : "Find"} onPress={() => void lookup()} busy={busy} />
      </Row>
      {selected ? (
        <Card>
          <Text style={{ fontWeight: "700", color: c.ink, fontSize: 16 }}>
            {receipt?.shop_name || user?.shop?.name || "Dokan"}
          </Text>
          {(receipt?.shop_address || user?.shop?.address) ? (
            <Text style={{ color: c.muted, fontSize: 11 }}>
              {receipt?.shop_address || user?.shop?.address}
            </Text>
          ) : null}
          {(receipt?.shop_phone || user?.shop?.phone) ? (
            <Text style={{ color: c.muted, fontSize: 11 }}>
              {receipt?.shop_phone || user?.shop?.phone}
            </Text>
          ) : null}

          <Text style={{ fontWeight: "700", color: c.ink, marginTop: 10 }}>{selected.bill_no}</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {selected.created_at?.slice(0, 16) || "—"}
          </Text>
          <Text style={{ color: c.ink, fontWeight: "700", fontSize: 22, marginTop: 4 }}>
            {money(selected.total)}
          </Text>

          {customerName || customerPhone ? (
            <View
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: c.border,
              }}
            >
              <Text style={{ color: c.muted, fontSize: 11, fontWeight: "700" }}>
                {bn ? "কাস্টমার" : "Customer"}
              </Text>
              {customerName ? (
                <Text style={{ color: c.ink, fontWeight: "600" }}>{customerName}</Text>
              ) : null}
              {customerPhone ? <Text style={{ color: c.muted, fontSize: 12 }}>{customerPhone}</Text> : null}
              {customerEmail ? <Text style={{ color: c.muted, fontSize: 12 }}>{customerEmail}</Text> : null}
            </View>
          ) : null}

          {(pointsBalance != null || pointsEarned || pointsRedeemed) ? (
            <View style={{ marginTop: 8 }}>
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {bn ? "পয়েন্ট" : "Points"}
                {pointsBalance != null ? ` · ${bn ? "ব্যালেন্স" : "balance"} ${pointsBalance}` : ""}
                {pointsEarned ? ` · +${pointsEarned}` : ""}
                {pointsRedeemed ? ` · −${pointsRedeemed}` : ""}
              </Text>
            </View>
          ) : null}

          {selected.items?.length ? (
            <View style={{ marginTop: 10, gap: 4 }}>
              {selected.items.map((it) => (
                <Text key={it.id} style={{ color: c.muted, fontSize: 12 }}>
                  {it.qty} × {money(it.unit_price)}
                </Text>
              ))}
            </View>
          ) : null}

          <Btn
            label={bn ? "রসিদ কপি" : "Reprint receipt"}
            onPress={() => void reprint()}
            busy={busy}
          />
          <Btn
            label={bn ? "WhatsApp ইনভয়েস" : "WhatsApp invoice"}
            tone="ghost"
            onPress={() =>
              void api
                .notifySale(selected.bill_no, { channels: ["whatsapp"] })
                .then(() => setError(""))
                .catch((e) => setError(e instanceof ApiError ? e.message : "Notify failed"))
            }
            busy={busy}
          />
        </Card>
      ) : null}
      {sales.map((s) => (
        <Card key={s.id}>
          <Text style={{ fontWeight: "600", color: c.ink }}>{s.bill_no}</Text>
          {s.customer_name ? (
            <Text style={{ color: c.muted, fontSize: 12 }}>{s.customer_name}</Text>
          ) : null}
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {money(s.total)} · {s.created_at?.slice(0, 16) || "—"}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
