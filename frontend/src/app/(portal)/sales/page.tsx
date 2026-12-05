"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money, todayISO } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Sale } from "@/lib/types";

export default function SalesPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const [sales, setSales] = useState<Sale[]>([]);
  const [billNo, setBillNo] = useState("");
  const [selected, setSelected] = useState<Sale | null>(null);
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [notifying, setNotifying] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState(todayISO());
  const [method, setMethod] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 50;

  const loadSales = useCallback(async () => {
    setError("");
    try {
      const rows = await api.sales(limit, {
        offset,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        method: method || undefined,
        q: q.trim() || undefined,
      });
      setSales(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failed"));
    }
  }, [fromDate, toDate, method, q, offset, t]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  function exportCsv() {
    const rows = [
      ["bill_no", "total", "discount", "created_at", "payments", "items"],
      ...sales.map((s) => [
        s.bill_no,
        s.total,
        s.discount,
        s.created_at,
        s.payments.map((p) => `${p.method}:${p.amount}`).join("|"),
        s.items
          .map(
            (it) =>
              `${it.product_name || it.variant_id.slice(0, 8)} x${it.qty}@${it.unit_price}`,
          )
          .join("; "),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function lookup() {
    setError("");
    setReceipt(null);
    try {
      const sale = await api.saleByBill(billNo.trim());
      setSelected(sale);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("sales.notFound"));
    }
  }

  async function reprint() {
    if (!selected) return;
    try {
      const data = await api.reprintReceipt(selected.bill_no);
      setReceipt(data.payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("sales.receiptFailed"));
    }
  }

  async function notifyBill(channel: "sms" | "email" | "whatsapp") {
    if (!selected) return;
    setNotifying(true);
    setError("");
    setMsg("");
    try {
      const r = await api.notifySale(selected.bill_no, { channels: [channel] });
      if (channel === "whatsapp" && r.wa_url) {
        window.open(r.wa_url, "_blank", "noopener,noreferrer");
      }
      setMsg(r.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Notify failed");
    } finally {
      setNotifying(false);
    }
  }

  function printReceipt() {
    window.print();
  }

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          title={t("sales.title")}
          subtitle={t("sales.subtitle")}
          actions={
            <button className="btn btn-ghost" type="button" disabled={!sales.length} onClick={exportCsv}>
              {bn ? "CSV এক্সপোর্ট" : "Export CSV"}
            </button>
          }
        />

        <form
          className="panel toolbar p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void lookup();
          }}
        >
          <label className="field-label min-w-[220px] flex-1">
            Bill
            <input
              className="field mt-2"
              value={billNo}
              onChange={(e) => setBillNo(e.target.value)}
              placeholder={t("sales.billPlaceholder")}
            />
          </label>
          <button className="btn btn-primary" type="submit">
            {t("sales.lookup")}
          </button>
        </form>

        <div className="panel grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input className="field" type="date" value={fromDate} onChange={(e) => { setOffset(0); setFromDate(e.target.value); }} />
          <input className="field" type="date" value={toDate} onChange={(e) => { setOffset(0); setToDate(e.target.value); }} />
          <select className="field" value={method} onChange={(e) => { setOffset(0); setMethod(e.target.value); }}>
            <option value="">{bn ? "সব পেমেন্ট" : "All payments"}</option>
            <option value="cash">Cash</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="credit">{bn ? "বাকি" : "Credit"}</option>
          </select>
          <input
            className="field"
            value={q}
            onChange={(e) => { setOffset(0); setQ(e.target.value); }}
            placeholder={bn ? "বিল সার্চ" : "Search bill"}
          />
          <button className="btn btn-ghost" type="button" onClick={() => void loadSales()}>
            {bn ? "ফিল্টার" : "Filter"}
          </button>
        </div>

        {error ? <Alert>{error}</Alert> : null}
        {msg ? <Alert tone="ok">{msg}</Alert> : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-5 py-4">
              <h2 className="text-lg font-bold">{t("sales.recent")}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("sales.bill")}</th>
                    <th>{t("dash.total")}</th>
                    <th>{t("sales.when")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((s) => (
                    <tr
                      key={s.id}
                      className={`cursor-pointer ${selected?.id === s.id ? "bg-[var(--surface-2)]" : ""}`}
                      onClick={() => {
                        setSelected(s);
                        setBillNo(s.bill_no);
                        setReceipt(null);
                      }}
                    >
                      <td className="font-medium">{s.bill_no}</td>
                      <td className="tabular-nums font-semibold">{money(s.total)}</td>
                      <td className="text-[var(--muted)]">{new Date(s.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {!sales.length ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-sm text-[var(--muted)]">
                        {bn ? "এখনো বিক্রি নেই — POS থেকে শুরু করুন" : "No sales yet — start from POS"}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="flex gap-2 border-t border-[var(--line)] p-3">
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - limit))}
              >
                {bn ? "আগের" : "Prev"}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                disabled={sales.length < limit}
                onClick={() => setOffset((o) => o + limit)}
              >
                {bn ? "পরের" : "Next"}
              </button>
              <span className="self-center text-xs text-[var(--muted)]">
                {bn ? `অফসেট ${offset}` : `offset ${offset}`}
              </span>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="text-lg font-bold">{t("sales.receipt")}</h2>
            {!selected ? (
              <div className="mt-4">
                <EmptyState title={t("sales.selectBill")} />
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-sm">
                <div className="border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
                  <p className="font-medium">{selected.bill_no}</p>
                  <p className="stat-value mt-1 text-xl">{money(selected.total)}</p>
                  {selected.customer_name || selected.customer_phone ? (
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      {bn ? "কাস্টমার" : "Customer"}:{" "}
                      {[selected.customer_name, selected.customer_phone].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {selected.loyalty ? (
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {bn ? "পয়েন্ট" : "Points"}:{" "}
                      {bn ? "ব্যালেন্স" : "balance"} {selected.loyalty.points_balance}
                      {selected.loyalty.points_earned
                        ? ` · +${selected.loyalty.points_earned}`
                        : ""}
                      {selected.loyalty.points_redeemed
                        ? ` · −${selected.loyalty.points_redeemed}`
                        : ""}
                    </p>
                  ) : null}
                </div>
                <ul className="space-y-1">
                  {selected.items.map((item) => (
                    <li key={item.id} className="list-row py-2">
                      <span>
                        <span className="font-medium">
                          {item.product_name || item.variant_id.slice(0, 8)}
                          {item.variant_name && item.variant_name !== "Default"
                            ? ` · ${item.variant_name}`
                            : ""}
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--muted)]">
                          {item.qty} × {money(item.unit_price)}
                        </span>
                      </span>
                      <span className="tabular-nums font-semibold">
                        {money(Number(item.qty) * Number(item.unit_price) - Number(item.discount))}
                      </span>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-1 text-sm text-[var(--muted)]">
                  <li className="flex justify-between">
                    <span>{bn ? "সাবটোটাল" : "Subtotal"}</span>
                    <span className="tabular-nums">{money(selected.subtotal)}</span>
                  </li>
                  {Number(selected.discount) > 0 ? (
                    <li className="flex justify-between">
                      <span>{bn ? "বিল ডিসকাউন্ট" : "Bill discount"}</span>
                      <span className="tabular-nums">−{money(selected.discount)}</span>
                    </li>
                  ) : null}
                  {Number(selected.points_discount || 0) > 0 ? (
                    <li className="flex justify-between font-medium text-[var(--ink)]">
                      <span>
                        {bn ? "পয়েন্ট ছাড়" : "Points discount"}
                        {selected.points_redeemed
                          ? ` (${selected.points_redeemed} pts)`
                          : ""}
                      </span>
                      <span className="tabular-nums">−{money(selected.points_discount || "0")}</span>
                    </li>
                  ) : null}
                  <li className="flex justify-between font-semibold text-[var(--ink)]">
                    <span>{bn ? "পরিশোধযোগ্য" : "Payable"}</span>
                    <span className="tabular-nums">{money(selected.total)}</span>
                  </li>
                </ul>
                <ul className="space-y-1 text-[var(--muted)]">
                  {selected.payments.map((p) => (
                    <li key={p.id}>
                      {p.method}: {money(p.amount)} {p.txn_id ? `(${p.txn_id})` : ""}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-primary" type="button" onClick={() => void reprint()}>
                    {t("sales.logCopy")}
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={printReceipt}>
                    {t("sales.print")}
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={notifying}
                    onClick={() => void notifyBill("whatsapp")}
                  >
                    WhatsApp
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={notifying}
                    onClick={() => void notifyBill("sms")}
                  >
                    SMS
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={notifying}
                    onClick={() => void notifyBill("email")}
                  >
                    {bn ? "মেইল" : "Email"}
                  </button>
                </div>
                {msg ? <Alert tone="ok">{msg}</Alert> : null}
                <p className="text-xs text-[var(--muted)]">
                  {bn
                    ? "SMS/মেইল কাস্টমার ফোন·ইমেইল থেকে যায়। প্রিন্টার থাকলে প্রিন্ট ডায়ালগ খুলবে।"
                    : "SMS/email use the linked customer phone·email. Print opens the system dialog if a printer is available."}
                </p>
                {receipt ? (
                  <pre className="overflow-auto rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] p-3 text-xs">
                    {JSON.stringify(receipt, null, 2)}
                  </pre>
                ) : null}
              </div>
            )}
          </section>
        </div>
      </div>

      {selected ? (
        <section className="print-receipt panel p-5" aria-label="Printable invoice">
          <p className="text-lg font-bold">
            {(receipt?.shop_name as string | undefined) || user?.shop?.name || "Dokan POS"}
          </p>
          {(receipt?.shop_address as string | undefined) ||
          [
            user?.shop?.address,
            user?.shop?.union_name,
            user?.shop?.upazila,
            user?.shop?.district,
            user?.shop?.division,
          ]
            .filter(Boolean)
            .join(", ") ? (
            <p className="text-xs text-[var(--muted)]">
              {String(
                receipt?.shop_address ||
                  [
                    user?.shop?.address,
                    user?.shop?.union_name,
                    user?.shop?.upazila,
                    user?.shop?.district,
                    user?.shop?.division,
                  ]
                    .filter(Boolean)
                    .join(", "),
              )}
            </p>
          ) : null}
          {(receipt?.shop_phone as string | undefined) || user?.shop?.phone ? (
            <p className="text-xs text-[var(--muted)]">
              {String(receipt?.shop_phone || user?.shop?.phone)}
            </p>
          ) : null}
          <p>
            <strong>{selected.bill_no}</strong>
          </p>
          <p className="text-sm text-[var(--muted)]">{new Date(selected.created_at).toLocaleString()}</p>
          {(selected.customer_name ||
            selected.customer_phone ||
            (receipt?.customer_name as string | undefined) ||
            (receipt?.customer_phone as string | undefined)) ? (
            <div className="mt-2 rounded-[10px] border border-dashed border-[var(--line)] px-3 py-2 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                {bn ? "কাস্টমার" : "Customer"}
              </p>
              <p className="font-medium">
                {selected.customer_name || String(receipt?.customer_name || "—")}
              </p>
              {(selected.customer_phone || receipt?.customer_phone) ? (
                <p className="text-xs text-[var(--muted)]">
                  {selected.customer_phone || String(receipt?.customer_phone)}
                </p>
              ) : null}
              {(selected.customer_email || receipt?.customer_email) ? (
                <p className="text-xs text-[var(--muted)]">
                  {selected.customer_email || String(receipt?.customer_email)}
                </p>
              ) : null}
            </div>
          ) : null}
          <ul className="mt-3 divide-y divide-[var(--line)] border-y border-[var(--line)] py-2 text-sm">
            {selected.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-1.5">
                <span>
                  {item.product_name || item.variant_name || item.variant_id.slice(0, 8)} · {item.qty} ×{" "}
                  {money(item.unit_price)}
                </span>
                <span className="tabular-nums">
                  {money(Number(item.qty) * Number(item.unit_price) - Number(item.discount))}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between">
              <span>{bn ? "সাবটোটাল" : "Subtotal"}</span>
              <span className="tabular-nums">{money(selected.subtotal)}</span>
            </div>
            {Number(selected.discount) > 0 ? (
              <div className="flex justify-between">
                <span>{bn ? "বিল ডিসকাউন্ট" : "Bill discount"}</span>
                <span className="tabular-nums">−{money(selected.discount)}</span>
              </div>
            ) : null}
            {Number(selected.points_discount || 0) > 0 ? (
              <div className="flex justify-between">
                <span>
                  {bn ? "পয়েন্ট ছাড়" : "Points discount"}
                  {selected.points_redeemed ? ` (${selected.points_redeemed} pts)` : ""}
                </span>
                <span className="tabular-nums">−{money(selected.points_discount || "0")}</span>
              </div>
            ) : null}
            <div className="flex justify-between font-semibold">
              <span>{bn ? "পরিশোধযোগ্য" : "Payable"}</span>
              <span className="tabular-nums">{money(selected.total)}</span>
            </div>
            {(selected.loyalty ||
              receipt?.points_balance != null ||
              receipt?.points_earned != null) ? (
              <div className="mt-2 space-y-0.5 border-t border-dashed border-[var(--line)] pt-2 text-xs text-[var(--muted)]">
                {selected.loyalty?.points_earned || receipt?.points_earned ? (
                  <div className="flex justify-between">
                    <span>{bn ? "অর্জিত পয়েন্ট" : "Points earned"}</span>
                    <span>
                      {selected.loyalty?.points_earned ?? Number(receipt?.points_earned || 0)}
                    </span>
                  </div>
                ) : null}
                {(selected.loyalty?.points_balance != null || receipt?.points_balance != null) ? (
                  <div className="flex justify-between">
                    <span>{bn ? "পয়েন্ট ব্যালেন্স" : "Points balance"}</span>
                    <span>
                      {selected.loyalty?.points_balance ?? Number(receipt?.points_balance || 0)}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
