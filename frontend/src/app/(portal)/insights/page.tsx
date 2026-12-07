"use client";

import { useEffect, useState } from "react";
import { api, money, monthStartISO, todayISO } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader, StatCard } from "@/components/ui";
import type {
  Branch,
  ExpenseSummary,
  ExpiringItem,
  LowStockItem,
  SalesSummary,
} from "@/lib/types";

export default function InsightsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [fromDate, setFromDate] = useState(monthStartISO());
  const [toDate, setToDate] = useState(todayISO());
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [expenses, setExpenses] = useState<ExpenseSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [reorder, setReorder] = useState<Record<string, unknown>[]>([]);
  const [seasonal, setSeasonal] = useState<Record<string, unknown>[]>([]);
  const [season, setSeason] = useState("winter_start");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchName, setBranchName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadCore(from = fromDate, to = toDate) {
    setBusy(true);
    setError("");
    try {
      const [s, e, l, x, b] = await Promise.all([
        api.salesSummary(from, to),
        api.expenseSummary(from, to),
        api.lowStock(),
        api.expiring(30),
        api.branches(),
      ]);
      setSummary(s);
      setExpenses(e);
      setLow(l);
      setExpiring(x);
      setBranches(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadCore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sales = Number(summary?.total_sales || 0);
  const profit = Number(summary?.estimated_profit || 0);
  const opsCost = Number(expenses?.operating_amount || 0);
  const lossCost = Number(expenses?.loss_amount || 0);
  const net = profit - opsCost - lossCost;

  async function createBranch() {
    if (!branchName.trim()) return;
    setError("");
    try {
      await api.createBranch({
        name: branchName.trim(),
        code: branchCode.trim() || null,
      });
      setBranchName("");
      setBranchCode("");
      setMsg(bn ? "ব্রাঞ্চ যোগ হয়েছে" : "Branch added");
      setBranches(await api.branches());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  function exportSummaryCsv() {
    if (!summary) return;
    const rows = [
      ["from", "to", "bills", "sales", "discount", "cash", "bkash", "nagad", "credit", "est_profit", "ops_cost", "loss_cost", "net_after_costs"],
      [
        summary.from_date,
        summary.to_date,
        String(summary.bill_count),
        summary.total_sales,
        summary.total_discount,
        summary.cash,
        summary.bkash,
        summary.nagad,
        summary.credit,
        summary.estimated_profit,
        expenses?.operating_amount || "0",
        expenses?.loss_amount || "0",
        String(net.toFixed(2)),
      ],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insights-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "ইনসাইট / লাভ" : "Insights / profit"}
        subtitle={
          bn
            ? "তারিখ রেঞ্জে বিক্রি, আনুমানিক লাভ, খরচ, স্টক অ্যালার্ট — প্রতিযোগীদের মতো এক জায়গায়।"
            : "Date-range sales, estimated profit, costs, stock alerts — owner view in one place."
        }
        actions={
          <button className="btn btn-ghost" type="button" disabled={!summary} onClick={exportSummaryCsv}>
            {bn ? "CSV" : "Export CSV"}
          </button>
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel toolbar flex flex-wrap items-end gap-3 p-4">
        <label className="field-label">
          {bn ? "থেকে" : "From"}
          <input className="field mt-1" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="field-label">
          {bn ? "পর্যন্ত" : "To"}
          <input className="field mt-1" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void loadCore()}>
          {busy ? "…" : bn ? "রিপোর্ট" : "Run report"}
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={bn ? "বিক্রি" : "Sales"} value={money(sales)} />
        <StatCard label={bn ? "আনুমানিক লাভ (COGS বাদে)" : "Est. profit (after COGS)"} value={money(profit)} />
        <StatCard label={bn ? "অপারেটিং খরচ" : "Operating costs"} value={money(opsCost)} />
        <StatCard label={bn ? "নেট (খরচ/ক্ষতি বাদে)" : "Net after costs/loss"} value={money(net)} />
      </section>

      {summary ? (
        <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 text-sm">
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "বিল" : "Bills"}</p>
            <p className="font-semibold tabular-nums">{summary.bill_count}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Cash</p>
            <p className="font-semibold tabular-nums">{money(summary.cash)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">bKash</p>
            <p className="font-semibold tabular-nums">{money(summary.bkash)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Nagad</p>
            <p className="font-semibold tabular-nums">{money(summary.nagad)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "বাকি" : "Credit"}</p>
            <p className="font-semibold tabular-nums">{money(summary.credit)}</p>
          </div>
        </section>
      ) : null}

      {summary?.by_staff?.length ? (
        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="text-sm font-semibold">{bn ? "স্টাফ অনুযায়ী" : "By staff"}</h2>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>{bn ? "নাম" : "Name"}</th>
                <th>{bn ? "বিল" : "Bills"}</th>
                <th>{bn ? "মোট" : "Total"}</th>
              </tr>
            </thead>
            <tbody>
              {summary.by_staff.map((row) => (
                <tr key={row.user_id}>
                  <td>{row.name}</td>
                  <td>{row.bill_count}</td>
                  <td className="tabular-nums font-semibold">{money(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4 space-y-2">
          <h2 className="text-sm font-semibold">
            {bn ? `লো স্টক (${low.length})` : `Low stock (${low.length})`}
          </h2>
          <ul className="max-h-48 space-y-1 overflow-auto text-sm">
            {low.slice(0, 20).map((r) => (
              <li key={r.variant_id} className="list-row py-1.5">
                <span>
                  {r.product_name} · {r.variant_name}
                </span>
                <span className="tabular-nums text-[var(--danger)]">{r.current_stock}</span>
              </li>
            ))}
            {!low.length ? <li className="text-[var(--muted)]">{bn ? "সব ঠিক আছে" : "All good"}</li> : null}
          </ul>
        </div>
        <div className="panel p-4 space-y-2">
          <h2 className="text-sm font-semibold">
            {bn ? `৩০ দিনে মেয়াদ (${expiring.length})` : `Expiring in 30d (${expiring.length})`}
          </h2>
          <ul className="max-h-48 space-y-1 overflow-auto text-sm">
            {expiring.slice(0, 20).map((r) => (
              <li key={r.batch_id} className="list-row py-1.5">
                <span>
                  {r.product_name} · {r.variant_name}
                </span>
                <span className="tabular-nums text-[var(--warn)]">{r.expiry_date}</span>
              </li>
            ))}
            {!expiring.length ? (
              <li className="text-[var(--muted)]">{bn ? "মেয়াদ চাপ নেই" : "No near-expiry"}</li>
            ) : null}
          </ul>
        </div>
      </section>

      <section className="panel space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{bn ? "রিঅর্ডার সাজেশন" : "Reorder suggestions"}</h2>
          <div className="flex gap-2">
            <button
              className="btn btn-primary btn-sm"
              type="button"
              onClick={() =>
                void api
                  .reorder(14)
                  .then((d) => setReorder(d.suggestions || []))
                  .catch((e) => setError(e.message))
              }
            >
              {bn ? "লোড" : "Load"}
            </button>
            {reorder.length ? (
              <a className="btn btn-ghost btn-sm" href="/purchases">
                {bn ? "কেনায় যান →" : "Open Purchases →"}
              </a>
            ) : null}
          </div>
        </div>
        <ul className="space-y-2 text-sm">
          {reorder.map((r, i) => (
            <li key={i} className="border-b border-[var(--line)] py-2">
              {String(r.product || r.variant || "item")} · suggest {String(r.suggested_qty)} (avg{" "}
              {String(r.avg_daily)})
            </li>
          ))}
          {!reorder.length ? <li className="opacity-60">{bn ? "লোড চাপুন" : "Press load"}</li> : null}
        </ul>
        {reorder.length ? (
          <p className="text-xs text-[var(--muted)]">
            {bn
              ? "Purchases পেজে OCR/ম্যানুয়াল দিয়ে এই তালিকা কেনায় নিন — কেনা অটো হয় না।"
              : "Take this list to Purchases (OCR/manual) — buying is never automatic."}
          </p>
        ) : null}
      </section>

      <section className="panel space-y-3 p-5">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            {bn ? "মৌসুম" : "Season"}
            <select className="field mt-1" value={season} onChange={(e) => setSeason(e.target.value)}>
              <option value="winter_start">Winter start</option>
              <option value="winter_end">Winter end</option>
              <option value="summer_start">Summer start</option>
              <option value="summer_end">Summer end</option>
            </select>
          </label>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() =>
              void api
                .seasonal(season)
                .then((d) => setSeasonal(d.items || []))
                .catch((e) => setError(e.message))
            }
          >
            {bn ? "মৌসুমি টপ" : "Seasonal top"}
          </button>
        </div>
        <ul className="space-y-2 text-sm">
          {seasonal.map((r, i) => (
            <li key={i} className="border-b border-[var(--line)] py-2">
              {String(r.product)} · {String(r.variant)} · qty {String(r.qty_sold)}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "ব্রাঞ্চ" : "Branches"}</h2>
        <div className="flex flex-wrap gap-2">
          <input
            className="field min-w-[160px] flex-1"
            placeholder={bn ? "ব্রাঞ্চ নাম" : "Branch name"}
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
          />
          <input
            className="field w-28"
            placeholder="Code"
            value={branchCode}
            onChange={(e) => setBranchCode(e.target.value)}
          />
          <button className="btn btn-primary" type="button" disabled={!branchName.trim()} onClick={() => void createBranch()}>
            {bn ? "যোগ" : "Add"}
          </button>
        </div>
        {!branches.length ? (
          <EmptyState title={bn ? "এখনো ব্রাঞ্চ নেই" : "No branches yet"} />
        ) : (
          <ul className="text-sm">
            {branches.map((b) => (
              <li key={b.id} className="border-b border-[var(--line)] py-2">
                {b.name} {b.code ? `(${b.code})` : ""}
                {!b.is_active ? (bn ? " · বন্ধ" : " · off") : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
