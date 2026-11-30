"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, api, money } from "@/lib/api";
import type { Invoice, PlatformShop } from "@/lib/types";
import { Alert, PageHeader } from "@/components/ui";

export default function PlatformShopsPage() {
  const [shops, setShops] = useState<PlatformShop[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<PlatformShop | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const load = useCallback(async (query?: string) => {
    setError("");
    try {
      setShops(await api.platformShops(query));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load shops");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    await load(q.trim() || undefined);
  }

  async function openShop(shop: PlatformShop) {
    setSelected(shop);
    setMsg("");
    try {
      setInvoices(await api.platformShopInvoices(shop.id));
    } catch {
      setInvoices([]);
    }
  }

  async function grantForever(shopId: string) {
    setBusy(true);
    setError("");
    try {
      const row = await api.platformGrantFree(shopId, { free_forever: true, is_comped: true });
      setMsg(`${row.name} granted free forever`);
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Grant failed");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(shopId: string, status: string) {
    setBusy(true);
    setError("");
    try {
      const row = await api.platformSetStatus(shopId, status);
      setMsg(`${row.name} → ${status}`);
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Status update failed");
    } finally {
      setBusy(false);
    }
  }

  async function setPlan(shopId: string, plan_code: string) {
    setBusy(true);
    setError("");
    try {
      const row = await api.platformSetPlan(shopId, plan_code);
      setMsg(`${row.name} plan → ${plan_code}`);
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Plan update failed");
    } finally {
      setBusy(false);
    }
  }

  async function genInvoice(shopId: string) {
    setBusy(true);
    setError("");
    try {
      const inv = await api.platformGenerateInvoice(shopId);
      setMsg(`Invoice ${inv.billing_month} = ${money(inv.total_bdt)}`);
      setInvoices(await api.platformShopInvoices(shopId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Invoice failed");
    } finally {
      setBusy(false);
    }
  }

  async function markPaid(shopId: string, invoiceId: string) {
    setBusy(true);
    setError("");
    try {
      await api.platformMarkPaid(shopId, invoiceId);
      setMsg("Invoice marked paid");
      setInvoices(await api.platformShopInvoices(shopId));
      await load(q.trim() || undefined);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Mark paid failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Shops" subtitle="Search, grant free, change plan, suspend, invoices." />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <form onSubmit={onSearch} className="flex flex-wrap gap-2">
        <input
          className="field max-w-sm flex-1"
          placeholder="Search name, slug, email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="panel overflow-x-auto p-3">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[var(--muted)]">
                <th className="py-2 pr-2 font-medium">Shop</th>
                <th className="py-2 pr-2 font-medium">Status</th>
                <th className="py-2 pr-2 font-medium">Plan</th>
                <th className="py-2 font-medium">Due</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr
                  key={s.id}
                  className="cursor-pointer border-t border-[var(--border)] hover:bg-[var(--panel)]"
                  onClick={() => void openShop(s)}
                >
                  <td className="py-2 pr-2">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-[var(--muted)]">{s.slug}</p>
                  </td>
                  <td className="py-2 pr-2">
                    {s.status}
                    {s.is_comped ? " · free" : ""}
                  </td>
                  <td className="py-2 pr-2">{s.plan_code || "—"}</td>
                  <td className="py-2">
                    {s.open_invoice_total_bdt ? money(s.open_invoice_total_bdt) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel space-y-3 p-4">
          {selected ? (
            <>
              <h2 className="font-semibold">{selected.name}</h2>
              <p className="text-xs text-[var(--muted)]">
                {selected.billing_email || "no email"} · {selected.slug}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => void grantForever(selected.id)}
                >
                  Free forever
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy}
                  onClick={() => void setStatus(selected.id, "suspended")}
                >
                  Suspend
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy}
                  onClick={() => void setStatus(selected.id, "active")}
                >
                  Activate
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["basic", "pro", "business"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy}
                    onClick={() => void setPlan(selected.id, code)}
                  >
                    Plan: {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={busy}
                onClick={() => void genInvoice(selected.id)}
              >
                Generate month invoice
              </button>

              <div className="pt-2">
                <p className="text-sm font-medium">Invoices</p>
                {invoices.length === 0 ? (
                  <p className="mt-1 text-xs text-[var(--muted)]">None</p>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {invoices.map((inv) => (
                      <li
                        key={inv.id}
                        className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2"
                      >
                        <span>
                          {inv.billing_month} · {inv.status} · {money(inv.total_bdt)}
                        </span>
                        {(inv.status === "open" || inv.status === "past_due") && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => void markPaid(selected.id, inv.id)}
                          >
                            Mark paid
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">Select a shop</p>
          )}
        </section>
      </div>
    </div>
  );
}
