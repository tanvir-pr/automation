"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, api, money, monthStartISO, todayISO } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, PageHeader, StatCard } from "@/components/ui";
import type {
  ExpenseCategoryItem,
  ExpenseSummary,
  Product,
  ShopExpense,
} from "@/lib/types";

const REASON_LABELS: Record<string, { en: string; bn: string }> = {
  expired: { en: "Expired", bn: "মেয়াদোত্তীর্ণ" },
  damaged: { en: "Damaged / spoiled", bn: "নষ্ট / ক্ষতিগ্রস্ত" },
  theft: { en: "Theft / missing", bn: "চুরি / হারানো" },
  other: { en: "Other", bn: "অন্যান্য" },
};

export default function CostsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [catItems, setCatItems] = useState<ExpenseCategoryItem[]>([]);
  const [lossReasons, setLossReasons] = useState<string[]>([]);
  const [rows, setRows] = useState<ShopExpense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [filterCat, setFilterCat] = useState("");
  const [fromDate, setFromDate] = useState(monthStartISO());
  const [toDate, setToDate] = useState(todayISO());

  const [category, setCategory] = useState("rent");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [payMethod, setPayMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [newCatEn, setNewCatEn] = useState("");
  const [newCatBn, setNewCatBn] = useState("");

  const [lossVariant, setLossVariant] = useState("");
  const [lossQty, setLossQty] = useState("1");
  const [lossReason, setLossReason] = useState("expired");
  const [lossNote, setLossNote] = useState("");
  const [lossDate, setLossDate] = useState(todayISO());
  const [lossSearch, setLossSearch] = useState("");

  const labelMap = useMemo(() => {
    const m = new Map<string, ExpenseCategoryItem>();
    catItems.forEach((c) => m.set(c.code, c));
    m.set("inventory_loss", {
      code: "inventory_loss",
      label_en: "Product loss (nosto/expiry)",
      label_bn: "পণ্য ক্ষতি (নষ্ট/মেয়াদ)",
      source: "builtin",
    });
    return m;
  }, [catItems]);

  function catLabel(code: string) {
    const c = labelMap.get(code);
    if (!c) return code;
    return bn ? c.label_bn : c.label_en;
  }

  const variants = useMemo(() => {
    const q = lossSearch.trim().toLowerCase();
    return products
      .flatMap((p) =>
        p.variants.map((v) => ({
          id: v.id,
          label: `${p.name} · ${v.name}`,
          stock: Number(v.current_stock || 0),
          search: `${p.name} ${v.name} ${v.barcode || ""}`.toLowerCase(),
        })),
      )
      .filter((v) => !q || v.search.includes(q));
  }, [products, lossSearch]);

  const selectedLoss = variants.find((v) => v.id === lossVariant);

  const load = useCallback(async () => {
    const [cats, list, sum, prod] = await Promise.all([
      api.expenseCategories(),
      api.expenses(fromDate, toDate, filterCat || undefined),
      api.expenseSummary(fromDate, toDate),
      api.products(undefined, undefined, undefined, 500),
    ]);
    setCatItems(cats.items);
    setLossReasons(cats.loss_reasons);
    setRows(list);
    setSummary(sum);
    setProducts(prod.items);
    setCategory((prev) =>
      cats.items.some((c) => c.code === prev) ? prev : cats.items[0]?.code || "misc",
    );
  }, [filterCat, fromDate, toDate]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Failed"));
  }, [load]);

  function resetExpenseForm() {
    setEditingId(null);
    setTitle("");
    setAmount("");
    setNote("");
    setExpenseDate(todayISO());
    setPayMethod("cash");
    if (catItems[0]) setCategory(catItems[0].code);
  }

  async function onSaveExpense(e: FormEvent) {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setError(bn ? "টাকার পরিমাণ ০ এর বেশি হতে হবে" : "Amount must be greater than 0");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const body = {
        category,
        title: title.trim() || catLabel(category),
        amount,
        expense_date: expenseDate,
        payment_method: payMethod,
        note: note.trim() || undefined,
      };
      if (editingId) {
        await api.updateExpense(editingId, body);
        setMsg(bn ? "খরচ আপডেট হয়েছে" : "Expense updated");
      } else {
        await api.createExpense(body);
        setMsg(bn ? "খরচ সেভ হয়েছে" : "Expense saved");
      }
      resetExpenseForm();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(row: ShopExpense) {
    if (row.category === "inventory_loss") return;
    setEditingId(row.id);
    setCategory(row.category);
    setTitle(row.title);
    setAmount(String(row.amount));
    setExpenseDate(row.expense_date);
    setPayMethod(row.payment_method || "cash");
    setNote(row.note || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCatEn.trim() && !newCatBn.trim()) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const created = await api.createExpenseCategory({
        label_en: newCatEn.trim() || newCatBn.trim(),
        label_bn: newCatBn.trim() || newCatEn.trim(),
      });
      setNewCatEn("");
      setNewCatBn("");
      setCategory(created.code);
      setMsg(bn ? `নতুন ক্যাটাগরি: ${created.label_bn}` : `Category added: ${created.label_en}`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add category");
    } finally {
      setBusy(false);
    }
  }

  async function onRemoveCategory(id: string, code: string) {
    if (!confirm(bn ? `"${catLabel(code)}" সরাতে চান?` : `Remove "${catLabel(code)}"?`)) return;
    setBusy(true);
    try {
      await api.deleteExpenseCategory(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Remove failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAddLoss(e: FormEvent) {
    e.preventDefault();
    if (!lossVariant) return;
    const qty = Number(lossQty);
    if (!qty || qty <= 0) {
      setError(bn ? "পরিমাণ ঠিক দিন" : "Enter a valid qty");
      return;
    }
    if (selectedLoss && qty > selectedLoss.stock) {
      setError(
        bn
          ? `স্টকে মাত্র ${selectedLoss.stock} আছে`
          : `Only ${selectedLoss.stock} in stock`,
      );
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.createInventoryLoss({
        variant_id: lossVariant,
        qty: lossQty,
        reason: lossReason,
        expense_date: lossDate,
        note: lossNote.trim() || undefined,
      });
      setMsg(
        bn
          ? "নষ্ট/মেয়াদ ক্ষতি কিনা-দামে খরচে যোগ + স্টক কমেছে"
          : "Loss recorded at cost price + stock reduced",
      );
      setLossQty("1");
      setLossNote("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Loss failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!confirm(bn ? "ডিলিট করবেন?" : "Delete this expense?")) return;
    setBusy(true);
    try {
      await api.deleteExpense(id);
      if (editingId === id) resetExpenseForm();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  const customCats = catItems.filter((c) => c.source === "custom");

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "খরচ ও ক্ষতি" : "Costs & losses"}
        subtitle={
          bn
            ? "ভাড়া/বিদ্যুৎ/বেতন + নিজের ক্যাটাগরি + নষ্ট-মেয়াদোত্তীর্ণ (কিনা দামে)।"
            : "Rent/power/salary + your own categories + spoiled/expired at buy cost."
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={bn ? "পিরিয়ড মোট খরচ" : "Period total"}
          value={money(summary?.total_amount)}
          tone="accent"
          hint={bn ? "নির্বাচিত তারিখের সব" : "All costs in selected dates"}
        />
        <StatCard
          label={bn ? "অপারেটিং খরচ" : "Operating costs"}
          value={money(summary?.operating_amount)}
          hint={bn ? "ভাড়া, বেতন ইত্যাদি" : "Rent, salary, etc."}
        />
        <StatCard
          label={bn ? "পণ্য ক্ষতি (কিনা দাম)" : "Product loss (at cost)"}
          value={money(summary?.loss_amount)}
          tone="warn"
          hint={bn ? "নষ্ট/মেয়াদ" : "Spoiled / expired"}
        />
        <StatCard
          label={bn ? "এন্ট্রি" : "Entries"}
          value={String(rows.length)}
          hint={bn ? "লিস্টে দেখা যাচ্ছে" : "Shown in the list"}
        />
      </section>

      <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="field-label text-sm">
          {bn ? "শুরু" : "From"}
          <input
            className="field mt-1"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </label>
        <label className="field-label text-sm">
          {bn ? "শেষ" : "To"}
          <input
            className="field mt-1"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </label>
        <label className="field-label text-sm sm:col-span-2">
          {bn ? "ক্যাটাগরি ফিল্টার" : "Category filter"}
          <select
            className="field mt-1"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
          >
            <option value="">{bn ? "সব" : "All"}</option>
            {catItems.map((c) => (
              <option key={c.code} value={c.code}>
                {bn ? c.label_bn : c.label_en}
              </option>
            ))}
            <option value="inventory_loss">{catLabel("inventory_loss")}</option>
          </select>
        </label>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(e) => void onSaveExpense(e)} className="panel grid gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {editingId
                ? bn
                  ? "খরচ এডিট"
                  : "Edit expense"
                : bn
                  ? "দোকানের খরচ যোগ"
                  : "Add shop cost"}
            </h2>
            {editingId ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetExpenseForm}>
                {bn ? "বাতিল" : "Cancel"}
              </button>
            ) : null}
          </div>
          <label className="field-label text-sm">
            {bn ? "ক্যাটাগরি" : "Category"}
            <select
              className="field mt-1"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              {catItems.map((c) => (
                <option key={c.code} value={c.code}>
                  {bn ? c.label_bn : c.label_en}
                  {c.source === "custom" ? (bn ? " · কাস্টম" : " · custom") : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label text-sm">
            {bn ? "শিরোনাম" : "Title"}
            <input
              className="field mt-1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={bn ? "যেমন: মার্চ ভাড়া" : "e.g. March rent"}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="field-label text-sm">
              {bn ? "টাকা *" : "Amount *"}
              <input
                className="field mt-1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                inputMode="decimal"
                min="0.01"
                step="0.01"
              />
            </label>
            <label className="field-label text-sm">
              {bn ? "তারিখ" : "Date"}
              <input
                className="field mt-1"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="field-label text-sm">
            {bn ? "পেমেন্ট" : "Payment"}
            <select className="field mt-1" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="bank">Bank</option>
            </select>
          </label>
          <label className="field-label text-sm">
            {bn ? "নোট" : "Note"}
            <input className="field mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? "…" : editingId ? (bn ? "আপডেট" : "Update") : bn ? "খরচ সেভ" : "Save cost"}
          </button>
        </form>

        <div className="space-y-4">
          <form onSubmit={(e) => void onAddCategory(e)} className="panel grid gap-3 p-4">
            <h2 className="text-sm font-semibold">
              {bn ? "নতুন খরচ ক্যাটাগরি" : "Add cost category"}
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {bn
                ? "লিস্টে না থাকলে এখানে যোগ করুন — পরে খরচ সেভ করার সময় সিলেক্ট করতে পারবেন।"
                : "Missing from the list? Add it here, then pick it when saving a cost."}
            </p>
            <label className="field-label text-sm">
              {bn ? "নাম (ইংরেজি)" : "Name (English)"}
              <input
                className="field mt-1"
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                placeholder="e.g. Shop cleaning"
              />
            </label>
            <label className="field-label text-sm">
              {bn ? "নাম (বাংলা)" : "Name (Bangla)"}
              <input
                className="field mt-1"
                value={newCatBn}
                onChange={(e) => setNewCatBn(e.target.value)}
                placeholder="যেমন: দোকান পরিষ্কার"
              />
            </label>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || (!newCatEn.trim() && !newCatBn.trim())}
            >
              {bn ? "ক্যাটাগরি যোগ" : "Add category"}
            </button>
            {customCats.length > 0 ? (
              <ul className="space-y-2 border-t border-[var(--border)] pt-3 text-sm">
                {customCats.map((c) => (
                  <li key={c.code} className="flex items-center justify-between gap-2">
                    <span>
                      {bn ? c.label_bn : c.label_en}{" "}
                      <span className="text-xs text-[var(--muted)]">({c.code})</span>
                    </span>
                    {c.id ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => void onRemoveCategory(c.id!, c.code)}
                      >
                        {bn ? "সরান" : "Remove"}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>

          <form onSubmit={(e) => void onAddLoss(e)} className="panel grid gap-3 p-4">
            <h2 className="text-sm font-semibold">
              {bn ? "পণ্য নষ্ট / মেয়াদোত্তীর্ণ" : "Spoiled / expired stock"}
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {bn
                ? "স্টক কমে যাবে এবং ক্ষতির টাকা কিনা (cost) দামে খরচে যোগ হবে।"
                : "Stock goes down; loss amount uses buy (cost) price."}
            </p>
            <label className="field-label text-sm">
              {bn ? "খুঁজুন" : "Search"}
              <input
                className="field mt-1"
                value={lossSearch}
                onChange={(e) => setLossSearch(e.target.value)}
                placeholder={bn ? "নাম / বারকোড" : "Name / barcode"}
              />
            </label>
            <label className="field-label text-sm">
              {bn ? "পণ্য" : "Product"}
              <select
                className="field mt-1"
                value={lossVariant}
                onChange={(e) => setLossVariant(e.target.value)}
                required
              >
                <option value="">{bn ? "সিলেক্ট…" : "Select…"}</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} · {bn ? "স্টক" : "stock"} {v.stock}
                  </option>
                ))}
              </select>
            </label>
            {selectedLoss ? (
              <p className="text-xs text-[var(--muted)]">
                {bn ? "বর্তমান স্টক:" : "Current stock:"}{" "}
                <strong className="text-[var(--ink)]">{selectedLoss.stock}</strong>
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <label className="field-label text-sm">
                Qty
                <input
                  className="field mt-1"
                  value={lossQty}
                  onChange={(e) => setLossQty(e.target.value)}
                  required
                />
              </label>
              <label className="field-label text-sm">
                {bn ? "কারণ" : "Reason"}
                <select
                  className="field mt-1"
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                >
                  {lossReasons.map((r) => (
                    <option key={r} value={r}>
                      {bn ? REASON_LABELS[r]?.bn || r : REASON_LABELS[r]?.en || r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label text-sm">
              {bn ? "তারিখ" : "Date"}
              <input
                className="field mt-1"
                type="date"
                value={lossDate}
                onChange={(e) => setLossDate(e.target.value)}
                required
              />
            </label>
            <label className="field-label text-sm">
              {bn ? "নোট" : "Note"}
              <input className="field mt-1" value={lossNote} onChange={(e) => setLossNote(e.target.value)} />
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy || !lossVariant}>
              {busy ? "…" : bn ? "ক্ষতি রেকর্ড" : "Record loss"}
            </button>
          </form>
        </div>
      </div>

      {summary && summary.by_category.length > 0 ? (
        <section className="panel p-4">
          <h2 className="text-sm font-semibold">{bn ? "ক্যাটাগরি অনুযায়ী" : "By category"}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {summary.by_category.map((c) => (
              <li
                key={c.category}
                className="flex items-center justify-between border-t border-[var(--border)] pt-2"
              >
                <span>
                  {catLabel(c.category)}{" "}
                  <span className="text-xs text-[var(--muted)]">({c.count})</span>
                </span>
                <span className="font-semibold">{money(c.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel overflow-x-auto p-3">
        <h2 className="px-2 pt-2 text-xl">{bn ? "এন্ট্রি তালিকা" : "Entries"}</h2>
        <table className="table">
          <thead>
            <tr>
              <th>{bn ? "তারিখ" : "Date"}</th>
              <th>{bn ? "ক্যাটাগরি" : "Category"}</th>
              <th>{bn ? "বিবরণ" : "Detail"}</th>
              <th>{bn ? "টাকা" : "Amount"}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.expense_date}</td>
                <td>{catLabel(r.category)}</td>
                <td>
                  <p>{r.title}</p>
                  {r.qty ? (
                    <p className="text-xs text-[var(--muted)]">
                      qty {r.qty} · unit cost {money(r.unit_cost || "0")}
                      {r.reason ? ` · ${r.reason}` : ""}
                    </p>
                  ) : null}
                </td>
                <td className="font-semibold">{money(r.amount)}</td>
                <td className="space-x-1 whitespace-nowrap">
                  {r.category !== "inventory_loss" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => startEdit(r)}
                      >
                        {bn ? "এডিট" : "Edit"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => void onDelete(r.id)}
                      >
                        {bn ? "ডিলিট" : "Delete"}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[var(--muted)]">{bn ? "লকড" : "Locked"}</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-[var(--muted)]">
                  {bn ? "এই তারিখে কোনো খরচ নেই" : "No expenses in this date range"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
