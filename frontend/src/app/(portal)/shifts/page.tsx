"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, PageHeader, StatCard } from "@/components/ui";
import type { Shift, ShiftSummary, ShiftsToday } from "@/lib/types";

export default function ShiftsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [shift, setShift] = useState<Shift | null>(null);
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [today, setToday] = useState<ShiftsToday | null>(null);
  const [opening, setOpening] = useState("");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [open, roster] = await Promise.all([api.myOpenShift(), api.shiftsToday()]);
    setShift(open);
    setToday(roster);
    if (open) {
      const s = await api.shiftSummary(open.id);
      setSummary(s);
    } else {
      setSummary(null);
      setCounted("");
    }
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!shift) return;
    const id = window.setInterval(() => {
      void api
        .shiftSummary(shift.id)
        .then(setSummary)
        .catch(() => undefined);
      void api.shiftsToday().then(setToday).catch(() => undefined);
    }, 20000);
    return () => window.clearInterval(id);
  }, [shift]);

  async function openShift() {
    setError("");
    setMsg("");
    if (opening.trim() === "" || Number.isNaN(Number(opening))) {
      setError(bn ? "শুরুর ক্যাশ লিখুন (৳)" : "Enter opening cash (৳)");
      return;
    }
    setBusy(true);
    try {
      await api.openShift(opening);
      setMsg(bn ? "শিফট খোলা হয়েছে — এখন POS এ বিক্রি করুন" : "Shift opened — sell on POS now");
      setOpening("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function closeShift() {
    if (!shift) return;
    setError("");
    setMsg("");
    if (counted.trim() === "" || Number.isNaN(Number(counted))) {
      setError(bn ? "ক্লোজ করতে গণনা করা ক্যাশ লিখুন" : "Enter counted cash to close");
      return;
    }
    setBusy(true);
    try {
      await api.closeShift(shift.id, counted, note.trim() || "portal close");
      setMsg(bn ? "শিফট ক্লোজ হয়েছে" : "Shift closed");
      setCounted("");
      setNote("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const currentCash = Number(summary?.current_cash ?? summary?.expected_cash ?? 0);
  const variance =
    counted.trim() === "" || !summary ? null : Number(counted) - currentCash;

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "শিফট ও ক্যাশ" : "Shifts & cash"}
        subtitle={
          bn
            ? "শিফট খুলতে শুরুর ক্যাশ দিন · চলতি ক্যাশ দেখুন · ক্লোজে গণনা লিখে বন্ধ করুন।"
            : "Open with starting cash · watch live drawer · close with counted cash."
        }
        actions={
          <Link href="/pos" className="btn btn-ghost">
            {bn ? "POS এ যান" : "Go to POS"}
          </Link>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label={bn ? "আজ খোলা" : "Open now"}
          value={String(today?.open_count ?? "—")}
        />
        <StatCard
          label={bn ? "আজ বন্ধ" : "Closed today"}
          value={String(today?.closed_count ?? "—")}
        />
        <StatCard
          label={bn ? "আমার ড্রয়ার" : "My drawer"}
          value={shift ? money(currentCash) : bn ? "বন্ধ" : "Closed"}
        />
      </section>

      {!shift ? (
        <section className="panel space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold">{bn ? "শিফট খুলুন" : "Open your shift"}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn
                ? "কাউন্টারে এখন যে ক্যাশ আছে সেটাই লিখুন। পরে সব ক্যাশ সেল এর সাথে যোগ হবে।"
                : "Enter the cash already in the drawer. Cash sales will add on top."}
            </p>
          </div>
          <label className="field-label">
            {bn ? "শুরুর ক্যাশ (৳) *" : "Opening cash (৳) *"}
            <input
              className="field mt-1.5 text-lg font-semibold tabular-nums"
              inputMode="decimal"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              placeholder="0"
              autoFocus
            />
          </label>
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy}
            onClick={() => void openShift()}
          >
            {busy ? (bn ? "খুলছে…" : "Opening…") : bn ? "শিফট শুরু" : "Start shift"}
          </button>
        </section>
      ) : (
        <section className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                {bn ? "আপনার শিফট চলছে" : "Your shift is open"}
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {bn ? "শুরু" : "Opened"}: {new Date(shift.opened_at).toLocaleString()}
                {shift.user_name ? ` · ${shift.user_name}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void load().catch((e) => setError(e.message))}
              >
                {bn ? "রিফ্রেশ" : "Refresh"}
              </button>
              {summary ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
                  {bn ? "Z রিপোর্ট প্রিন্ট" : "Print Z-report"}
                </button>
              ) : null}
            </div>
          </div>

          {summary ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--muted)]">{bn ? "শুরুর ক্যাশ" : "Opening"}</p>
                <p className="stat-value text-xl">{money(summary.opening_cash)}</p>
              </div>
              <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--muted)]">{bn ? "ক্যাশ সেল" : "Cash sales"}</p>
                <p className="stat-value text-xl">{money(summary.cash_sales)}</p>
              </div>
              <div
                className="rounded-[14px] border p-3 sm:col-span-2"
                style={{
                  borderColor: "color-mix(in srgb, var(--shop-accent, var(--accent)) 40%, var(--line))",
                  background:
                    "color-mix(in srgb, var(--shop-accent, var(--accent)) 10%, transparent)",
                }}
              >
                <p className="text-xs font-semibold text-[var(--muted)]">
                  {bn ? "এখন ড্রয়ারে থাকা উচিত (চলতি ক্যাশ)" : "Current cash (should be in drawer)"}
                </p>
                <p className="stat-value text-2xl">
                  {money(summary.current_cash ?? summary.expected_cash)}
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {bn ? "শুরু +" : "Opening +"} {bn ? "ক্যাশ সেল" : "cash sales"} · {bn ? "বিল" : "bills"}{" "}
                  {summary.bill_count}
                </p>
              </div>
            </div>
          ) : null}

          {summary ? (
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              <li>bKash: {money(summary.bkash_sales)}</li>
              <li>Nagad: {money(summary.nagad_sales)}</li>
              <li>
                {bn ? "ব্যাংক" : "Bank"}: {money(summary.bank_sales || "0")}
              </li>
              <li>
                {bn ? "বাকি" : "Credit"}: {money(summary.credit_sales)}
              </li>
              <li>
                {bn ? "ডিসকাউন্ট" : "Discount"}: {money(summary.bill_discount || "0")}
              </li>
            </ul>
          ) : null}

          <div className="rounded-[14px] border border-dashed border-[var(--line)] p-4">
            <h3 className="text-sm font-semibold">{bn ? "শিফট ক্লোজ (Z)" : "Close shift (Z)"}</h3>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn
                ? "ড্রয়ার গুনে যে ক্যাশ পেয়েছেন সেটা লিখুন। সিস্টেম প্রত্যাশিত টাকার সাথে মিলিয়ে দেখাবে।"
                : "Count the drawer and enter what you have. System compares with expected cash."}
            </p>
            <label className="field-label mt-3 block">
              {bn ? "গণনা করা ক্যাশ (৳) *" : "Counted cash (৳) *"}
              <input
                className="field mt-1.5 text-lg font-semibold tabular-nums"
                inputMode="decimal"
                value={counted}
                onChange={(e) => setCounted(e.target.value)}
                placeholder={bn ? "নিজে গুনে লিখুন" : "Count and type"}
              />
            </label>
            <label className="field-label mt-3 block">
              {bn ? "নোট (ঐচ্ছিক)" : "Note (optional)"}
              <input
                className="field mt-1.5"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={bn ? "যেমন: ছোট নোট" : "e.g. short note"}
              />
            </label>
            {variance != null ? (
              <p className="mt-2 text-sm">
                {bn ? "পার্থক্য" : "Variance"}:{" "}
                <strong className={variance === 0 ? "text-[var(--ok)]" : "text-[var(--danger)]"}>
                  {money(variance)}
                </strong>
                <span className="text-[var(--muted)]">
                  {" "}
                  ({bn ? "প্রত্যাশিত" : "expected"} {money(currentCash)})
                </span>
              </p>
            ) : null}
            <button
              className="btn btn-primary mt-3"
              type="button"
              disabled={busy}
              onClick={() => void closeShift()}
            >
              {busy ? (bn ? "বন্ধ হচ্ছে…" : "Closing…") : bn ? "ক্যাশ দিয়ে ক্লোজ" : "Close with counted cash"}
            </button>
          </div>
        </section>
      )}

      {shift && summary ? (
        <section className="print-receipt panel space-y-2 p-5 text-sm" aria-label="Z report">
          <div className="no-print mb-2 flex justify-between">
            <h2 className="text-sm font-semibold">{bn ? "Z রিপোর্ট" : "Z-report"}</h2>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => window.print()}>
              {bn ? "প্রিন্ট" : "Print"}
            </button>
          </div>
          <p className="text-center text-base font-bold">{bn ? "শিফট Z রিপোর্ট" : "Shift Z-report"}</p>
          <p className="text-center text-xs text-[var(--muted)]">
            {shift.user_name || "—"} · {new Date(shift.opened_at).toLocaleString()}
            {shift.closed_at ? ` → ${new Date(shift.closed_at).toLocaleString()}` : ""}
          </p>
          <hr className="border-dashed border-[var(--line)]" />
          <ul className="space-y-1">
            <li className="flex justify-between">
              <span>{bn ? "শুরুর ক্যাশ" : "Opening cash"}</span>
              <span className="tabular-nums">{money(summary.opening_cash)}</span>
            </li>
            <li className="flex justify-between">
              <span>{bn ? "ক্যাশ সেল" : "Cash sales"}</span>
              <span className="tabular-nums">{money(summary.cash_sales)}</span>
            </li>
            <li className="flex justify-between">
              <span>bKash</span>
              <span className="tabular-nums">{money(summary.bkash_sales)}</span>
            </li>
            <li className="flex justify-between">
              <span>Nagad</span>
              <span className="tabular-nums">{money(summary.nagad_sales)}</span>
            </li>
            <li className="flex justify-between">
              <span>{bn ? "ব্যাংক" : "Bank"}</span>
              <span className="tabular-nums">{money(summary.bank_sales || "0")}</span>
            </li>
            <li className="flex justify-between">
              <span>{bn ? "বাকি" : "Credit"}</span>
              <span className="tabular-nums">{money(summary.credit_sales)}</span>
            </li>
            <li className="flex justify-between font-semibold">
              <span>{bn ? "প্রত্যাশিত ক্যাশ" : "Expected cash"}</span>
              <span className="tabular-nums">{money(summary.current_cash ?? summary.expected_cash)}</span>
            </li>
            <li className="flex justify-between">
              <span>{bn ? "বিল সংখ্যা" : "Bills"}</span>
              <span className="tabular-nums">{summary.bill_count}</span>
            </li>
          </ul>
        </section>
      ) : null}

      <section className="panel overflow-hidden no-print">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="text-sm font-semibold">
            {bn ? "আজ কে কে শিফটে ছিল" : "Who was on shift today"}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {today?.date
              ? bn
                ? `তারিখ ${today.date}`
                : `Date ${today.date}`
              : bn
                ? "আজকের রোস্টার"
                : "Today's roster"}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{bn ? "স্টাফ" : "Staff"}</th>
                <th>{bn ? "স্ট্যাটাস" : "Status"}</th>
                <th>{bn ? "শুরু" : "Opened"}</th>
                <th>{bn ? "শুরুর ক্যাশ" : "Opening"}</th>
                <th>{bn ? "চলতি / প্রত্যাশিত" : "Current / expected"}</th>
                <th>{bn ? "গণনা / পার্থক্য" : "Counted / variance"}</th>
                <th>{bn ? "বিল" : "Bills"}</th>
              </tr>
            </thead>
            <tbody>
              {(today?.shifts || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-[var(--muted)]">
                    {bn ? "আজ এখনো কেউ শিফট খোলেনি" : "No shifts opened today yet"}
                  </td>
                </tr>
              ) : (
                today?.shifts.map((row) => (
                  <tr key={row.id}>
                    <td className="font-medium">{row.user_name}</td>
                    <td>
                      <span
                        className={`badge ${row.is_open ? "badge-ok" : "badge-muted"}`}
                      >
                        {row.is_open ? (bn ? "চলছে" : "Open") : bn ? "বন্ধ" : "Closed"}
                      </span>
                    </td>
                    <td className="text-xs tabular-nums">
                      {new Date(row.opened_at).toLocaleTimeString()}
                      {row.closed_at
                        ? ` → ${new Date(row.closed_at).toLocaleTimeString()}`
                        : ""}
                    </td>
                    <td className="tabular-nums">{money(row.opening_cash)}</td>
                    <td className="tabular-nums font-semibold">{money(row.current_cash)}</td>
                    <td className="tabular-nums">
                      {row.counted_cash != null ? money(row.counted_cash) : "—"}
                      {row.difference != null ? (
                        <span
                          className={
                            Number(row.difference) === 0
                              ? "ml-1 text-[var(--ok)]"
                              : "ml-1 text-[var(--danger)]"
                          }
                        >
                          ({money(row.difference)})
                        </span>
                      ) : null}
                    </td>
                    <td className="tabular-nums">{row.bill_count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
