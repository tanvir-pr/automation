"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ApiError, api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import {
  buildVariantName,
  getProductForm,
  isRequired,
  isShown,
} from "@/lib/productForms";
import { getShopProfile } from "@/lib/shopProfiles";
import { Alert, PageHeader } from "@/components/ui";
import type { Product } from "@/lib/types";

type AddMode = "list" | "manual" | "photo";

type PhotoDraft = {
  name: string;
  barcode: string;
  category: string;
  unit: string;
  retail_price: string;
  dealer_price: string;
  cost_price: string;
  opening_qty: string;
  tracks_expiry: boolean;
  expiry_date: string;
  image_base64: string;
  matched_id: string | null;
  matched_name: string | null;
  provider: string;
  attrValues: Record<string, string>;
};

export default function ProductsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const bn = lang === "bn";
  const canEdit = user?.role === "admin" || user?.role === "manager";
  const profile = getShopProfile(user?.shop?.business_type);
  const form = getProductForm(user?.shop?.business_type);

  const [mode, setMode] = useState<AddMode>("list");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [onlyLow, setOnlyLow] = useState(false);
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [mName, setMName] = useState("");
  const [mCategory, setMCategory] = useState(form.defaultCategory);
  const [mUnit, setMUnit] = useState(form.defaultUnit);
  const [mBarcode, setMBarcode] = useState("");
  const [mRetail, setMRetail] = useState("0");
  const [mDealer, setMDealer] = useState("0");
  const [mCost, setMCost] = useState("0");
  const [mOpenQty, setMOpenQty] = useState("0");
  const [mLow, setMLow] = useState("0");
  const [mExpiry, setMExpiry] = useState(form.showExpiry === "required");
  const [mExpiryDate, setMExpiryDate] = useState("");
  const [mAttrs, setMAttrs] = useState<Record<string, string>>({});

  const [preview, setPreview] = useState("");
  const [draft, setDraft] = useState<PhotoDraft | null>(null);
  const [scanning, setScanning] = useState(false);

  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [editVariantId, setEditVariantId] = useState<string | null>(null);
  const [eName, setEName] = useState("");
  const [eBarcode, setEBarcode] = useState("");
  const [eRetail, setERetail] = useState("");
  const [eDealer, setEDealer] = useState("");
  const [eLow, setELow] = useState("");

  const allCats = useMemo(() => {
    return Array.from(new Set([...(categories || []), ...profile.categories]));
  }, [categories, profile.categories]);

  useEffect(() => {
    setMCategory(form.defaultCategory);
    setMUnit(form.defaultUnit);
    setMExpiry(form.showExpiry === "required");
    setMAttrs({});
  }, [form.defaultCategory, form.defaultUnit, form.showExpiry, profile.id]);

  async function load(search = q, low = onlyLow, cat = category) {
    setLoading(true);
    setError("");
    try {
      const data = await api.products(search || undefined, low || undefined, cat || undefined, 500);
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failed"));
    } finally {
      setLoading(false);
    }
  }

  function pickCategory(cat: string) {
    setCategory(cat);
    void load(q, onlyLow, cat);
  }

  useEffect(() => {
    void load();
    void api
      .productCategories()
      .then((r) => setCategories(r.categories))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function validateAttrs(values: Record<string, string>): string | null {
    for (const a of form.attrs) {
      if (a.required && !(values[a.key] || "").trim()) {
        return bn ? `${a.labelBn} দরকার` : `${a.labelEn} is required`;
      }
    }
    return null;
  }

  function startEdit(p: Product, v: Product["variants"][0]) {
    setEditProductId(p.id);
    setEditVariantId(v.id);
    setEName(p.name);
    setEBarcode(v.barcode || "");
    setERetail(String(v.retail_price));
    setEDealer(String(v.dealer_price));
    setELow(String(v.low_stock_threshold));
    setMode("list");
    setError("");
    setMsg("");
  }

  async function saveEdit() {
    if (!canEdit || !editProductId || !editVariantId) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.updateProduct(editProductId, { name: eName.trim() });
      await api.updateVariant(editVariantId, {
        barcode: eBarcode.trim() || null,
        retail_price: eRetail,
        dealer_price: eDealer,
        low_stock_threshold: eLow || "0",
      });
      setMsg(bn ? "পণ্য আপডেট হয়েছে" : "Product updated");
      setEditProductId(null);
      setEditVariantId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onManualSave(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const attrErr = validateAttrs(mAttrs);
      if (attrErr) {
        setError(attrErr);
        return;
      }
      if (isRequired(form.showRetail) && !(Number(mRetail) > 0) && !isRequired(form.showDealer)) {
        setError(bn ? "বিক্রির দাম দিন" : "Enter sell price");
        return;
      }
      if (isRequired(form.showDealer) && !(Number(mDealer) >= 0)) {
        setError(bn ? "হোলসেল/ডিলার দাম দিন" : "Enter wholesale/dealer price");
        return;
      }
      if (isRequired(form.showExpiry) && !mExpiryDate) {
        setError(bn ? "এক্সপায়ারি তারিখ দিন" : "Enter expiry date");
        return;
      }
      if (isRequired(form.showOpening) && !(Number(mOpenQty) > 0)) {
        setError(bn ? "ওপেনিং স্টক দিন" : "Enter opening stock");
        return;
      }

      const variantName = buildVariantName(form.variantMode, form.attrs, mAttrs);
      const retail = isShown(form.showRetail) ? mRetail || "0" : mDealer || "0";
      const dealer = isShown(form.showDealer) ? mDealer || "0" : "0";

      await api.createProduct({
        name: mName.trim(),
        category: mCategory.trim() || form.defaultCategory,
        unit: mUnit.trim() || form.defaultUnit,
        tracks_expiry: mExpiry || isRequired(form.showExpiry),
        opening_cost_price: isShown(form.showCost) ? mCost || "0" : "0",
        opening_qty: isShown(form.showOpening) ? mOpenQty || "0" : "0",
        opening_expiry_date: mExpiryDate || null,
        variants: [
          {
            name: variantName,
            barcode: isShown(form.showBarcode) ? mBarcode.trim() || null : null,
            retail_price: retail,
            dealer_price: dealer,
            low_stock_threshold: isShown(form.showLowStock) ? mLow || "0" : "0",
          },
        ],
      });
      setMsg(bn ? "পণ্য সেভ হয়েছে" : "Product saved");
      setMName("");
      setMBarcode("");
      setMRetail("0");
      setMDealer("0");
      setMCost("0");
      setMOpenQty("0");
      setMExpiryDate("");
      setMAttrs({});
      setMode("list");
      const cats = await api.productCategories();
      setCategories(cats.categories);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onPickImage(file: File | null) {
    if (!file || !canEdit) return;
    setError("");
    setMsg("");
    setDraft(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      setPreview(dataUrl);
      setScanning(true);
      try {
        const scan = await api.scanProduct(dataUrl);
        setDraft({
          name: scan.name,
          barcode: scan.barcode || "",
          category: scan.category_guess || form.defaultCategory,
          unit: scan.unit || form.defaultUnit,
          retail_price: String(scan.retail_price ?? "0"),
          dealer_price: String(scan.dealer_price ?? "0"),
          cost_price: "0",
          opening_qty: "0",
          tracks_expiry: scan.tracks_expiry || Boolean(scan.expiry_date) || form.showExpiry === "required",
          expiry_date: scan.expiry_date || "",
          image_base64: dataUrl,
          matched_id: scan.matched_product?.id || null,
          matched_name: scan.matched_product?.name || null,
          provider: scan.provider,
          attrValues: {},
        });
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Scan failed");
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function savePhoto(asNew: boolean) {
    if (!draft || !canEdit) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const attrErr = validateAttrs(draft.attrValues);
      if (attrErr) {
        setError(attrErr);
        return;
      }
      const variantName = buildVariantName(form.variantMode, form.attrs, draft.attrValues);
      if (!asNew && draft.matched_id) {
        await api.updateProduct(draft.matched_id, {
          name: draft.name.trim(),
          category: draft.category.trim() || form.defaultCategory,
          unit: draft.unit.trim() || form.defaultUnit,
          tracks_expiry: draft.tracks_expiry,
          image_base64: draft.image_base64,
          barcode: draft.barcode.trim() || null,
          retail_price: draft.retail_price || "0",
          dealer_price: draft.dealer_price || "0",
        });
        setMsg(bn ? "ম্যাচ করা পণ্য আপডেট হয়েছে" : "Matched product updated");
      } else {
        await api.createProduct({
          name: draft.name.trim(),
          category: draft.category.trim() || form.defaultCategory,
          unit: draft.unit.trim() || form.defaultUnit,
          tracks_expiry: draft.tracks_expiry,
          image_base64: draft.image_base64,
          opening_cost_price: draft.cost_price || "0",
          opening_qty: draft.opening_qty || "0",
          opening_expiry_date: draft.expiry_date || null,
          variants: [
            {
              name: variantName,
              barcode: draft.barcode.trim() || null,
              retail_price: draft.retail_price || "0",
              dealer_price: draft.dealer_price || "0",
              low_stock_threshold: draft.opening_qty && Number(draft.opening_qty) > 0 ? "5" : mLow || "5",
            },
          ],
        });
        setMsg(bn ? "নতুন পণ্য সেভ হয়েছে" : "New product saved");
      }
      setDraft(null);
      setPreview("");
      setMode("list");
      const cats = await api.productCategories();
      setCategories(cats.categories);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const showDealerCol = isShown(form.showDealer);

  return (
    <div className="space-y-4">
      <PageHeader
        title={bn ? profile.productLabelBn : profile.productLabelEn}
        subtitle={bn ? form.tipBn : form.tipEn}
        actions={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setMode("manual");
                  setError("");
                  setMsg("");
                }}
              >
                {bn ? "+ পণ্য যোগ" : "+ Add product"}
              </button>
              {form.photoHelpful ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setMode("photo");
                    setError("");
                    setMsg("");
                  }}
                >
                  {bn ? "ছবি দিয়ে যোগ" : "Add by photo"}
                </button>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              {bn ? "পণ্য যোগ করতে অ্যাডমিন/ম্যানেজার লাগবে" : "Admin/manager can add products"}
            </p>
          )
        }
      />

      <div
        className="rounded-[14px] border px-3 py-2 text-xs"
        style={{
          borderColor: `color-mix(in srgb, ${profile.accent} 30%, var(--line))`,
          background: `color-mix(in srgb, ${profile.accent} 8%, transparent)`,
        }}
      >
        <strong style={{ color: profile.accent }}>{bn ? profile.bn : profile.en}</strong>
        {" · "}
        {bn ? form.tipBn : form.tipEn}
      </div>

      {mode === "list" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {canEdit ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setMode("manual")}
            >
              {bn ? "+ নতুন পণ্য" : "+ New product"}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!items.length}
            onClick={() => {
              const rows = [
                ["name", "category", "unit", "variant", "barcode", "retail", "dealer", "stock", "low_stock"],
                ...items.flatMap((p) =>
                  p.variants.map((v) => [
                    p.name,
                    p.category || "",
                    p.unit,
                    v.name,
                    v.barcode || "",
                    String(v.retail_price),
                    String(v.dealer_price),
                    String(v.current_stock),
                    String(v.low_stock_threshold),
                  ]),
                ),
              ];
              const csv = rows
                .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
                .join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            {bn ? "CSV এক্সপোর্ট" : "Export CSV"}
          </button>
        </div>
      ) : null}

      {canEdit ? (
        <div className="seg" role="tablist" aria-label={bn ? "পণ্য মোড" : "Product mode"}>
          <button type="button" className="seg-btn" data-active={mode === "list"} onClick={() => setMode("list")}>
            {bn ? "তালিকা" : "List"}
          </button>
          <button
            type="button"
            className="seg-btn"
            data-active={mode === "manual"}
            onClick={() => setMode("manual")}
          >
            {bn ? "পণ্য যোগ" : "Add product"}
          </button>
          {form.photoHelpful ? (
            <button
              type="button"
              className="seg-btn"
              data-active={mode === "photo"}
              onClick={() => setMode("photo")}
            >
              {bn ? "ছবি দিয়ে যোগ" : "Add by photo"}
            </button>
          ) : null}
        </div>
      ) : null}

      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      {mode === "manual" && canEdit ? (
        <form onSubmit={(e) => void onManualSave(e)} className="panel grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="sm:col-span-2 text-sm font-semibold">
            {bn ? `নতুন ${profile.productLabelBn}` : `New ${profile.productLabelEn}`}
          </h2>

          <label className="field-label text-sm sm:col-span-2">
            {bn ? "নাম *" : "Name *"}
            <input
              className="field mt-1"
              required
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder={bn ? form.namePlaceholderBn : form.namePlaceholderEn}
              autoFocus
            />
          </label>

          <label className="field-label text-sm">
            {bn ? "ক্যাটাগরি" : "Category"}
            <input
              className="field mt-1"
              list="product-cats"
              value={mCategory}
              onChange={(e) => setMCategory(e.target.value)}
            />
            <datalist id="product-cats">
              {allCats.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {profile.categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="filter-chip"
                  data-active={mCategory === c}
                  onClick={() => setMCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </label>

          <label className="field-label text-sm">
            {bn ? "ইউনিট" : "Unit"}
            <select className="field mt-1" value={mUnit} onChange={(e) => setMUnit(e.target.value)}>
              {form.units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>

          {form.attrs.map((a) => (
            <label key={a.key} className="field-label text-sm">
              {bn ? a.labelBn : a.labelEn}
              {a.required ? " *" : ""}
              {a.options?.length ? (
                <select
                  className="field mt-1"
                  value={mAttrs[a.key] || ""}
                  required={a.required}
                  onChange={(e) => setMAttrs({ ...mAttrs, [a.key]: e.target.value })}
                >
                  <option value="">{bn ? "বেছে নিন" : "Select"}</option>
                  {a.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="field mt-1"
                  value={mAttrs[a.key] || ""}
                  required={a.required}
                  placeholder={bn ? a.placeholderBn : a.placeholderEn}
                  onChange={(e) => setMAttrs({ ...mAttrs, [a.key]: e.target.value })}
                />
              )}
            </label>
          ))}

          {isShown(form.showBarcode) ? (
            <label className="field-label text-sm">
              Barcode{isRequired(form.showBarcode) ? " *" : ""}
              <input
                className="field mt-1"
                value={mBarcode}
                required={isRequired(form.showBarcode)}
                onChange={(e) => setMBarcode(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showRetail) ? (
            <label className="field-label text-sm">
              {bn ? form.retailLabelBn : form.retailLabelEn}
              {isRequired(form.showRetail) ? " *" : ""}
              <input
                className="field mt-1"
                type="number"
                min={0}
                step="0.01"
                value={mRetail}
                required={isRequired(form.showRetail)}
                onChange={(e) => setMRetail(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showDealer) ? (
            <label className="field-label text-sm">
              {bn ? form.dealerLabelBn : form.dealerLabelEn}
              {isRequired(form.showDealer) ? " *" : ""}
              <input
                className="field mt-1"
                type="number"
                min={0}
                step="0.01"
                value={mDealer}
                required={isRequired(form.showDealer)}
                onChange={(e) => setMDealer(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showCost) ? (
            <label className="field-label text-sm">
              {bn ? "কস্ট প্রাইস" : "Cost price"}
              {isRequired(form.showCost) ? " *" : ""}
              <input
                className="field mt-1"
                type="number"
                min={0}
                step="0.01"
                value={mCost}
                required={isRequired(form.showCost)}
                onChange={(e) => setMCost(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showOpening) ? (
            <label className="field-label text-sm">
              {bn ? "ওপেনিং স্টক" : "Opening stock"}
              {isRequired(form.showOpening) ? " *" : ""}
              <input
                className="field mt-1"
                type="number"
                min={0}
                step="0.001"
                value={mOpenQty}
                required={isRequired(form.showOpening)}
                onChange={(e) => setMOpenQty(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showLowStock) ? (
            <label className="field-label text-sm">
              {bn ? "লো স্টক অ্যালার্ট" : "Low stock alert"}
              <input
                className="field mt-1"
                type="number"
                min={0}
                value={mLow}
                onChange={(e) => setMLow(e.target.value)}
              />
            </label>
          ) : null}

          {isShown(form.showExpiry) ? (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={mExpiry}
                  onChange={(e) => setMExpiry(e.target.checked)}
                />
                {bn ? "এক্সপায়ারি ট্র্যাক" : "Tracks expiry"}
              </label>
              <label className="field-label text-sm">
                {bn ? "এক্সপায়ারি তারিখ" : "Expiry date"}
                {isRequired(form.showExpiry) ? " *" : ""}
                <input
                  className="field mt-1"
                  type="date"
                  value={mExpiryDate}
                  required={isRequired(form.showExpiry)}
                  onChange={(e) => {
                    setMExpiryDate(e.target.value);
                    if (e.target.value) setMExpiry(true);
                  }}
                />
              </label>
            </>
          ) : null}

          {form.multiHintEn ? (
            <p className="sm:col-span-2 text-xs text-[var(--muted)]">
              {bn ? form.multiHintBn : form.multiHintEn}
            </p>
          ) : null}

          <div className="sm:col-span-2 flex gap-2">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "…" : bn ? "সেভ" : "Save"}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setMode("list")}>
              {bn ? "বাতিল" : "Cancel"}
            </button>
          </div>
        </form>
      ) : null}

      {mode === "photo" && canEdit && form.photoHelpful ? (
        <section className="panel space-y-4 p-4">
          <h2 className="text-sm font-semibold">
            {bn ? "প্যাকেজিং ছবি তুলুন" : "Capture packaging photo"}
          </h2>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void onPickImage(e.target.files?.[0] || null)}
          />
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="preview" className="max-h-48 rounded border border-[var(--line)]" />
          ) : null}
          {scanning ? <p className="text-sm text-[var(--muted)]">Scanning…</p> : null}

          {draft ? (
            <div className="grid gap-3 border-t border-[var(--line)] pt-4 sm:grid-cols-2">
              {draft.matched_id ? (
                <Alert tone="ok">
                  {bn
                    ? `ম্যাচ: ${draft.matched_name}`
                    : `Match: ${draft.matched_name}`}
                </Alert>
              ) : null}
              <label className="field-label text-sm">
                {bn ? "নাম" : "Name"}
                <input
                  className="field mt-1"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label className="field-label text-sm">
                {bn ? "ক্যাটাগরি" : "Category"}
                <input
                  className="field mt-1"
                  list="product-cats-photo"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                />
                <datalist id="product-cats-photo">
                  {allCats.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              {form.attrs.map((a) => (
                <label key={a.key} className="field-label text-sm">
                  {bn ? a.labelBn : a.labelEn}
                  <input
                    className="field mt-1"
                    list={`attr-${a.key}`}
                    value={draft.attrValues[a.key] || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        attrValues: { ...draft.attrValues, [a.key]: e.target.value },
                      })
                    }
                  />
                  {a.options ? (
                    <datalist id={`attr-${a.key}`}>
                      {a.options.map((o) => (
                        <option key={o} value={o} />
                      ))}
                    </datalist>
                  ) : null}
                </label>
              ))}
              {isShown(form.showBarcode) ? (
                <label className="field-label text-sm">
                  Barcode
                  <input
                    className="field mt-1"
                    value={draft.barcode}
                    onChange={(e) => setDraft({ ...draft, barcode: e.target.value })}
                  />
                </label>
              ) : null}
              {isShown(form.showExpiry) ? (
                <label className="field-label text-sm">
                  {bn ? "এক্সপায়ারি" : "Expiry"}
                  <input
                    className="field mt-1"
                    type="date"
                    value={draft.expiry_date}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        expiry_date: e.target.value,
                        tracks_expiry: Boolean(e.target.value) || draft.tracks_expiry,
                      })
                    }
                  />
                </label>
              ) : null}
              {isShown(form.showRetail) ? (
                <label className="field-label text-sm">
                  {bn ? form.retailLabelBn : form.retailLabelEn}
                  <input
                    className="field mt-1"
                    type="number"
                    min={0}
                    step="0.01"
                    value={draft.retail_price}
                    onChange={(e) => setDraft({ ...draft, retail_price: e.target.value })}
                  />
                </label>
              ) : null}
              {isShown(form.showDealer) ? (
                <label className="field-label text-sm">
                  {bn ? form.dealerLabelBn : form.dealerLabelEn}
                  <input
                    className="field mt-1"
                    type="number"
                    min={0}
                    step="0.01"
                    value={draft.dealer_price}
                    onChange={(e) => setDraft({ ...draft, dealer_price: e.target.value })}
                  />
                </label>
              ) : null}
              <div className="sm:col-span-2 flex flex-wrap gap-2">
                {draft.matched_id ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy}
                    onClick={() => void savePhoto(false)}
                  >
                    {bn ? "ম্যাচ আপডেট" : "Update matched"}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => void savePhoto(true)}
                >
                  {bn ? "নতুন সেভ" : "Save as new"}
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {mode === "list" ? (
        <>
          {editProductId && editVariantId ? (
            <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <h2 className="sm:col-span-2 lg:col-span-3 text-sm font-semibold">
                {bn ? "পণ্য এডিট" : "Edit product"}
              </h2>
              <label className="field-label">
                {bn ? "নাম" : "Name"}
                <input className="field mt-1" value={eName} onChange={(e) => setEName(e.target.value)} />
              </label>
              {isShown(form.showBarcode) ? (
                <label className="field-label">
                  Barcode
                  <input
                    className="field mt-1 font-mono"
                    value={eBarcode}
                    onChange={(e) => setEBarcode(e.target.value)}
                  />
                </label>
              ) : null}
              {isShown(form.showRetail) ? (
                <label className="field-label">
                  {bn ? form.retailLabelBn : form.retailLabelEn}
                  <input className="field mt-1" value={eRetail} onChange={(e) => setERetail(e.target.value)} />
                </label>
              ) : null}
              {isShown(form.showDealer) ? (
                <label className="field-label">
                  {bn ? form.dealerLabelBn : form.dealerLabelEn}
                  <input className="field mt-1" value={eDealer} onChange={(e) => setEDealer(e.target.value)} />
                </label>
              ) : null}
              <label className="field-label">
                {bn ? "লো স্টক অ্যালার্ট" : "Low stock alert"}
                <input className="field mt-1" value={eLow} onChange={(e) => setELow(e.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                <button className="btn btn-primary" type="button" disabled={busy || !eName.trim()} onClick={() => void saveEdit()}>
                  {bn ? "সেভ" : "Save"}
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => {
                    setEditProductId(null);
                    setEditVariantId(null);
                  }}
                >
                  {bn ? "বাতিল" : "Cancel"}
                </button>
              </div>
            </section>
          ) : null}

          <div className="panel space-y-3 p-4">
            <div className="filter-row">
              <button
                type="button"
                className="filter-chip"
                data-active={!category}
                onClick={() => pickCategory("")}
              >
                {bn ? "সব" : "All"}
              </button>
              {allCats.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="filter-chip"
                  data-active={category === c}
                  onClick={() => pickCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                void load();
              }}
            >
              <label className="field-label min-w-[220px] flex-1">
                {t("products.nameBarcode")}
                <input
                  className="field mt-1.5"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={bn ? form.namePlaceholderBn : form.namePlaceholderEn}
                />
              </label>
              <label className="flex items-center gap-2 pb-0.5 text-sm">
                <input
                  type="checkbox"
                  checked={onlyLow}
                  onChange={(e) => {
                    setOnlyLow(e.target.checked);
                    void load(q, e.target.checked, category);
                  }}
                />
                {t("products.lowOnly")}
              </label>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? t("products.searching") : t("products.search")}
              </button>
            </form>
          </div>

          <p className="text-sm text-[var(--muted)]">
            {t("products.count", { n: total })}
            {category ? ` · ${category}` : ""}
          </p>

          <div className="panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{bn ? profile.productLabelBn : profile.productLabelEn}</th>
                    <th>
                      {form.variantMode === "attrs"
                        ? bn
                          ? "ভ্যারিয়েন্ট"
                          : "Variant"
                        : t("products.variant")}
                    </th>
                    {isShown(form.showBarcode) ? <th>{t("products.barcode")}</th> : null}
                    <th>{t("products.stock")}</th>
                    {isShown(form.showRetail) ? (
                      <th>{bn ? form.retailLabelBn : form.retailLabelEn}</th>
                    ) : null}
                    {showDealerCol ? (
                      <th>{bn ? form.dealerLabelBn : form.dealerLabelEn}</th>
                    ) : null}
                    {canEdit ? <th></th> : null}
                  </tr>
                </thead>
                <tbody>
                  {items.flatMap((p) =>
                    p.variants.map((v, idx) => {
                      const low = Number(v.current_stock) <= Number(v.low_stock_threshold);
                      return (
                        <tr key={v.id}>
                          <td>
                            <span className="font-medium">{p.name}</span>
                            <div className="text-xs text-[var(--muted)]">
                              {p.category} · {p.unit}
                            </div>
                          </td>
                          <td>{v.name}</td>
                          {isShown(form.showBarcode) ? (
                            <td className="font-mono text-xs">{v.barcode || "—"}</td>
                          ) : null}
                          <td>
                            <strong className={`tabular-nums ${low ? "text-[var(--danger)]" : ""}`}>
                              {v.current_stock}
                            </strong>
                          </td>
                          {isShown(form.showRetail) ? (
                            <td className="tabular-nums">{money(v.retail_price)}</td>
                          ) : null}
                          {showDealerCol ? (
                            <td className="tabular-nums font-semibold">{money(v.dealer_price)}</td>
                          ) : null}
                          {canEdit ? (
                            <td>
                              <div className="flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => startEdit(p, v)}
                                >
                                  {bn ? "এডিট" : "Edit"}
                                </button>
                                {idx === 0 ? (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => {
                                      if (
                                        !window.confirm(
                                          bn
                                            ? `"${p.name}" বন্ধ করতে চান? তালিকা থেকে সরবে।`
                                            : `Deactivate "${p.name}"? It will leave the active list.`,
                                        )
                                      ) {
                                        return;
                                      }
                                      void api
                                        .deactivateProduct(p.id)
                                        .then(() => {
                                          setMsg(bn ? "পণ্য বন্ধ করা হয়েছে" : "Product deactivated");
                                          return load();
                                        })
                                        .catch((e) =>
                                          setError(e instanceof Error ? e.message : "Failed"),
                                        );
                                    }}
                                  >
                                    {bn ? "বন্ধ" : "Off"}
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    }),
                  )}
                  {!loading && items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={
                          4 +
                          (isShown(form.showBarcode) ? 1 : 0) +
                          (isShown(form.showRetail) ? 1 : 0) +
                          (showDealerCol ? 1 : 0) +
                          (canEdit ? 1 : 0)
                        }
                        className="py-10 text-center"
                      >
                        <p className="text-sm text-[var(--muted)]">
                          {bn
                            ? `${profile.productLabelBn} এখনো নেই`
                            : `No ${profile.productLabelEn} yet`}
                        </p>
                        {canEdit ? (
                          <button
                            type="button"
                            className="btn btn-primary mt-3"
                            onClick={() => setMode("manual")}
                          >
                            {bn ? "+ প্রথম পণ্য যোগ করুন" : "+ Add your first product"}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
