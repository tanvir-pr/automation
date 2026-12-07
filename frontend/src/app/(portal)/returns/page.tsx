"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Sale, SaleReturn } from "@/lib/types";

export default function ReturnsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [billNo, setBillNo] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [damaged, setDamaged] = useState(false);
  const [history, setHistory] = useState<SaleReturn[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadHistory() {
    try {
      setHistory(await api.returns(50));
    } catch {
      /* optional */
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  async function lookup() {
    setError("");
    setMsg("");
    try {
      const s = await api.saleByBill(billNo.trim());
      setSale(s);
      const init: Record<string, string> = {};
      s.items.forEach((it) => {
        init[it.id] = "";
      });
      setSelected(init);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Not found");
    }
  }

  async function submit() {
    if (!sale) return;
    const lines = Object.entries(selected).filter(([, qty]) => Number(qty) > 0);
    if (!lines.length) {
      setError(bn ? "অন্তত এক লাইনে পরিমাণ দিন" : "Enter qty on at least one line");
      return;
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
        });
      }
      setMsg(bn ? `${lines.length} লাইন রিটার্ন সেভ` : `${lines.length} return line(s) saved`);
      await loadHistory();
      await lookup();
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
            ? "বিল থেকে এক বা একাধিক লাইন · ভালো মাল স্টকে ফিরে · নষ্ট মাল স্টকে ফিরবে না।"
            : "One or many lines from a bill · good stock restocks · damaged does not."
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <form
        className="panel flex gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup();
        }}
      >
        <input
          className="field"
          value={billNo}
          onChange={(e) => setBillNo(e.target.value)}
          placeholder={bn ? "বিল নম্বর" : "Bill no"}
        />
        <button className="btn btn-primary" type="submit">
          {bn ? "খুঁজুন" : "Lookup"}
        </button>
      </form>

      {sale ? (
        <section className="panel space-y-3 p-5">
          <p>
            <strong>{sale.bill_no}</strong> · {money(sale.total)}
          </p>
          <ul className="space-y-2">
            {sale.items.map((it) => (
              <li key={it.id} className="list-row gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {it.product_name || it.variant_id.slice(0, 8)}
                    {it.variant_name && it.variant_name !== "Default" ? ` · ${it.variant_name}` : ""}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    sold {it.qty} · {money(it.unit_price)}
                  </p>
                </div>
                <input
                  className="field w-24"
                  placeholder="qty"
                  value={selected[it.id] || ""}
                  onChange={(e) => setSelected((prev) => ({ ...prev, [it.id]: e.target.value }))}
                />
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={damaged} onChange={(e) => setDamaged(e.target.checked)} />
            {bn ? "নষ্ট / ক্ষতিগ্রস্ত (স্টকে ফিরবে না)" : "Damaged (do not restock)"}
          </label>
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void submit()}>
            {busy ? "…" : bn ? "রিটার্ন সেভ" : "Save returns"}
          </button>
        </section>
      ) : null}

      <section className="panel overflow-hidden">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="text-sm font-semibold">{bn ? "সাম্প্রতিক রিটার্ন" : "Recent returns"}</h2>
        </div>
        {!history.length ? (
          <div className="p-5">
            <EmptyState title={bn ? "এখনো রিটার্ন নেই" : "No returns yet"} />
          </div>
        ) : (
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
                  <td className="font-medium">{r.bill_no || "—"}</td>
                  <td className="text-sm">
                    {r.product_name || r.variant_id.slice(0, 8)}
                    {r.variant_name ? ` · ${r.variant_name}` : ""}
                  </td>
                  <td>{r.qty}</td>
                  <td className="tabular-nums">{money(r.refund_amount)}</td>
                  <td className="text-xs text-[var(--muted)]">
                    {r.is_damaged ? (bn ? "নষ্ট" : "damaged") : ""}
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
