"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiError, api, money, todayISO } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { SectionTip } from "@/components/SectionTip";
import Link from "next/link";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import { getProductForm } from "@/lib/productForms";
import type { CatalogImportPreview, OcrInvoiceLine, Product, Purchase, Supplier } from "@/lib/types";

export default function PurchasesPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const { user } = useAuth();
  const form = getProductForm(user?.shop?.business_type);

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("10");
  const [cost, setCost] = useState("40");
  const [expiry, setExpiry] = useState("");
  const [lines, setLines] = useState<
    { variant_id: string; label: string; qty: string; cost_price: string; expiry_date: string | null }[]
  >([]);
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<CatalogImportPreview | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [ocrLines, setOcrLines] = useState<OcrInvoiceLine[]>([]);
  const [ocrBusy, setOcrBusy] = useState(false);

  const requiredHint = useMemo(() => {
    const cols = ["name", "qty", "cost_price"];
    if (form.showRetail === "required") cols.push("retail_price");
    if (form.showDealer === "required") cols.push("dealer_price");
    if (form.showExpiry === "required") cols.push("expiry_date");
    form.attrs.filter((a) => a.required).forEach((a) => cols.push(a.key));
    return cols.join(", ");
  }, [form]);

  async function reload() {
    const [p, s, prod] = await Promise.all([api.purchases(), api.suppliers(), api.products()]);
    setPurchases(p);
    setSuppliers(s);
    setProducts(prod.items);
    if (!supplierId && s[0]) setSupplierId(s[0].id);
    const firstVar = prod.items[0]?.variants[0];
    if (!variantId && firstVar) setVariantId(firstVar.id);
  }

  useEffect(() => {
    void reload().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addLine() {
    if (!variantId) return;
    const hit = variants.find((v) => v.id === variantId);
    if (!hit) return;
    setLines((prev) => [
      ...prev,
      {
        variant_id: variantId,
        label: hit.label,
        qty,
        cost_price: cost,
        expiry_date: expiry || null,
      },
    ]);
  }

  async function createPurchase() {
    setError("");
    setMsg("");
    const payloadLines =
      lines.length > 0
        ? lines.map((l) => ({
            variant_id: l.variant_id,
            qty: l.qty,
            cost_price: l.cost_price,
            expiry_date: l.expiry_date,
          }))
        : variantId
          ? [
              {
                variant_id: variantId,
                qty,
                cost_price: cost,
                expiry_date: expiry || null,
              },
            ]
          : [];
    if (!payloadLines.length) {
      setError(bn ? "অন্তত এক লাইন যোগ করুন" : "Add at least one line");
      return;
    }
    try {
      await api.createPurchase({
        supplier_id: supplierId,
        invoice_no: invoiceNo || `INV-${Date.now()}`,
        invoice_date: invoiceDate || todayISO(),
        lines: payloadLines,
      });
      setMsg(bn ? "কেনা সেভ হয়েছে" : "Purchase saved");
      setLines([]);
      setInvoiceNo("");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function openPurchase(id: string) {
    setError("");
    try {
      setSelectedPurchase(await api.purchase(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function onPickFile(file: File | null) {
    if (!file) return;
    setError("");
    setMsg("");
    setPreview(null);
    setFileName(file.name);
    setBusy(true);
    try {
      const res = await api.previewPurchaseImportFile(file);
      setPreview(res);
      if (!res.can_import) {
        setError(
          bn
            ? `${res.invalid_rows} সারিতে ফিল্ড মিসিং/ভুল — ঠিক না হলে ইমপোর্ট হবে না।`
            : `${res.invalid_rows} row(s) have missing/invalid fields — import blocked.`,
        );
      } else {
        setMsg(
          bn
            ? `${res.valid_rows} সারি ঠিক আছে — Confirm করলে আপডেট/কেনা হবে।`
            : `${res.valid_rows} rows valid — Confirm to update products & save purchase.`,
        );
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Preview failed");
    } finally {
      setBusy(false);
    }
  }

  async function commitImport() {
    if (!preview?.can_import || !supplierId) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.commitPurchaseImportFile({
        supplier_id: supplierId,
        invoice_no: invoiceNo || `FILE-${Date.now()}`,
        invoice_date: todayISO(),
        rows: preview.rows,
      });
      setMsg(bn ? "ফাইল ইমপোর্ট সম্পন্ন" : "File import completed");
      setPreview(null);
      setFileName("");
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  async function runOcr(image_base64?: string) {
    setOcrBusy(true);
    setError("");
    setMsg("");
    try {
      const res = await api.ocrInvoice({
        text: ocrText.trim() || null,
        image_base64: image_base64 || null,
      });
      setOcrLines(res.lines || []);
      setMsg(
        bn
          ? `AI OCR: ${res.lines?.length || 0} লাইন · ম্যাচ ${res.matched_count ?? 0}`
          : `AI OCR: ${res.lines?.length || 0} lines · matched ${res.matched_count ?? 0}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "OCR failed");
    } finally {
      setOcrBusy(false);
    }
  }

  function applyOcrMatched() {
    const next = ocrLines
      .filter((l) => l.matched_variant_id)
      .map((l) => ({
        variant_id: l.matched_variant_id as string,
        label: l.matched_label || l.name,
        qty: String(l.qty || "1"),
        cost_price: String(l.cost_price || "0"),
        expiry_date: l.expiry_date || null,
      }));
    if (!next.length) {
      setError(bn ? "কোনো ম্যাচড লাইন নেই — আগে ক্যাটালগে পণ্য রাখুন" : "No matched lines — add products first");
      return;
    }
    setLines((prev) => [...prev, ...next]);
    setMsg(bn ? `${next.length} লাইন কেনা তালিকায় যোগ` : `Added ${next.length} lines to purchase`);
  }

  function onOcrImage(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || "");
      const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
      void runOcr(b64);
    };
    reader.readAsDataURL(file);
  }

  function downloadTemplate() {
    const headers = [
      "name",
      "barcode",
      "qty",
      "cost_price",
      "retail_price",
      "dealer_price",
      "expiry_date",
      "unit",
      "category",
      ...form.attrs.map((a) => a.key),
    ];
    const sample = [
      "Sample product",
      "8901234567890",
      "10",
      "40",
      form.showRetail !== "hidden" ? "55" : "",
      form.showDealer !== "hidden" ? "50" : "",
      form.showExpiry !== "hidden" ? "2027-12-31" : "",
      form.defaultUnit,
      form.defaultCategory,
      ...form.attrs.map((a) => (a.options?.[0] || "x")),
    ];
    const csv = `${headers.join(",")}\n${sample.join(",")}\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purchase-import-template-${form.defaultCategory.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const variants = products.flatMap((p) =>
    p.variants.map((v) => ({ id: v.id, label: `${p.name} · ${v.name} (${v.barcode || "—"})` })),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "কেনা / ইনভয়েস" : "Purchases / invoices"}
        subtitle={
          bn
            ? "ম্যানুয়াল কেনা + CSV/Excel — সব must ফিল্ড না থাকলে ইমপোর্ট ব্লক।"
            : "Manual buy + CSV/Excel — blocked unless every required field is filled."
        }
      />
      <SectionTip kind="purchases" />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{bn ? "AI ইনভয়েস OCR" : "AI invoice OCR"}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn
                ? "টেক্সট বা ছবি → লাইন বের করে ক্যাটালগে ম্যাচ → কেনা তালিকায় যোগ।"
                : "Text or photo → extract lines → match catalog → add to purchase."}
            </p>
          </div>
          <Link href="/chat" className="filter-chip text-xs">
            {bn ? "AI সহায়ক →" : "AI helper →"}
          </Link>
        </div>
        <textarea
          className="field min-h-20"
          value={ocrText}
          onChange={(e) => setOcrText(e.target.value)}
          placeholder={bn ? "সাপ্লায়ার বিলের টেক্সট পেস্ট…" : "Paste supplier bill text…"}
        />
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-primary btn-sm"
            type="button"
            disabled={ocrBusy || !ocrText.trim()}
            onClick={() => void runOcr()}
          >
            {ocrBusy ? "…" : bn ? "টেক্সট OCR" : "OCR text"}
          </button>
          <label className="btn btn-ghost btn-sm cursor-pointer">
            {bn ? "ছবি আপলোড" : "Upload photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onOcrImage(e.target.files?.[0] || null)}
            />
          </label>
          {ocrLines.some((l) => l.matched_variant_id) ? (
            <button className="btn btn-ghost btn-sm" type="button" onClick={applyOcrMatched}>
              {bn ? "ম্যাচড লাইন যোগ করুন" : "Add matched lines"}
            </button>
          ) : null}
        </div>
        {ocrLines.length ? (
          <ul className="max-h-40 space-y-1 overflow-auto text-xs">
            {ocrLines.map((l, i) => (
              <li key={`${l.name}-${i}`} className="list-row py-1.5">
                <span className="min-w-0">
                  <span className="font-medium">{l.name}</span>
                  <span className="mt-0.5 block text-[var(--muted)]">
                    {l.qty || "?"} × ৳{l.cost_price || "?"}
                    {l.matched_label ? ` · ✓ ${l.matched_label}` : ` · ${bn ? "ম্যাচ নেই" : "no match"}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {!suppliers.length ? (
        <div className="panel p-5">
          <EmptyState
            title={bn ? "আগে সাপ্লায়ার যোগ করুন" : "Add a supplier first"}
            detail={
              bn
                ? "কেনা/ইমপোর্ট করতে অন্তত একজন সাপ্লায়ার লাগবে।"
                : "Purchases and file import need at least one supplier."
            }
          />
          <Link href="/suppliers" className="btn btn-primary mt-4 inline-flex">
            {bn ? "সাপ্লায়ারে যান" : "Go to suppliers"}
          </Link>
        </div>
      ) : null}

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">{bn ? "মাল্টি-লাইন কেনা" : "Multi-line purchase"}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            {bn ? "সাপ্লায়ার" : "Supplier"}
            <select
              className="field mt-1"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              disabled={!suppliers.length}
            >
              {!suppliers.length ? (
                <option value="">{bn ? "সাপ্লায়ার নেই" : "No suppliers"}</option>
              ) : null}
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            {bn ? "ইনভয়েস নং" : "Invoice no"}
            <input className="field mt-1" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
          </label>
          <label className="text-sm">
            {bn ? "তারিখ" : "Invoice date"}
            <input
              className="field mt-1"
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
            />
          </label>
          <label className="text-sm md:col-span-2">
            {bn ? "পণ্য" : "Product"}
            <select
              className="field mt-1"
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              disabled={!variants.length}
            >
              {!variants.length ? (
                <option value="">
                  {bn ? "পণ্য নেই — আগে Products এ যোগ করুন" : "No products — add on Products first"}
                </option>
              ) : null}
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Qty
            <input className="field mt-1" value={qty} onChange={(e) => setQty(e.target.value)} />
          </label>
          <label className="text-sm">
            {bn ? "ক্রয়মূল্য" : "Cost"}
            <input className="field mt-1" value={cost} onChange={(e) => setCost(e.target.value)} />
          </label>
          <label className="text-sm md:col-span-2">
            {bn ? "মেয়াদ (ঐচ্ছিক)" : "Expiry (optional)"}
            <input className="field mt-1" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" type="button" disabled={!variantId} onClick={addLine}>
            {bn ? "লাইন যোগ" : "Add line"}
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={!supplierId || (!lines.length && !variantId)}
            onClick={() => void createPurchase()}
          >
            {bn
              ? `কেনা সেভ (${lines.length || (variantId ? 1 : 0)} লাইন)`
              : `Save purchase (${lines.length || (variantId ? 1 : 0)} lines)`}
          </button>
        </div>
        {lines.length ? (
          <ul className="space-y-1 text-sm">
            {lines.map((l, i) => (
              <li key={`${l.variant_id}-${i}`} className="list-row">
                <span>
                  {l.label} · {l.qty} × {money(l.cost_price)}
                  {l.expiry_date ? ` · exp ${l.expiry_date}` : ""}
                </span>
                <button
                  type="button"
                  className="text-[var(--danger)]"
                  onClick={() => setLines((p) => p.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[var(--muted)]">
            {bn
              ? "একাধিক লাইন: Add line → Save। এক লাইন হলে সরাসরি Save-ও চলবে।"
              : "Multi-line: Add line → Save. Or Save with the fields above for a single line."}
          </p>
        )}
      </section>

      <section className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{bn ? "CSV / Excel ইমপোর্ট" : "CSV / Excel import"}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn ? "Must কলাম:" : "Required columns:"}{" "}
              <span className="font-mono">{requiredHint}</span>
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn
                ? "মিসিং থাকলে আপডেট/ইমপোর্ট হবে না। নতুন পণ্য create, পুরনো মিললে update + স্টক।"
                : "Missing fields block import. New → create product; match → update + stock."}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={downloadTemplate}>
            {bn ? "টেমপ্লেট CSV" : "Download template"}
          </button>
        </div>

        <label className="field-label text-sm">
          {bn ? "ফাইল (.csv / .xlsx)" : "File (.csv / .xlsx)"}
          <input
            className="field mt-1"
            type="file"
            accept=".csv,.xlsx,.xlsm,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={busy || !supplierId}
            onChange={(e) => void onPickFile(e.target.files?.[0] || null)}
          />
        </label>
        {fileName ? <p className="text-xs text-[var(--muted)]">{fileName}</p> : null}

        {preview ? (
          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <p className="text-sm">
              {preview.valid_rows}/{preview.total_rows} valid · {preview.invalid_rows} blocked · type{" "}
              <strong>{preview.business_type}</strong>
            </p>
            <div className="max-h-72 overflow-auto rounded border border-[var(--border)]">
              <table className="table text-xs">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{bn ? "নাম" : "Name"}</th>
                    <th>Barcode</th>
                    <th>Qty</th>
                    <th>{bn ? "কস্ট" : "Cost"}</th>
                    <th>{bn ? "অ্যাকশন" : "Action"}</th>
                    <th>{bn ? "সমস্যা" : "Errors"}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.row_number} className={r.ok ? "" : "bg-[color-mix(in_srgb,var(--coral)_8%,transparent)]"}>
                      <td>{r.row_number}</td>
                      <td>{r.name || "—"}</td>
                      <td className="font-mono">{r.barcode || "—"}</td>
                      <td>{r.qty || "—"}</td>
                      <td>{r.cost_price || "—"}</td>
                      <td className="capitalize">{r.action}</td>
                      <td className="text-[var(--coral)]">{r.errors.join("; ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !preview.can_import || !supplierId}
              onClick={() => void commitImport()}
            >
              {busy
                ? "…"
                : preview.can_import
                  ? bn
                    ? "কনফার্ম ইমপোর্ট"
                    : "Confirm import"
                  : bn
                    ? "মিসিং ফিল্ড — ব্লকড"
                    : "Blocked — fix file"}
            </button>
          </div>
        ) : null}
      </section>

      <section className="panel overflow-x-auto p-3">
        <h2 className="px-2 pt-2 text-xl">{bn ? "সাম্প্রতিক কেনা" : "Recent purchases"}</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>{bn ? "সাপ্লায়ার" : "Supplier"}</th>
              <th>{bn ? "তারিখ" : "Date"}</th>
              <th>{bn ? "মোট" : "Total"}</th>
              <th>Batches</th>
            </tr>
          </thead>
          <tbody>
            {purchases.map((p) => (
              <tr
                key={p.id}
                className={`cursor-pointer ${selectedPurchase?.id === p.id ? "bg-[var(--surface-2)]" : ""}`}
                onClick={() => void openPurchase(p.id)}
              >
                <td>{p.invoice_no}</td>
                <td>{suppliers.find((s) => s.id === p.supplier_id)?.name || p.supplier_id.slice(0, 8)}</td>
                <td>{p.invoice_date}</td>
                <td>{money(p.total_amount)}</td>
                <td>{p.batches?.length ?? 0}</td>
              </tr>
            ))}
            {!purchases.length ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-sm text-[var(--muted)]">
                  {bn ? "এখনো কেনা নেই" : "No purchases yet"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        {selectedPurchase ? (
          <div className="mt-3 border-t border-[var(--line)] p-3 text-sm">
            <p className="font-semibold">
              {selectedPurchase.invoice_no} · {money(selectedPurchase.total_amount)}
            </p>
            <ul className="mt-2 max-h-48 space-y-1 overflow-auto text-xs">
              {(selectedPurchase.batches || []).map((b) => {
                const label =
                  variants.find((v) => v.id === b.variant_id)?.label || b.variant_id.slice(0, 8);
                return (
                  <li key={b.id} className="list-row py-1">
                    <span>
                      {label} · qty {b.initial_qty} @ {money(b.cost_price)}
                      {b.expiry_date ? ` · exp ${b.expiry_date}` : ""}
                    </span>
                  </li>
                );
              })}
              {!selectedPurchase.batches?.length ? (
                <li className="text-[var(--muted)]">{bn ? "ব্যাচ নেই" : "No batches"}</li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
