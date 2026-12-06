"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, api, money } from "@/lib/api";
import type { BusinessType, Invoice, PlatformShop, ShopFeatures } from "@/lib/types";
import { BUSINESS_TYPE_LIST, getShopProfile } from "@/lib/shopProfiles";
import { Alert, PageHeader } from "@/components/ui";

const FEATURE_LABELS: { key: keyof ShopFeatures; label: string }[] = [
  { key: "pos", label: "POS" },
  { key: "ai_chat", label: "AI chat" },
  { key: "rag", label: "RAG" },
  { key: "sms", label: "SMS" },
  { key: "mobile", label: "Mobile API" },
  { key: "storefront", label: "Storefront" },
];

export default function PlatformShopsPage() {
  const [shops, setShops] = useState<PlatformShop[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<PlatformShop | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [extendDays, setExtendDays] = useState(30);
  const [nextType, setNextType] = useState<BusinessType | "">("");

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
    setNextType((shop.business_type as BusinessType) || "");
    setMsg("");
    try {
      setInvoices(await api.platformShopInvoices(shop.id));
    } catch {
      setInvoices([]);
    }
  }

  async function setBusinessType(shopId: string) {
    if (!nextType) return;
    setBusy(true);
    setError("");
    try {
      const row = await api.platformSetBusinessType(shopId, nextType);
      setMsg(`${row.name} category → ${getShopProfile(row.business_type).en}`);
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Category update failed");
    } finally {
      setBusy(false);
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

  async function extendAccess(shopId: string) {
    setBusy(true);
    setError("");
    try {
      const row = await api.platformExtendAccess(shopId, extendDays);
      setMsg(
        `${row.name} access extended by ${extendDays}d → ${row.days_remaining ?? "∞"} days left`,
      );
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Extend failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleFeature(shopId: string, key: keyof ShopFeatures, value: boolean) {
    setBusy(true);
    setError("");
    try {
      const row = await api.platformSetFeatures(shopId, { [key]: value });
      setMsg(`${key} → ${value ? "on" : "off"}`);
      await load(q.trim() || undefined);
      setSelected(row);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Feature update failed");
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
      <PageHeader
        title="Shops"
        subtitle="Extend access days, toggle features, plans, suspend, invoices."
      />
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
                <th className="py-2 pr-2 font-medium">Category</th>
                <th className="py-2 pr-2 font-medium">Access</th>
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
                  <td className="py-2 pr-2 text-xs">
                    {getShopProfile(s.business_type).en}
                  </td>
                  <td className="py-2 pr-2">
                    {s.status}
                    {s.is_comped ? " · free" : ""}
                    <p className="text-xs text-[var(--muted)]">
                      {s.access_active === false
                        ? "expired"
                        : s.days_remaining != null
                          ? `${s.days_remaining}d left`
                          : "open"}
                    </p>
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
              <p className="text-sm">
                Category:{" "}
                <span className="font-medium">{getShopProfile(selected.business_type).en}</span>
              </p>
              <p className="text-sm">
                Access ends:{" "}
                {selected.access_ends_at
                  ? new Date(selected.access_ends_at).toLocaleString()
                  : "—"}{" "}
                ·{" "}
                {selected.days_remaining != null ? `${selected.days_remaining} days left` : "unlimited"}
              </p>

              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-[var(--muted)]">
                  Set category
                  <select
                    className="field mt-1 min-w-[10rem]"
                    value={nextType}
                    onChange={(e) => setNextType(e.target.value as BusinessType)}
                  >
                    {BUSINESS_TYPE_LIST.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.en}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || !nextType || nextType === selected.business_type}
                  onClick={() => void setBusinessType(selected.id)}
                >
                  Save category
                </button>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-[var(--muted)]">
                  Extend days
                  <input
                    className="field mt-1 w-24"
                    type="number"
                    min={1}
                    max={3650}
                    value={extendDays}
                    onChange={(e) => setExtendDays(Number(e.target.value) || 30)}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => void extendAccess(selected.id)}
                >
                  Extend access
                </button>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Features (toggle any)</p>
                <ul className="space-y-2 text-sm">
                  {FEATURE_LABELS.map(({ key, label }) => {
                    const configured = selected.features?.[key] ?? false;
                    const effective = selected.features_effective?.[key] ?? false;
                    return (
                      <li
                        key={key}
                        className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2"
                      >
                        <span>
                          {label}{" "}
                          <span className="text-xs text-[var(--muted)]">
                            ({effective ? "active now" : "inactive now"})
                          </span>
                        </span>
                        <button
                          type="button"
                          className={`btn btn-sm ${configured ? "btn-primary" : "btn-ghost"}`}
                          disabled={busy}
                          onClick={() => void toggleFeature(selected.id, key, !configured)}
                        >
                          {configured ? "On" : "Off"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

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
