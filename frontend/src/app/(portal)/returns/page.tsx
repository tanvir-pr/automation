"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Sale, SaleReturn } from "@/lib/types";

type RefundMethod = "cash" | "bkash" | "nagad" | "bank" | "credit";

export default function ReturnsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [billNo, setBillNo] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [damaged, setDamaged] = useState(false);
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("cash");
  const [history, setHistory] = useState<SaleReturn[]>([]);
  const [recent, setRecent] = useState<Sale[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const returnedByItem = useMemo(() => {
    const map: Record<string, number> = {};
    if (!sale) return map;
    for (const r of history) {
      if (r.sale_id !== sale.id && r.bill_no !== sale.bill_no) continue;
      map[r.sale_item_id] = (map[r.sale_item_id] || 0) + Number(r.qty || 0);
    }
    return map;
  }, [history, sale]);

  const refundPreview = useMemo(() => {
    if (!sale) return 0;
    let total = 0;
    for (const it of sale.items) {
      const qty = Number(selected[it.id] || 0);
      if (qty <= 0) continue;
      const unitNet = Number(it.unit_price) - Number(it.discount || 0) / Math.max(Number(it.qty), 1);
      total += unitNet * qty;
    }
    return total;
  }, [sale, selected]);

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await api.returns(50));
    } catch {
      /* optional */
    }
  }, []);

  const loadRecent = useCallback(async () => {
    try {
      setRecent(await api.sales(30));
    } catch {
      /* optional */
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    void loadRecent();
  }, [loadHistory, loadRecent]);

  function pickDefaultRefundMethod(s: Sale) {
    const methods = (s.payments || []).map((p) => p.method);
    const nonCredit = methods.find((m) => m && m !== "credit");
    if (nonCredit === "bkash" || nonCredit === "nagad" || nonCredit === "bank" || nonCredit === "cash") {
      setRefundMethod(nonCredit);
      return;
    }
    if (methods.includes("credit")) {
      setRefundMethod("credit");
      return;
    }
    setRefundMethod("cash");
  }

  async function lookup(bill?: string) {
    const no = (bill ?? billNo).trim();
    if (!no) {
      setError(bn ? "বিল নম্বর দিন" : "Enter bill number");
      return;
    }
    setBillNo(no);
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const s = await api.saleByBill(no);
      setSale(s);
      const init: Record<string, string> = {};
      s.items.forEach((it) => {
        init[it.id] = "";
      });
      setSelected(init);
      setDamaged(false);
      pickDefaultRefundMethod(s);
      await loadHistory();
    } catch (e) {
      setSale(null);
      setError(e instanceof Error ? e.message : "Not found");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!sale) return;
    const lines = Object.entries(selected).filter(([, qty]) => Number(qty) > 0);
    if (!lines.length) {
      setError(bn ? "অন্তত এক লাইনে রিটার্ন পরিমাণ দিন" : "Enter qty on at least one line");
      return;
    }
    for (const [sale_item_id, qty] of lines) {
      const item = sale.items.find((i) => i.id === sale_item_id);
      if (!item) continue;
      const already = returnedByItem[sale_item_id] || 0;
      const remain = Number(item.qty) - already;
      if (Number(qty) > remain) {
        setError(
          bn
            ? `${item.product_name || "আইটেম"}: বেশি রিটার্ন (${remain} বাকি)`
            : `${item.product_name || "Item"}: qty exceeds remaining ${remain}`,
        );
        return;
      }
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      for (const [sale_item_id, qty] of lines) {
        await api.createReturn({
          bill_no: sale.bill_no,
          sale_item_id,
          qty,
          is_damaged: damaged,
          reason: damaged ? "damaged" : "customer return",
          refund_method: refundMethod,
        });
      }
      const bits = [
        bn ? `${lines.length} লাইন রিটার্ন` : `${lines.length} line(s) returned`,
        damaged
          ? bn
            ? "নষ্ট → ক্ষতিতে যোগ + স্টকে ফিরবে না"
            : "damaged → loss + no restock"
          : bn
            ? "ভালো → স্টকে ফিরেছে"
            : "good → restocked",
        bn ? `রিফান্ড ৳${money(refundPreview)}` : `refund ৳${money(refundPreview)}`,
      ];
      setMsg(bits.join(" · "));
      await loadHistory();
      await loadRecent();
      await lookup(sale.bill_no);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Return failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "পণ্য ফেরত" : "Returns"}
        subtitle={
          bn
            ? "বিল খুঁজুন → লাইন সিলেক্ট → ভালো মাল স্টকে ফিরে + টাকা কাটে · নষ্ট মাল ক্ষতিতে যায়।"
            : "Lookup bill → pick lines → good restocks + refund · damaged goes to loss."
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)]">
        {/* Left: lookup + recent bills + history */}
        <div className="space-y-4">
          <form
            className="panel flex flex-wrap gap-2 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void lookup();
            }}
          >
            <input
              className="field min-w-[12rem] flex-1"
              value={billNo}
              onChange={(e) => setBillNo(e.target.value)}
              placeholder={bn ? "বিল নম্বর (BILL-…)" : "Bill no (BILL-…)"}
              autoCapitalize="characters"
            />
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "…" : bn ? "খুঁজুন" : "Lookup"}
            </button>
          </form>

          <section className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3">
              <h2 className="text-sm font-semibold">{bn ? "সাম্প্রতিক বিল" : "Recent bills"}</h2>
              <p className="text-xs text-[var(--muted)]">
                {bn ? "ক্লিক করে ডান পাশে রিটার্ন খুলুন" : "Click to open return on the right"}
              </p>
            </div>
            {!recent.length ? (
              <div className="p-4">
                <EmptyState title={bn ? "বিল নেই" : "No bills"} />
              </div>
            ) : (
              <ul className="max-h-[280px] divide-y divide-[var(--line)] overflow-y-auto">
                {recent.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-[var(--surface-2)]"
                      data-active={sale?.id === s.id ? "true" : "false"}
                      onClick={() => void lookup(s.bill_no)}
                    >
                      <span>
                        <span className="block font-medium">{s.bill_no}</span>
                        <span className="text-xs text-[var(--muted)]">
                          {s.created_at?.slice(0, 16)?.replace("T", " ") || "—"}
                          {s.customer_name ? ` · ${s.customer_name}` : ""}
                        </span>
                      </span>
                      <span className="tabular-nums font-semibold">{money(s.total)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3">
              <h2 className="text-sm font-semibold">{bn ? "সাম্প্রতিক রিটার্ন" : "Recent returns"}</h2>
            </div>
            {!history.length ? (
              <div className="p-4">
                <EmptyState title={bn ? "এখনো রিটার্ন নেই" : "No returns yet"} />
              </div>
            ) : (
              <div className="max-h-[260px] overflow-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{bn ? "বিল" : "Bill"}</th>
                      <th>{bn ? "পণ্য" : "Item"}</th>
                      <th>Qty</th>
                      <th>{bn ? "রিফান্ড" : "Refund"}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r) => (
                      <tr key={r.id}>
                        <td className="font-medium">
                          <button
                            type="button"
                            className="underline-offset-2 hover:underline"
                            onClick={() => r.bill_no && void lookup(r.bill_no)}
                          >
                            {r.bill_no || "—"}
                          </button>
                        </td>
                        <td className="text-sm">
                          {r.product_name || r.variant_id.slice(0, 8)}
                          {r.variant_name ? ` · ${r.variant_name}` : ""}
                        </td>
                        <td>{r.qty}</td>
                        <td className="tabular-nums">{money(r.refund_amount)}</td>
                        <td className="text-xs text-[var(--muted)]">
                          {r.is_damaged ? (bn ? "নষ্ট/ক্ষতি" : "damaged") : bn ? "ভালো" : "good"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right: active bill return panel */}
        <section className="panel space-y-4 p-5">
          {!sale ? (
            <EmptyState
              title={bn ? "বিল সিলেক্ট করুন" : "Select a bill"}
              detail={
                bn
                  ? "বামে বিল নম্বর দিয়ে খুঁজুন বা সাম্প্রতিক বিল ক্লিক করুন — এখানে লাইন দেখাবে।"
                  : "Lookup a bill number or click a recent bill — lines appear here."
              }
            />
          ) : (
            <>
              <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
                <p className="font-semibold">{sale.bill_no}</p>
                <p className="text-sm text-[var(--muted)]">
                  {money(sale.total)}
                  {sale.customer_name ? ` · ${sale.customer_name}` : ""}
                  {sale.created_at
                    ? ` · ${new Date(sale.created_at).toLocaleString()}`
                    : ""}
                </p>
                {sale.payments?.length ? (
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {bn ? "পেমেন্ট" : "Paid"}:{" "}
                    {sale.payments.map((p) => `${p.method} ${money(p.amount)}`).join(" · ")}
                  </p>
                ) : null}
              </div>

              {!sale.items?.length ? (
                <Alert>{bn ? "এই বিলে কোনো লাইন নেই" : "No lines on this bill"}</Alert>
              ) : (
                <ul className="space-y-2">
                  {sale.items.map((it) => {
                    const already = returnedByItem[it.id] || 0;
                    const remain = Math.max(0, Number(it.qty) - already);
                    const unitNet =
                      Number(it.unit_price) - Number(it.discount || 0) / Math.max(Number(it.qty), 1);
                    return (
                      <li
                        key={it.id}
                        className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[var(--line)] px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {it.product_name || it.variant_id.slice(0, 8)}
                            {it.variant_name && it.variant_name !== "Default"
                              ? ` · ${it.variant_name}`
                              : ""}
                          </p>
                          <p className="text-xs text-[var(--muted)]">
                            {bn ? "বিক্রি" : "sold"} {it.qty} × {money(it.unit_price)}
                            {already > 0
                              ? bn
                                ? ` · আগে রিটার্ন ${already}`
                                : ` · already returned ${already}`
                              : ""}
                            {" · "}
                            {bn ? `বাকি ${remain}` : `left ${remain}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            className="field w-24"
                            inputMode="decimal"
                            disabled={remain <= 0}
                            placeholder={bn ? "পরিমাণ" : "qty"}
                            value={selected[it.id] || ""}
                            onChange={(e) =>
                              setSelected((prev) => ({ ...prev, [it.id]: e.target.value }))
                            }
                          />
                          <span className="w-16 text-right text-xs tabular-nums text-[var(--muted)]">
                            {Number(selected[it.id] || 0) > 0
                              ? money(unitNet * Number(selected[it.id] || 0))
                              : ""}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field-label text-sm">
                  {bn ? "রিফান্ড মাধ্যম" : "Refund via"}
                  <select
                    className="field mt-1"
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as RefundMethod)}
                  >
                    <option value="cash">{bn ? "ক্যাশ" : "Cash"}</option>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="bank">{bn ? "ব্যাংক" : "Bank"}</option>
                    <option value="credit">{bn ? "বাকি থেকে কাটুন" : "Cut from due"}</option>
                  </select>
                </label>
                <div className="flex flex-col justify-end rounded-[12px] border border-dashed border-[var(--line)] px-3 py-2 text-sm">
                  <span className="text-xs text-[var(--muted)]">
                    {bn ? "আনুমানিক রিফান্ড" : "Est. refund"}
                  </span>
                  <span className="text-lg font-bold tabular-nums">{money(refundPreview)}</span>
                </div>
              </div>

              <label className="flex items-start gap-2 rounded-[12px] border border-[var(--line)] px-3 py-2.5 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={damaged}
                  onChange={(e) => setDamaged(e.target.checked)}
                />
                <span>
                  <span className="font-medium">
                    {bn ? "নষ্ট / ক্ষতিগ্রস্ত মাল (ফেরত নিতেই হবে)" : "Damaged goods (must accept return)"}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">
                    {damaged
                      ? bn
                        ? "স্টকে ফিরবে না · খরচ/ক্ষতি (Costs) তে যোগ হবে · টাকা রিফান্ড হবে।"
                        : "No restock · posted to Costs / loss · refund still paid."
                      : bn
                        ? "ভালো মাল হলে স্টকে ফিরে যাবে এবং টাকা রিফান্ড হবে।"
                        : "Good stock will restock and refund will be paid."}
                  </span>
                </span>
              </label>

              <button
                className="btn btn-primary w-full sm:w-auto"
                type="button"
                disabled={busy || refundPreview <= 0}
                onClick={() => void submit()}
              >
                {busy
                  ? "…"
                  : bn
                    ? `রিটার্ন সেভ · ৳${money(refundPreview)}`
                    : `Save return · ৳${money(refundPreview)}`}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
