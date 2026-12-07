"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import Link from "next/link";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import { BarcodeSvg } from "@/components/BarcodeSvg";
import type { Product } from "@/lib/types";

type LabelRow = { id: string; name: string; barcode: string; price: string; category: string };

export default function LabelsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [rows, setRows] = useState<LabelRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const data = await api.products(undefined, undefined, undefined, 500);
    const next: LabelRow[] = [];
    data.items.forEach((p: Product) => {
      p.variants.forEach((v) => {
        next.push({
          id: v.id,
          name: `${p.name} · ${v.name}`,
          barcode: v.barcode || "",
          price: String(v.retail_price),
          category: p.category || "",
        });
      });
    });
    setRows(next);
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);

  function toggle(id: string) {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function gen(id: string) {
    setBusy(id);
    try {
      await api.generateBarcode(id);
      setMsg(bn ? "বারকোড জেনারেট" : "Barcode generated");
      await load();
      setSelected((prev) => new Set(prev).add(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const categories = Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort();
  const filtered = category ? rows.filter((r) => r.category === category) : rows;
  const printRows = filtered
    .filter((r) => selected.has(r.id) && r.barcode)
    .flatMap((r) => {
      const n = Math.max(1, copies[r.id] || 1);
      return Array.from({ length: n }, (_, i) => ({ ...r, key: `${r.id}-${i}` }));
    });

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <PageHeader
          title={bn ? "বারকোড লেবেল" : "Barcode labels"}
          subtitle={
            bn
              ? "ক্যাটাগরি ফিল্টার + কপি সংখ্যা — স্ক্যানার পরে POS-এ দাম খুঁজে নেবে।"
              : "Category filter + copies per SKU — scanner looks up price in POS."
          }
          actions={
            <button
              className="btn btn-primary"
              type="button"
              disabled={!printRows.length}
              onClick={() => window.print()}
            >
              {bn ? `প্রিন্ট (${printRows.length})` : `Print (${printRows.length})`}
            </button>
          }
        />
        {error ? <Alert>{error}</Alert> : null}
        {msg ? <Alert tone="ok">{msg}</Alert> : null}

        {categories.length ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="filter-chip"
              data-active={!category}
              onClick={() => setCategory("")}
            >
              {bn ? "সব" : "All"}
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className="filter-chip"
                data-active={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        {!rows.length ? (
          <div className="panel p-6">
            <EmptyState
              title={bn ? "আগে পণ্য যোগ করুন" : "Add products first"}
              detail={bn ? "লেবেল প্রিন্ট করতে পণ্য লাগবে।" : "Labels need products in the catalog."}
            />
            <Link href="/products" className="btn btn-primary mt-4 inline-flex">
              {bn ? "পণ্যে যান" : "Go to products"}
            </Link>
          </div>
        ) : (
          <div className="panel overflow-hidden">
            <table className="table">
              <thead>
                <tr>
                  <th></th>
                  <th>{bn ? "পণ্য" : "Product"}</th>
                  <th>Barcode</th>
                  <th>{bn ? "দাম" : "Price"}</th>
                  <th>{bn ? "কপি" : "Copies"}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        disabled={!r.barcode}
                        onChange={() => toggle(r.id)}
                      />
                    </td>
                    <td>{r.name}</td>
                    <td className="font-mono text-xs">{r.barcode || "—"}</td>
                    <td>{money(r.price)}</td>
                    <td>
                      <input
                        className="field w-16 py-1"
                        type="number"
                        min={1}
                        max={99}
                        value={copies[r.id] || 1}
                        disabled={!selected.has(r.id)}
                        onChange={(e) =>
                          setCopies((prev) => ({
                            ...prev,
                            [r.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                      />
                    </td>
                    <td>
                      {!r.barcode ? (
                        <button
                          className="btn btn-ghost btn-sm"
                          type="button"
                          disabled={busy === r.id}
                          onClick={() => void gen(r.id)}
                        >
                          {bn ? "জেনারেট" : "Generate"}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="print-receipt labels-sheet" aria-label="Labels">
        <div className="label-grid">
          {printRows.map((r) => (
            <div key={r.key} className="label-card">
              <p className="label-name">{r.name}</p>
              <div className="label-bars">
                <BarcodeSvg value={r.barcode} height={44} moduleWidth={1.25} />
              </div>
              <p className="label-code">{r.barcode}</p>
              <p className="label-price">{money(r.price)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
