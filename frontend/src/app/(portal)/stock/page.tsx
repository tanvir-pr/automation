"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { SectionTip } from "@/components/SectionTip";
import { EmptyState } from "@/components/ui";
import type { Product, StockCount, Variant } from "@/lib/types";

type CountRow = { variant: Variant; productName: string; system: number; counted: string };
type BatchRow = {
  batch_id: string;
  initial_qty: string;
  current_qty: string;
  cost_price: string;
  expiry_date: string | null;
};

export default function StockPage() {
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const [rows, setRows] = useState<CountRow[]>([]);
  const [apply, setApply] = useState(true);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [damageId, setDamageId] = useState("");
  const [damageQty, setDamageQty] = useState("1");
  const [damageNote, setDamageNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drillId, setDrillId] = useState("");
  const [drillLabel, setDrillLabel] = useState("");
  const [drillBatches, setDrillBatches] = useState<BatchRow[]>([]);
  const [drillStock, setDrillStock] = useState("");
  const [history, setHistory] = useState<StockCount[]>([]);

  async function loadRows() {
    const data = await api.products(undefined, undefined, undefined, 500);
    const next: CountRow[] = [];
    data.items.forEach((p: Product) => {
      p.variants.forEach((v) => {
        next.push({
          variant: v,
          productName: p.name,
          system: Number(v.current_stock),
          counted: String(v.current_stock),
        });
      });
    });
    setRows(next);
    if (!damageId && next[0]) setDamageId(next[0].variant.id);
    try {
      setHistory(await api.stockCounts());
    } catch {
      /* optional */
    }
  }

  useEffect(() => {
    void loadRows().catch((err) => setError(err.message || t("common.failed")));
  }, [t]);

  const visible = useMemo(() => {
    if (!onlyDiff) return rows;
    return rows.filter((r) => Number(r.counted || 0) !== r.system);
  }, [rows, onlyDiff]);

  const mismatchCount = rows.filter((r) => Number(r.counted || 0) !== r.system).length;

  async function submit() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api.createStockCount({
        apply_adjustments: apply,
        note: "Portal stock count / correction",
        lines: rows.map((r) => ({
          variant_id: r.variant.id,
          counted_qty: r.counted,
        })),
      });
      setMessage(
        t("stock.saved", {
          adj: apply ? t("stock.withAdj") : "",
          n: (result as { lines?: unknown[] }).lines?.length ?? rows.length,
        }),
      );
      if (apply) await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("stock.failed"));
    } finally {
      setBusy(false);
    }
  }

  async function openBatches(row: CountRow) {
    setError("");
    setDrillId(row.variant.id);
    setDrillLabel(`${row.productName} · ${row.variant.name}`);
    try {
      const data = await api.variantStock(row.variant.id);
      setDrillStock(String(data.current_stock));
      setDrillBatches(data.batches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failed"));
    }
  }

  async function recordDamage() {
    if (!damageId) return;
    const qty = Number(damageQty);
    if (!qty || qty <= 0) {
      setError(bn ? "ক্ষতির পরিমাণ দিন" : "Enter damage qty");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.adjustStock({
        variant_id: damageId,
        qty_delta: String(-Math.abs(qty)),
        note: damageNote.trim() || (bn ? "ক্ষতি / নষ্ট" : "Damage / spoilage"),
      });
      setMessage(bn ? "ক্ষতি রেকর্ড · স্টক কমেছে" : "Damage recorded · stock reduced");
      setDamageQty("1");
      setDamageNote("");
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("stock.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">{t("stock.title")}</h1>
        <p className="page-sub">
          {bn
            ? "স্টক মিলান, ডিফারেন্স দেখুন, ক্ষতি আলাদা রেকর্ড করুন।"
            : "Count stock, see mismatches, record damage separately."}
        </p>
      </header>

      <SectionTip kind="stock" />

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">{bn ? "ক্ষতি / নষ্ট (দ্রুত)" : "Quick damage"}</h2>
        <div className="flex flex-wrap gap-2">
          <select
            className="field min-w-[200px] flex-1"
            value={damageId}
            onChange={(e) => setDamageId(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.variant.id} value={r.variant.id}>
                {r.productName} · {r.variant.name} (sys {r.system})
              </option>
            ))}
          </select>
          <input
            className="field w-24"
            value={damageQty}
            onChange={(e) => setDamageQty(e.target.value)}
            placeholder="Qty"
          />
          <input
            className="field min-w-[140px] flex-1"
            value={damageNote}
            onChange={(e) => setDamageNote(e.target.value)}
            placeholder={bn ? "নোট (ঐচ্ছিক)" : "Note (optional)"}
          />
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => void recordDamage()}>
            {bn ? "ক্ষতি সেভ" : "Save damage"}
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} />
          {t("stock.apply")}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
          {bn ? `শুধু মিলছে না (${mismatchCount})` : `Mismatches only (${mismatchCount})`}
        </label>
      </div>

      {!rows.length ? (
        <div className="panel p-6">
          <EmptyState
            title={bn ? "স্টক মিলানোর মতো পণ্য নেই" : "No products to count"}
            detail={bn ? "আগে পণ্য যোগ করুন।" : "Add products first."}
          />
          <Link href="/products" className="btn btn-primary mt-4 inline-flex">
            {bn ? "পণ্যে যান" : "Go to products"}
          </Link>
        </div>
      ) : (
        <div className="panel overflow-x-auto p-2">
          <table className="table">
            <thead>
              <tr>
                <th>{t("products.product")}</th>
                <th>{t("stock.system")}</th>
                <th>{t("stock.counted")}</th>
                <th>{t("stock.diff")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const counted = Number(r.counted || 0);
                const diff = counted - r.system;
                return (
                  <tr
                    key={r.variant.id}
                    className={`cursor-pointer ${diff !== 0 ? "bg-[var(--surface-2)]" : ""} ${drillId === r.variant.id ? "bg-[var(--surface-2)]" : ""}`}
                    onClick={() => void openBatches(r)}
                  >
                    <td>
                      {r.productName} · {r.variant.name}
                      <span className="mt-0.5 block text-[10px] text-[var(--muted)]">
                        {bn ? "ব্যাচ দেখতে ক্লিক" : "Click for batches"}
                      </span>
                    </td>
                    <td>{r.system}</td>
                    <td>
                      <input
                        className="field max-w-28"
                        value={r.counted}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((x) =>
                              x.variant.id === r.variant.id
                                ? { ...x, counted: e.target.value }
                                : x,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className={diff !== 0 ? "font-semibold text-[var(--coral)]" : ""}>{diff}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {drillId ? (
        <section className="panel space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {bn ? "ব্যাচ / মেয়াদ (FEFO)" : "Batches / expiry (FEFO)"} · {drillLabel}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrillId("")}>
              {bn ? "বন্ধ" : "Close"}
            </button>
          </div>
          <p className="text-xs text-[var(--muted)]">
            {bn ? "চলতি স্টক" : "On hand"}: <strong className="tabular-nums">{drillStock}</strong> ·{" "}
            {bn ? "বিক্রিতে আগে যে ব্যাচের মেয়াদ আগে শেষ" : "POS sells earliest-expiry batch first"}
          </p>
          <table className="table text-xs">
            <thead>
              <tr>
                <th>{bn ? "মেয়াদ" : "Expiry"}</th>
                <th>{bn ? "চলতি" : "Qty"}</th>
                <th>{bn ? "কস্ট" : "Cost"}</th>
              </tr>
            </thead>
            <tbody>
              {drillBatches.map((b) => (
                <tr key={b.batch_id}>
                  <td>{b.expiry_date || "—"}</td>
                  <td className="tabular-nums">{b.current_qty}</td>
                  <td className="tabular-nums">{money(b.cost_price)}</td>
                </tr>
              ))}
              {!drillBatches.length ? (
                <tr>
                  <td colSpan={3} className="text-[var(--muted)]">
                    {bn ? "ওপেন ব্যাচ নেই" : "No open batches"}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </section>
      ) : null}

      <button className="btn btn-primary" disabled={busy || !rows.length} onClick={() => void submit()}>
        {busy ? t("stock.saving") : bn ? "স্টক মিলিয়ে সেভ" : t("stock.save")}
      </button>
      {message ? <p className="text-[var(--teal)]">{message}</p> : null}
      {error ? <p className="text-[var(--coral)]">{error}</p> : null}

      {history.length ? (
        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="text-sm font-semibold">
              {bn ? "কাউন্ট হিস্ট্রি" : "Count history"}
            </h2>
          </div>
          <ul className="max-h-56 divide-y divide-[var(--line)] overflow-auto text-sm">
            {history.slice(0, 20).map((h) => {
              const diffs = h.lines.filter((l) => Number(l.difference) !== 0).length;
              return (
                <li key={h.id} className="flex items-center justify-between gap-2 px-4 py-2">
                  <span>
                    {new Date(h.created_at).toLocaleString()}
                    {h.note ? ` · ${h.note}` : ""}
                  </span>
                  <span className="tabular-nums text-[var(--muted)]">
                    {h.lines.length} {bn ? "লাইন" : "lines"}
                    {diffs ? ` · ${diffs} ${bn ? "ফারাক" : "diff"}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
