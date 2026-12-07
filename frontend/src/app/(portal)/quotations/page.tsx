"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, deviceId, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Product, Quotation, Shift } from "@/lib/types";

type PayMethod = "cash" | "bkash" | "nagad" | "credit";

export default function QuotationsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [name, setName] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [discount, setDiscount] = useState("0");
  const [lines, setLines] = useState<
    { variant_id: string; label: string; qty: string; unit_price: string }[]
  >([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [openShift, setOpenShift] = useState<Shift | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [convertingId, setConvertingId] = useState<string | null>(null);

  async function load() {
    const [q, p, shift] = await Promise.all([
      api.quotations(),
      api.products(undefined, undefined, undefined, 500),
      api.myOpenShift().catch(() => null),
    ]);
    setQuotes(q);
    setProducts(p.items);
    setOpenShift(shift);
    if (!variantId && p.items[0]?.variants[0]) {
      const v = p.items[0].variants[0];
      setVariantId(v.id);
      setPrice(String(v.retail_price));
    }
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addLine() {
    if (!variantId) return;
    const hit = products
      .flatMap((p) => p.variants.map((v) => ({ p, v })))
      .find((x) => x.v.id === variantId);
    if (!hit) return;
    setLines((prev) => [
      ...prev,
      {
        variant_id: variantId,
        label: `${hit.p.name} · ${hit.v.name}`,
        qty,
        unit_price: price || String(hit.v.retail_price),
      },
    ]);
  }

  async function saveQuote() {
    if (!lines.length) return;
    try {
      await api.createQuotation({
        customer_name: name || null,
        discount: discount || "0",
        valid_until: validUntil ? `${validUntil}T23:59:59Z` : null,
        items: lines.map((l) => ({
          variant_id: l.variant_id,
          qty: l.qty,
          unit_price: l.unit_price,
          discount: "0",
        })),
      });
      setLines([]);
      setDiscount("0");
      setMsg(bn ? "কোটেশন সেভ" : "Quotation saved");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  function shareQuoteWa(q: Quotation) {
    const linesText = q.items
      .map((it) => `• ${it.product_name || "item"} ${it.qty}×${money(it.unit_price)}`)
      .join("\n");
    const text = [
      `Quote ${q.quote_no}`,
      q.customer_name ? `To: ${q.customer_name}` : null,
      linesText,
      `${bn ? "মোট" : "Total"}: ৳${money(q.total)}`,
      q.valid_until
        ? `${bn ? "মেয়াদ" : "Valid until"}: ${new Date(q.valid_until).toLocaleDateString()}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function convert(q: Quotation) {
    setError("");
    setMsg("");
    if (!openShift) {
      setError(bn ? "কনভার্টের আগে শিফট খুলুন" : "Open a shift before converting");
      return;
    }
    setConvertingId(q.id);
    try {
      const sale = await api.convertQuotation(q.id, {
        device_id: deviceId(),
        shift_id: openShift.id,
        payments: [{ method: payMethod, amount: q.total }],
      });
      setMsg(`${bn ? "সেলে কনভার্ট" : "Converted"} · ${sale.bill_no}`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Convert failed");
    } finally {
      setConvertingId(null);
    }
  }

  const variants = products.flatMap((p) =>
    p.variants.map((v) => ({ id: v.id, label: `${p.name} · ${v.name}`, price: v.retail_price })),
  );

  function itemLabel(it: Quotation["items"][0]) {
    const nameBit = it.product_name || it.variant_id.slice(0, 8);
    const varBit = it.variant_name && it.variant_name !== "Default" ? ` · ${it.variant_name}` : "";
    return `${nameBit}${varBit} · ${it.qty} × ${money(it.unit_price)}`;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "কোটেশন" : "Quotations"}
        subtitle={bn ? "অফার পাঠান, পরে এক ক্লিকে সেল।" : "Send an offer, convert to a sale later."}
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      {!openShift ? (
        <Alert>
          {bn ? "কনভার্ট করতে শিফট খোলা থাকতে হবে — " : "Open a shift to convert quotes — "}
          <Link href="/shifts" className="underline">
            {bn ? "শিফট" : "Shifts"}
          </Link>
        </Alert>
      ) : null}

      {!variants.length ? (
        <div className="panel p-5">
          <EmptyState
            title={bn ? "আগে পণ্য যোগ করুন" : "Add products first"}
            detail={bn ? "কোটেশন বানাতে ক্যাটালগ লাগবে।" : "Quotations need catalog items."}
          />
          <Link href="/products" className="btn btn-primary mt-4 inline-flex">
            {bn ? "পণ্যে যান" : "Go to products"}
          </Link>
        </div>
      ) : null}

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">{bn ? "নতুন কোট" : "New quote"}</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            className="field"
            placeholder={bn ? "কাস্টমার নাম (ঐচ্ছিক)" : "Customer name (optional)"}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="field"
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            title={bn ? "মেয়াদ" : "Valid until"}
          />
          <input
            className="field"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder={bn ? "বিল ছাড় ৳" : "Bill discount ৳"}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            className="field min-w-[200px] flex-1"
            value={variantId}
            onChange={(e) => {
              setVariantId(e.target.value);
              const v = variants.find((x) => x.id === e.target.value);
              if (v) setPrice(String(v.price));
            }}
            disabled={!variants.length}
          >
            {!variants.length ? (
              <option value="">{bn ? "পণ্য নেই" : "No products"}</option>
            ) : null}
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
          <input className="field w-20" value={qty} onChange={(e) => setQty(e.target.value)} />
          <input className="field w-28" value={price} onChange={(e) => setPrice(e.target.value)} />
          <button className="btn btn-ghost" type="button" onClick={addLine} disabled={!variantId}>
            {bn ? "লাইন যোগ" : "Add line"}
          </button>
        </div>
        <ul className="space-y-1 text-sm">
          {lines.map((l, i) => (
            <li key={`${l.variant_id}-${i}`} className="list-row">
              <span>
                {l.label} · {l.qty} × {money(l.unit_price)}
              </span>
              <button type="button" className="text-[var(--danger)]" onClick={() => setLines((p) => p.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <button className="btn btn-primary" type="button" disabled={!lines.length} onClick={() => void saveQuote()}>
          {bn ? "কোট সেভ" : "Save quote"}
        </button>
      </section>

      <section className="panel space-y-3 p-4">
        <label className="field-label text-sm">
          {bn ? "কনভার্ট পেমেন্ট" : "Convert payment"}
          <select
            className="field mt-1 max-w-xs"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PayMethod)}
          >
            <option value="cash">Cash</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="credit">{bn ? "বাকি" : "Credit"}</option>
          </select>
        </label>
        {payMethod === "credit" ? (
          <p className="text-xs text-[var(--muted)]">
            {bn
              ? "বাকি কনভার্ট করতে কোটেশনে কাস্টমার থাকতে হবে; না থাকলে POS থেকে বিক্রি করুন।"
              : "Credit convert needs a customer on the quote; otherwise sell from POS."}
          </p>
        ) : null}
      </section>

      <section className="panel overflow-hidden">
        {!quotes.length ? (
          <div className="p-6">
            <EmptyState title={bn ? "কোনো কোটেশন নেই" : "No quotations"} />
          </div>
        ) : (
          <ul>
            {quotes.map((q) => (
              <li key={q.id} className="border-b border-[var(--line)] px-4 py-3 last:border-0">
                <div className="list-row">
                  <div>
                    <p className="font-semibold">
                      {q.quote_no} · {money(q.total)}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {q.customer_name || "—"} · {q.status} · {q.items.length} items
                      {q.valid_until
                        ? ` · ${bn ? "মেয়াদ" : "until"} ${new Date(q.valid_until).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => shareQuoteWa(q)}>
                      WhatsApp
                    </button>
                    {q.status !== "converted" ? (
                      <button
                        className="btn btn-primary btn-sm"
                        type="button"
                        disabled={convertingId === q.id || !openShift}
                        onClick={() => void convert(q)}
                      >
                        {convertingId === q.id ? "…" : bn ? "সেলে কনভার্ট" : "Convert"}
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--accent)]">{bn ? "কনভার্টেড" : "Converted"}</span>
                    )}
                  </div>
                </div>
                <ul className="mt-2 space-y-0.5 text-xs text-[var(--muted)]">
                  {q.items.map((it) => (
                    <li key={it.id}>{itemLabel(it)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
