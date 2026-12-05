"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, money, monthStartISO, todayISO } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader, StatCard } from "@/components/ui";
import type {
  Branch,
  ExpenseSummary,
  ExpiringItem,
  InsightsAnalytics,
  LowStockItem,
  SalesSummary,
} from "@/lib/types";

const CHART_COLORS = [
  "var(--accent)",
  "#0EA5E9",
  "#F59E0B",
  "#10B981",
  "#EF4444",
  "#6366F1",
  "#EC4899",
  "#14B8A6",
];

function n(v: string | number | undefined | null) {
  return Number(v || 0);
}

function ChartPanel({
  title,
  subtitle,
  children,
  empty,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  return (
    <section className="panel space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {subtitle ? <p className="text-xs text-[var(--muted)]">{subtitle}</p> : null}
      </div>
      {empty ? (
        <EmptyState title="—" detail={subtitle} />
      ) : (
        <div className="h-[260px] w-full">{children}</div>
      )}
    </section>
  );
}

export default function InsightsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [fromDate, setFromDate] = useState(monthStartISO());
  const [toDate, setToDate] = useState(todayISO());
  const [grain, setGrain] = useState<"auto" | "day" | "month">("auto");
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [analytics, setAnalytics] = useState<InsightsAnalytics | null>(null);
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
  const [rawTab, setRawTab] = useState<"trend" | "weekday" | "payment" | "invest">("trend");
  const [showRaw, setShowRaw] = useState(true);

  async function loadCore(from = fromDate, to = toDate, g = grain) {
    setBusy(true);
    setError("");
    try {
      const [s, a, e, l, x, b] = await Promise.all([
        api.salesSummary(from, to),
        api.insightsAnalytics(from, to, g),
        api.expenseSummary(from, to),
        api.lowStock(),
        api.expiring(30),
        api.branches(),
      ]);
      setSummary(s);
      setAnalytics(a);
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

  const sales = n(summary?.total_sales);
  const profit = n(summary?.estimated_profit);
  const opsCost = n(expenses?.operating_amount);
  const lossCost = n(expenses?.loss_amount);
  const net = profit - opsCost - lossCost;
  const iv = analytics?.invest_vs_profit;

  const trendData = useMemo(
    () =>
      (analytics?.trend || []).map((t) => ({
        period: t.period,
        sales: n(t.sales),
        profit: n(t.profit),
        purchases: n(t.purchases),
        costs: n(t.costs),
        bills: t.bill_count,
      })),
    [analytics],
  );

  const categoryData = useMemo(
    () =>
      (analytics?.by_category || []).map((c) => ({
        name: c.category,
        revenue: n(c.revenue),
        profit: n(c.est_profit),
        qty: n(c.qty_sold),
        share: n(c.share_pct),
      })),
    [analytics],
  );

  const bestsellerBars = useMemo(
    () =>
      (analytics?.bestsellers || []).slice(0, 10).map((b) => ({
        name:
          b.variant_name && b.variant_name !== "Default"
            ? `${b.product_name} · ${b.variant_name}`
            : b.product_name,
        revenue: n(b.revenue),
        qty: n(b.qty_sold),
        profit: n(b.est_profit),
      })),
    [analytics],
  );

  const paymentData = useMemo(
    () =>
      (analytics?.payment_mix || []).map((p) => ({
        name: p.name,
        value: n(p.amount),
      })),
    [analytics],
  );

  const weekdayData = useMemo(() => {
    const labelsBn = ["সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি", "রবি"];
    return (analytics?.by_weekday || []).map((w) => ({
      name: bn ? labelsBn[w.weekday] || w.label : w.label,
      sales: n(w.sales),
      bills: w.bill_count,
    }));
  }, [analytics, bn]);

  const investBars = useMemo(() => {
    if (!iv) return [];
    return [
      { name: bn ? "স্টক (কস্ট)" : "Stock cost", value: n(iv.stock_at_cost) },
      { name: bn ? "কেনা (পিরিয়ড)" : "Purchases", value: n(iv.purchases_in_period) },
      { name: bn ? "বিক্রি" : "Sales", value: n(iv.sales) },
      { name: bn ? "গ্রস লাভ" : "Gross profit", value: n(iv.gross_profit) },
      { name: bn ? "খরচ" : "Ops cost", value: n(iv.operating_costs) },
      { name: bn ? "ক্ষতি" : "Loss", value: n(iv.inventory_loss) },
      { name: bn ? "নেট" : "Net", value: n(iv.net_profit) },
    ];
  }, [iv, bn]);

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

  const sellHealth = useMemo(() => {
    const days = Math.max(1, Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86400000) + 1);
    const bills = summary?.bill_count || 0;
    const avgBill = bills > 0 ? sales / bills : 0;
    const avgDay = sales / days;
    const best = [...trendData].sort((a, b) => b.sales - a.sales)[0];
    const worst = [...trendData].filter((t) => t.sales > 0).sort((a, b) => a.sales - b.sales)[0];
    const last = trendData[trendData.length - 1];
    const prev = trendData[trendData.length - 2];
    let changePct: number | null = null;
    if (last && prev && prev.sales > 0) {
      changePct = ((last.sales - prev.sales) / prev.sales) * 100;
    }
    return { days, bills, avgBill, avgDay, best, worst, last, prev, changePct };
  }, [fromDate, toDate, summary, sales, trendData]);

  function exportSummaryCsv() {
    if (!summary) return;
    const lines: string[][] = [
      ["# summary"],
      [
        "from",
        "to",
        "bills",
        "sales",
        "discount",
        "cash",
        "bkash",
        "nagad",
        "credit",
        "est_profit",
        "ops_cost",
        "loss_cost",
        "net_after_costs",
        "stock_at_cost",
        "purchases",
        "roi_stock_pct",
        "avg_daily_sales",
        "avg_bill",
      ],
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
        iv?.stock_at_cost || "0",
        iv?.purchases_in_period || "0",
        iv?.roi_on_stock_pct || "0",
        String(sellHealth.avgDay.toFixed(2)),
        String(sellHealth.avgBill.toFixed(2)),
      ],
      [],
      ["# trend_raw"],
      ["period", "sales", "profit", "bill_count", "purchases", "costs"],
      ...trendData.map((t) => [
        t.period,
        String(t.sales),
        String(t.profit),
        String(t.bills),
        String(t.purchases),
        String(t.costs),
      ]),
      [],
      ["# weekday_raw"],
      ["weekday", "sales", "bill_count"],
      ...weekdayData.map((w) => [w.name, String(w.sales), String(w.bills)]),
      [],
      ["# payment_raw"],
      ["method", "amount"],
      ...paymentData.map((p) => [p.name, String(p.value)]),
      [],
      ["# bestsellers_raw"],
      ["product", "category", "qty", "revenue", "profit"],
      ...(analytics?.bestsellers || []).map((b) => [
        `${b.product_name}${b.variant_name && b.variant_name !== "Default" ? ` · ${b.variant_name}` : ""}`,
        b.category,
        b.qty_sold,
        b.revenue,
        b.est_profit,
      ]),
      [],
      ["# category_raw"],
      ["category", "qty", "revenue", "share_pct", "profit"],
      ...(analytics?.by_category || []).map((c) => [
        c.category,
        c.qty_sold,
        c.revenue,
        c.share_pct,
        c.est_profit,
      ]),
    ];
    const csv = lines.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insights-raw-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tipStyle = {
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: 10,
    fontSize: 12,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "ইনসাইট / অ্যানালিটিক্স" : "Insights / analytics"}
        subtitle={
          bn
            ? "টপ প্রোডাক্ট, ক্যাটাগরি, মাসিক ট্রেন্ড, ইনভেস্ট vs লাভ — চার্টসহ।"
            : "Bestsellers, categories, monthly trends, invest vs profit — with charts."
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
          <input
            className="field mt-1"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </label>
        <label className="field-label">
          {bn ? "পর্যন্ত" : "To"}
          <input
            className="field mt-1"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </label>
        <label className="field-label">
          {bn ? "গ্রাফ ভাঙন" : "Chart grain"}
          <select
            className="field mt-1"
            value={grain}
            onChange={(e) => setGrain(e.target.value as "auto" | "day" | "month")}
          >
            <option value="auto">{bn ? "অটো" : "Auto"}</option>
            <option value="day">{bn ? "দিন" : "Day"}</option>
            <option value="month">{bn ? "মাস" : "Month"}</option>
          </select>
        </label>
        <button
          className="btn btn-primary"
          type="button"
          disabled={busy}
          onClick={() => void loadCore()}
        >
          {busy ? "…" : bn ? "রিপোর্ট" : "Run report"}
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={bn ? "বিক্রি" : "Sales"} value={money(sales)} />
        <StatCard
          label={bn ? "আনুমানিক লাভ (COGS বাদে)" : "Est. profit (after COGS)"}
          value={money(profit)}
        />
        <StatCard label={bn ? "অপারেটিং খরচ" : "Operating costs"} value={money(opsCost)} />
        <StatCard label={bn ? "নেট (খরচ/ক্ষতি বাদে)" : "Net after costs/loss"} value={money(net)} />
      </section>

      {iv ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={bn ? "স্টক ইনভেস্ট (কস্ট)" : "Stock investment"}
            value={money(iv.stock_at_cost)}
          />
          <StatCard
            label={bn ? "পিরিয়ডে কেনা" : "Purchases in period"}
            value={money(iv.purchases_in_period)}
          />
          <StatCard
            label={bn ? "গ্রস মার্জিন %" : "Gross margin %"}
            value={`${n(iv.gross_margin_pct).toFixed(1)}%`}
          />
          <StatCard
            label={bn ? "ROI (স্টক)" : "ROI on stock"}
            value={`${n(iv.roi_on_stock_pct).toFixed(1)}%`}
          />
        </section>
      ) : null}

      {/* Sales / profit / invest trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartPanel
          title={bn ? "বিক্রি ও লাভ ট্রেন্ড" : "Sales & profit trend"}
          subtitle={
            bn
              ? analytics?.grain === "day"
                ? "দিন অনুযায়ী"
                : "মাস অনুযায়ী"
              : analytics?.grain === "day"
                ? "By day"
                : "By month"
          }
          empty={!trendData.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={48} />
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Legend />
              <Line
                type="monotone"
                dataKey="sales"
                name={bn ? "বিক্রি" : "Sales"}
                stroke="var(--accent)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="profit"
                name={bn ? "লাভ" : "Profit"}
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title={bn ? "বিক্রি vs কেনা vs খরচ" : "Sales vs purchases vs costs"}
          subtitle={bn ? "বার চার্ট" : "Bar chart"}
          empty={!trendData.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={48} />
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Legend />
              <Bar dataKey="sales" name={bn ? "বিক্রি" : "Sales"} fill="var(--accent)" radius={4} />
              <Bar dataKey="purchases" name={bn ? "কেনা" : "Buy"} fill="#F59E0B" radius={4} />
              <Bar dataKey="costs" name={bn ? "খরচ" : "Costs"} fill="#EF4444" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>

      {/* Bestsellers + category */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartPanel
          title={bn ? "সবচেয়ে বেশি বিক্রি (প্রোডাক্ট)" : "Top selling products"}
          subtitle={bn ? "রেভিনিউ অনুযায়ী" : "By revenue"}
          empty={!bestsellerBars.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bestsellerBars} layout="vertical" margin={{ left: 8, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={110}
                tick={{ fontSize: 10 }}
              />
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Bar dataKey="revenue" name={bn ? "বিক্রি" : "Revenue"} fill="var(--accent)" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title={bn ? "ক্যাটাগরি অনুযায়ী বিক্রি" : "Sales by category"}
          subtitle={bn ? "শেয়ার %" : "Share %"}
          empty={!categoryData.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categoryData}
                dataKey="revenue"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={88}
                paddingAngle={2}
              >
                {categoryData.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tipStyle}
                formatter={(v, _n, item) => [
                  money(Number(v)),
                  String((item?.payload as { name?: string })?.name || ""),
                ]}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>

      {/* Payment + weekday + invest */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartPanel
          title={bn ? "পেমেন্ট মিক্স" : "Payment mix"}
          empty={!paymentData.some((p) => p.value > 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={paymentData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
              >
                {paymentData.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title={bn ? "সপ্তাহের দিনে বিক্রি" : "Sales by weekday"}
          empty={!weekdayData.some((w) => w.sales > 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekdayData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={40} />
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Bar dataKey="sales" name={bn ? "বিক্রি" : "Sales"} fill="#0EA5E9" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title={bn ? "ইনভেস্ট vs লাভ" : "Invest vs profit"}
          subtitle={
            iv
              ? bn
                ? `নেট ${money(iv.net_profit)} · ROI ${n(iv.roi_on_stock_pct).toFixed(1)}%`
                : `Net ${money(iv.net_profit)} · ROI ${n(iv.roi_on_stock_pct).toFixed(1)}%`
              : undefined
          }
          empty={!investBars.length}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={investBars}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-20} textAnchor="end" height={56} />
              <YAxis tick={{ fontSize: 11 }} width={44} />
              <Tooltip contentStyle={tipStyle} formatter={(v) => money(Number(v))} />
              <Bar dataKey="value" radius={4}>
                {investBars.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>

      {/* Raw data — so sell performance is readable as numbers */}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">
              {bn ? "কাঁচা ডেটা · বিক্রি কেমন" : "Raw data · how sales look"}
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {bn
                ? "চার্টের আসল সংখ্যা — গড় বিক্রি, সেরা/খারাপ দিন-মাস, পেমেন্ট।"
                : "Underlying numbers — averages, best/worst period, payments."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowRaw((v) => !v)}
          >
            {showRaw ? (bn ? "লুকান" : "Hide") : bn ? "দেখান" : "Show"}
          </button>
        </div>

        {showRaw ? (
          <div className="space-y-4 p-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-[12px] border border-[var(--line)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "গড় দৈনিক বিক্রি" : "Avg daily sales"}
                </p>
                <p className="text-lg font-bold tabular-nums">{money(sellHealth.avgDay)}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {sellHealth.days} {bn ? "দিন" : "days"}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--line)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "গড় বিল" : "Avg bill"}
                </p>
                <p className="text-lg font-bold tabular-nums">{money(sellHealth.avgBill)}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {sellHealth.bills} {bn ? "বিল" : "bills"}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--line)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "সেরা পিরিয়ড" : "Best period"}
                </p>
                <p className="font-semibold">{sellHealth.best?.period || "—"}</p>
                <p className="text-sm tabular-nums text-[var(--muted)]">
                  {sellHealth.best ? money(sellHealth.best.sales) : "—"}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--line)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "সবচেয়ে কম" : "Weakest period"}
                </p>
                <p className="font-semibold">{sellHealth.worst?.period || "—"}</p>
                <p className="text-sm tabular-nums text-[var(--muted)]">
                  {sellHealth.worst ? money(sellHealth.worst.sales) : "—"}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--line)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "শেষ vs আগের" : "Last vs previous"}
                </p>
                <p
                  className={`text-lg font-bold tabular-nums ${
                    sellHealth.changePct == null
                      ? ""
                      : sellHealth.changePct >= 0
                        ? "text-[var(--ok,#10B981)]"
                        : "text-[var(--danger)]"
                  }`}
                >
                  {sellHealth.changePct == null
                    ? "—"
                    : `${sellHealth.changePct >= 0 ? "+" : ""}${sellHealth.changePct.toFixed(1)}%`}
                </p>
                <p className="text-[11px] text-[var(--muted)]">
                  {sellHealth.last && sellHealth.prev
                    ? `${sellHealth.prev.period} → ${sellHealth.last.period}`
                    : bn
                      ? "তুলনায় যথেষ্ট ডেটা নেই"
                      : "Need 2+ periods"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["trend", bn ? "পিরিয়ড টেবিল" : "Period table"],
                  ["weekday", bn ? "সপ্তাহের দিন" : "Weekday"],
                  ["payment", bn ? "পেমেন্ট" : "Payment"],
                  ["invest", bn ? "ইনভেস্ট/লাভ" : "Invest/profit"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="seg-btn"
                  data-active={rawTab === id ? "true" : "false"}
                  onClick={() => setRawTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {rawTab === "trend" ? (
              !trendData.length ? (
                <EmptyState title={bn ? "ট্রেন্ড ডেটা নেই" : "No trend rows"} />
              ) : (
                <div className="max-h-[360px] overflow-auto rounded-[12px] border border-[var(--line)]">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{bn ? "পিরিয়ড" : "Period"}</th>
                        <th>{bn ? "বিল" : "Bills"}</th>
                        <th>{bn ? "বিক্রি" : "Sales"}</th>
                        <th>{bn ? "লাভ" : "Profit"}</th>
                        <th>{bn ? "কেনা" : "Purchases"}</th>
                        <th>{bn ? "খরচ" : "Costs"}</th>
                        <th>{bn ? "নেট≈" : "Net≈"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trendData.map((t) => (
                        <tr key={t.period}>
                          <td className="font-medium">{t.period}</td>
                          <td className="tabular-nums">{t.bills}</td>
                          <td className="tabular-nums font-semibold">{money(t.sales)}</td>
                          <td className="tabular-nums">{money(t.profit)}</td>
                          <td className="tabular-nums">{money(t.purchases)}</td>
                          <td className="tabular-nums">{money(t.costs)}</td>
                          <td className="tabular-nums">
                            {money(t.profit - t.costs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[var(--line)] font-semibold">
                        <td>{bn ? "মোট" : "Total"}</td>
                        <td className="tabular-nums">
                          {trendData.reduce((s, t) => s + t.bills, 0)}
                        </td>
                        <td className="tabular-nums">{money(trendData.reduce((s, t) => s + t.sales, 0))}</td>
                        <td className="tabular-nums">{money(trendData.reduce((s, t) => s + t.profit, 0))}</td>
                        <td className="tabular-nums">
                          {money(trendData.reduce((s, t) => s + t.purchases, 0))}
                        </td>
                        <td className="tabular-nums">{money(trendData.reduce((s, t) => s + t.costs, 0))}</td>
                        <td className="tabular-nums">
                          {money(
                            trendData.reduce((s, t) => s + t.profit - t.costs, 0),
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )
            ) : null}

            {rawTab === "weekday" ? (
              <div className="max-h-[360px] overflow-auto rounded-[12px] border border-[var(--line)]">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{bn ? "দিন" : "Day"}</th>
                      <th>{bn ? "বিল" : "Bills"}</th>
                      <th>{bn ? "বিক্রি" : "Sales"}</th>
                      <th>{bn ? "গড় বিল" : "Avg bill"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weekdayData.map((w) => (
                      <tr key={w.name}>
                        <td>{w.name}</td>
                        <td className="tabular-nums">{w.bills}</td>
                        <td className="tabular-nums font-semibold">{money(w.sales)}</td>
                        <td className="tabular-nums">
                          {money(w.bills > 0 ? w.sales / w.bills : 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {rawTab === "payment" ? (
              <div className="max-h-[360px] overflow-auto rounded-[12px] border border-[var(--line)]">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{bn ? "মাধ্যম" : "Method"}</th>
                      <th>{bn ? "টাকা" : "Amount"}</th>
                      <th>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentData.map((p) => {
                      const tot = paymentData.reduce((s, x) => s + x.value, 0) || 1;
                      return (
                        <tr key={p.name}>
                          <td>{p.name}</td>
                          <td className="tabular-nums font-semibold">{money(p.value)}</td>
                          <td className="tabular-nums text-xs">
                            {((p.value / tot) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}

            {rawTab === "invest" && iv ? (
              <div className="max-h-[360px] overflow-auto rounded-[12px] border border-[var(--line)]">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{bn ? "মেট্রিক" : "Metric"}</th>
                      <th>{bn ? "মান" : "Value"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        [bn ? "স্টক কস্ট" : "Stock at cost", money(iv.stock_at_cost)],
                        [bn ? "স্টক সেল প্রাইস" : "Stock at sell", money(iv.stock_at_sell)],
                        [bn ? "পিরিয়ড কেনা" : "Purchases", money(iv.purchases_in_period)],
                        [bn ? "বিক্রি" : "Sales", money(iv.sales)],
                        [bn ? "গ্রস লাভ" : "Gross profit", money(iv.gross_profit)],
                        [bn ? "অপারেটিং খরচ" : "Operating costs", money(iv.operating_costs)],
                        [bn ? "ক্ষতি" : "Inventory loss", money(iv.inventory_loss)],
                        [bn ? "রিটার্ন রিফান্ড" : "Returns refund", money(iv.returns_refund)],
                        [bn ? "নেট লাভ" : "Net profit", money(iv.net_profit)],
                        [bn ? "গ্রস মার্জিন %" : "Gross margin %", `${n(iv.gross_margin_pct).toFixed(2)}%`],
                        [bn ? "ROI স্টক %" : "ROI on stock %", `${n(iv.roi_on_stock_pct).toFixed(2)}%`],
                        [
                          bn ? "ROI কেনা %" : "ROI on purchases %",
                          `${n(iv.roi_on_purchases_pct).toFixed(2)}%`,
                        ],
                      ] as const
                    ).map(([label, value]) => (
                      <tr key={label}>
                        <td>{label}</td>
                        <td className="tabular-nums font-semibold">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Tables: bestsellers + category + returns */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="text-sm font-semibold">
              {bn ? "টপ প্রোডাক্ট (টেবিল)" : "Top products (table)"}
            </h2>
          </div>
          {!analytics?.bestsellers?.length ? (
            <div className="p-4">
              <EmptyState title={bn ? "ডেটা নেই" : "No data"} />
            </div>
          ) : (
            <div className="max-h-[320px] overflow-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{bn ? "পণ্য" : "Product"}</th>
                    <th>{bn ? "ক্যাটাগরি" : "Cat"}</th>
                    <th>Qty</th>
                    <th>{bn ? "বিক্রি" : "Rev"}</th>
                    <th>{bn ? "লাভ" : "Profit"}</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.bestsellers.map((b) => (
                    <tr key={b.variant_id}>
                      <td className="text-sm">
                        {b.product_name}
                        {b.variant_name && b.variant_name !== "Default"
                          ? ` · ${b.variant_name}`
                          : ""}
                      </td>
                      <td className="text-xs text-[var(--muted)]">{b.category}</td>
                      <td className="tabular-nums">{b.qty_sold}</td>
                      <td className="tabular-nums font-semibold">{money(b.revenue)}</td>
                      <td className="tabular-nums">{money(b.est_profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="text-sm font-semibold">
              {bn ? "ক্যাটাগরি ব্রেকডাউন" : "Category breakdown"}
            </h2>
          </div>
          {!analytics?.by_category?.length ? (
            <div className="p-4">
              <EmptyState title={bn ? "ডেটা নেই" : "No data"} />
            </div>
          ) : (
            <div className="max-h-[320px] overflow-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{bn ? "ক্যাটাগরি" : "Category"}</th>
                    <th>Qty</th>
                    <th>{bn ? "বিক্রি" : "Rev"}</th>
                    <th>%</th>
                    <th>{bn ? "লাভ" : "Profit"}</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.by_category.map((c) => (
                    <tr key={c.category}>
                      <td>{c.category}</td>
                      <td className="tabular-nums">{c.qty_sold}</td>
                      <td className="tabular-nums font-semibold">{money(c.revenue)}</td>
                      <td className="tabular-nums text-xs">{c.share_pct}%</td>
                      <td className="tabular-nums">{money(c.est_profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {analytics?.returns ? (
        <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "রিটার্ন সংখ্যা" : "Returns"}</p>
            <p className="font-semibold tabular-nums">{analytics.returns.return_count}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "রিটার্ন qty" : "Qty returned"}</p>
            <p className="font-semibold tabular-nums">{analytics.returns.qty_returned}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "রিফান্ড" : "Refunds"}</p>
            <p className="font-semibold tabular-nums">{money(analytics.returns.refund_amount)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{bn ? "নষ্ট রিটার্ন" : "Damaged returns"}</p>
            <p className="font-semibold tabular-nums">
              {analytics.returns.damaged_count} · {money(analytics.returns.damaged_refund)}
            </p>
          </div>
        </section>
      ) : null}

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
        <div className="panel space-y-2 p-4">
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
            {!low.length ? (
              <li className="text-[var(--muted)]">{bn ? "সব ঠিক আছে" : "All good"}</li>
            ) : null}
          </ul>
        </div>
        <div className="panel space-y-2 p-4">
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
          {!reorder.length ? (
            <li className="opacity-60">{bn ? "লোড চাপুন" : "Press load"}</li>
          ) : null}
        </ul>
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
          <button
            className="btn btn-primary"
            type="button"
            disabled={!branchName.trim()}
            onClick={() => void createBranch()}
          >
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
