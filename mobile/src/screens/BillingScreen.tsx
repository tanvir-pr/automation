import { useCallback, useState } from "react";
import { Linking, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { BillingOverview, Invoice, Plan } from "../types";
import { Btn, Card, Msg, Screen, Stat } from "../ui";
import { colors } from "../theme";

export function BillingScreen() {
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [o, inv, p] = await Promise.all([
        api.billingOverview(),
        api.billingInvoices(),
        api.billingPlans(),
      ]);
      setOverview(o);
      setInvoices(inv);
      setPlans(p);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function generate() {
    setBusy(true);
    setMsg("");
    try {
      const inv = await api.generateInvoice();
      setMsg(`Invoice ${inv.billing_month} · ${money(inv.total_bdt)}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Generate failed");
    } finally {
      setBusy(false);
    }
  }

  async function pay(id: string) {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const checkout = await api.billingCheckout(id);
      if (checkout.checkout_url?.startsWith("http")) {
        await Linking.openURL(checkout.checkout_url);
        setMsg("Opened payment page");
        return;
      }
      const paid = await api.billingSandboxConfirm(checkout.payment_order_id);
      setMsg(`Paid ${money(paid.total_bdt)}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Pay failed");
    } finally {
      setBusy(false);
    }
  }

  async function selectPlan(code: string) {
    setBusy(true);
    try {
      setOverview(await api.changePlan(code));
      setMsg(`Plan → ${code}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Plan failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Billing" subtitle="Plan, invoices, SSLCommerz pay">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      {overview ? (
        <>
          <Stat label="Shop" value={overview.shop_name} />
          <Stat label="Plan" value={overview.plan_code || "—"} />
          <Stat
            label="Access days left"
            value={overview.days_remaining != null ? String(overview.days_remaining) : "—"}
          />
        </>
      ) : null}
      <Btn label="Generate invoice" onPress={() => void generate()} busy={busy} />
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Plans</Text>
      {plans.map((p) => (
        <Card key={p.code}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {p.name} · {money(p.price_bdt)}
          </Text>
          <Btn label="Select" tone="ghost" onPress={() => void selectPlan(p.code)} busy={busy} />
        </Card>
      ))}
      <Text style={{ fontWeight: "700", marginVertical: 8, color: colors.ink }}>Invoices</Text>
      {invoices.map((inv) => (
        <Card key={inv.id}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {inv.billing_month} · {money(inv.total_bdt)}
          </Text>
          <Text style={{ color: colors.muted }}>{inv.status}</Text>
          {inv.status !== "paid" ? (
            <Btn label="Pay" onPress={() => void pay(inv.id)} busy={busy} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
