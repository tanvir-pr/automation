"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api, money } from "@/lib/api";
import type { BillingOverview, Invoice, Plan } from "@/lib/types";
import { Alert, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default function BillingPage() {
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
      setError(e instanceof ApiError ? e.message : "Failed to load billing");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function generate() {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const inv = await api.generateInvoice();
      setMsg(`Invoice ${inv.billing_month} created — ${money(inv.total_bdt)}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Generate failed");
    } finally {
      setBusy(false);
    }
  }

  async function pay(invoiceId: string) {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const checkout = await api.billingCheckout(invoiceId);
      if (checkout.checkout_url.startsWith("http")) {
        window.location.href = checkout.checkout_url;
        return;
      }
      // Local sandbox confirm when SSLCommerz credentials are missing
      const paid = await api.billingSandboxConfirm(checkout.payment_order_id);
      setMsg(`Paid ${money(paid.total_bdt)} (${checkout.message})`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  async function selectPlan(code: string) {
    setBusy(true);
    setError("");
    try {
      const o = await api.changePlan(code);
      setOverview(o);
      setMsg(`Plan switched to ${code}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Plan change failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing"
        subtitle="This month’s usage (SMS / AI) + month-end invoice. Pay after the cycle ends."
        actions={
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void generate()}>
            Generate this month’s bill
          </button>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      {overview ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Shop status" value={overview.status} hint={overview.is_comped ? "Comped / free" : undefined} />
            <StatCard label="Plan" value={overview.plan?.name || "—"} hint={overview.billing_month} />
            <StatCard label="Est. usage" value={money(overview.estimated_usage_bdt)} />
            <StatCard label="Est. total due" value={money(overview.estimated_total_bdt)} hint="Base + overage" />
          </div>

          <section className="panel overflow-x-auto p-4">
            <h2 className="text-sm font-semibold">Usage this month ({overview.billing_month})</h2>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="text-[var(--muted)]">
                  <th className="py-2 pr-3 font-medium">Kind</th>
                  <th className="py-2 pr-3 font-medium">Used</th>
                  <th className="py-2 pr-3 font-medium">Included</th>
                  <th className="py-2 pr-3 font-medium">Billable</th>
                  <th className="py-2 font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {overview.usage.map((u) => (
                  <tr key={u.kind} className="border-t border-[var(--border)]">
                    <td className="py-2 pr-3 uppercase">{u.kind}</td>
                    <td className="py-2 pr-3">{u.quantity}</td>
                    <td className="py-2 pr-3">{u.included}</td>
                    <td className="py-2 pr-3">{u.billable_quantity}</td>
                    <td className="py-2">{money(u.billable_amount_bdt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-[var(--muted)]">
              Base plan fee: {money(overview.estimated_base_bdt)}. Overage is billed at month end.
            </p>
          </section>

          <section className="panel p-4">
            <h2 className="text-sm font-semibold">Plans</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {plans.map((p) => (
                <article key={p.id} className="rounded border border-[var(--border)] p-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{p.description}</p>
                  <p className="mt-2 text-lg font-semibold">{money(p.monthly_fee_bdt)}/mo</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    SMS incl. {p.sms_included} · AI incl. {p.llm_requests_included}
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost mt-3 w-full"
                    disabled={busy || overview.plan?.code === p.code}
                    onClick={() => void selectPlan(p.code)}
                  >
                    {overview.plan?.code === p.code ? "Current" : "Select"}
                  </button>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : (
        <EmptyState title="Loading billing…" />
      )}

      <section className="panel overflow-x-auto p-4">
        <h2 className="text-sm font-semibold">Invoices</h2>
        {invoices.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">No invoices yet. Generate at month end.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Month</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Total</th>
                <th className="py-2 pr-3 font-medium">Due</th>
                <th className="py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-[var(--border)]">
                  <td className="py-2 pr-3">{inv.billing_month}</td>
                  <td className="py-2 pr-3">{inv.status}</td>
                  <td className="py-2 pr-3">{money(inv.total_bdt)}</td>
                  <td className="py-2 pr-3">{inv.due_date || "—"}</td>
                  <td className="py-2">
                    {inv.status === "open" || inv.status === "past_due" ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busy}
                        onClick={() => void pay(inv.id)}
                      >
                        Pay (sandbox)
                      </button>
                    ) : (
                      <span className="text-[var(--muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
