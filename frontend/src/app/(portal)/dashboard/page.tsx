"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, money, monthStartISO, todayISO } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { getShopProfile } from "@/lib/shopProfiles";
import { SetupChecklist } from "@/components/SetupChecklist";
import { Alert, PageHeader, StatCard } from "@/components/ui";
import type {
  Customer,
  ExpiringItem,
  LowStockItem,
  SalesSummary,
  ShopFinanceSnapshot,
} from "@/lib/types";

function DashSection({
  title,
  blurb,
  action,
  children,
}: {
  title: string;
  blurb: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="dash-section space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="dash-section-title">{title}</h2>
          <p className="dash-section-blurb">{blurb}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function DashboardPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const bn = lang === "bn";
  const profile = getShopProfile(user?.shop?.business_type);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [month, setMonth] = useState<SalesSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [finance, setFinance] = useState<ShopFinanceSnapshot | null>(null);
  const [dueCustomers, setDueCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [justCreated, setJustCreated] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("dokan_just_created") === "1") setJustCreated(true);
    } catch {
      /* ignore */
    }
    const today = todayISO();
    const start = monthStartISO();
    setLoading(true);
    Promise.all([
      api.salesSummary(today, today),
      api.salesSummary(start, today),
      api.lowStock(),
      api.expiring(30),
      api.financeSnapshot().catch(() => null),
      api.customers().catch(() => [] as Customer[]),
    ])
      .then(([s, m, l, e, f, cust]) => {
        setSummary(s);
        setMonth(m);
        setLow(l);
        setExpiring(e);
        setFinance(f);
        setDueCustomers(
          (cust || [])
            .filter((c) => Number(c.current_due) > 0)
            .sort((a, b) => Number(b.current_due) - Number(a.current_due))
            .slice(0, 8),
        );
      })
      .catch((err) => setError(err.message || t("dash.loadFailed")))
      .finally(() => setLoading(false));
  }, [t]);

  const attentionCount = low.length + expiring.length;
  const cashInDrawer =
    Number(summary?.cash || 0) +
    Number(summary?.bkash || 0) +
    Number(summary?.nagad || 0) +
    Number(summary?.bank || 0);

  return (
    <div className="space-y-7">
      <PageHeader
        title={user?.shop?.name ? user.shop.name : t("dash.title")}
        subtitle={
          bn
            ? `${profile.bn} — আজকের বিক্রি, স্টকের টাকা ও যেখানে নজর দিতে হবে`
            : `${profile.en} — today’s sales, stock money, and what needs attention`
        }
        actions={
          <>
            <Link href="/pos" className="btn btn-primary">
              {bn ? profile.sellLabelBn : profile.sellLabelEn}
            </Link>
            <Link href="/purchases" className="btn btn-ghost">
              {bn ? "কেনা" : "Buy stock"}
            </Link>
            <Link href="/costs" className="btn btn-ghost">
              {bn ? "খরচ" : "Costs"}
            </Link>
          </>
        }
      />

      {error ? <Alert>{error}</Alert> : null}
      <SetupChecklist forceOpen={justCreated} />

      {/* 1 — Today story */}
      <DashSection
        title={bn ? "১. আজকের হিসাব" : "1. Today at a glance"}
        blurb={
          bn
            ? "কাউন্টারে আজ কত বিক্রি হলো, কত লাভ হতে পারে, কয়টা বিল।"
            : "How much you sold today, estimated profit, and bill count."
        }
        action={
          <Link href="/sales" className="text-xs font-semibold underline">
            {bn ? "সব বিক্রি দেখুন" : "See all sales"}
          </Link>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="panel h-[6.2rem] p-4">
                  <div className="skeleton h-3 w-20" />
                  <div className="skeleton mt-3 h-7 w-28" />
                </div>
              ))
            : (
                [
                  {
                    label: bn ? "আজকের বিক্রি" : "Sold today",
                    value: money(summary?.total_sales),
                    hint: bn ? "সব পেমেন্ট মিলিয়ে মোট বিক্রি" : "Total sales across all payments",
                    tone: "accent" as const,
                  },
                  {
                    label: bn ? "আনুমানিক লাভ" : "Est. profit",
                    value: money(summary?.estimated_profit),
                    hint: bn
                      ? "বিক্রি − কিনা দাম (আনুমানিক)"
                      : "Sales minus buy cost (estimate)",
                    tone: "ok" as const,
                  },
                  {
                    label: bn ? "আজকের বিল" : "Bills today",
                    value: String(summary?.bill_count ?? "0"),
                    hint: bn ? "কয়জন কাস্টমারকে বিল দেওয়া হয়েছে" : "Number of invoices issued",
                    tone: "default" as const,
                  },
                  {
                    label: bn ? "এ মাসের বিক্রি" : "This month sales",
                    value: money(month?.total_sales),
                    hint: bn ? "মাসের ১ তারিখ থেকে আজ পর্যন্ত" : "From the 1st of this month",
                    tone: "default" as const,
                  },
                ] as const
              ).map((card) => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value}
                  hint={card.hint}
                  tone={card.tone}
                />
              ))}
        </div>
      </DashSection>

      {/* 2 — Money in hand vs credit */}
      <DashSection
        title={bn ? "২. টাকা এসেছে কীভাবে" : "2. How money came in"}
        blurb={
          bn
            ? "সবুজ = হাতে/অ্যাকাউন্টে এসেছে। হলুদ = বাকি। ধূসর = ছাড় (ড্রয়ারে ঢোকে না)।"
            : "Green = cash received. Amber = credit due. Grey = discounts (not in till)."
        }
      >
        <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="panel p-4 md:p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">
                {bn ? "আজ হাতে এসেছে" : "Received today"}
              </p>
              <p className="text-lg font-bold tabular-nums" style={{ color: "var(--ok)" }}>
                {loading ? "—" : money(cashInDrawer)}
              </p>
            </div>
            <ul className="space-y-0">
              {(
                [
                  {
                    label: bn ? "ক্যাশ" : "Cash",
                    value: summary?.cash,
                    color: "var(--ok)",
                    tip: bn ? "ড্রয়ারে" : "In till",
                  },
                  {
                    label: "bKash",
                    value: summary?.bkash,
                    color: "#e11d48",
                    tip: bn ? "মোবাইল ওয়ালেট" : "Mobile wallet",
                  },
                  {
                    label: "Nagad",
                    value: summary?.nagad,
                    color: "#ea580c",
                    tip: bn ? "মোবাইল ওয়ালেট" : "Mobile wallet",
                  },
                  {
                    label: bn ? "ব্যাংক" : "Bank",
                    value: summary?.bank,
                    color: "#2563eb",
                    tip: bn ? "ব্যাংক ট্রান্সফার" : "Bank transfer",
                  },
                  {
                    label: bn ? "বাকি / ক্রেডিট" : "Credit due",
                    value: summary?.credit,
                    color: "var(--warn)",
                    tip: bn ? "পরে আদায় করতে হবে" : "Collect later",
                  },
                ] as const
              ).map((row) => {
                const n = Number(row.value || 0);
                const peak = Math.max(
                  Number(summary?.cash || 0),
                  Number(summary?.bkash || 0),
                  Number(summary?.nagad || 0),
                  Number(summary?.bank || 0),
                  Number(summary?.credit || 0),
                  1,
                );
                return (
                  <li key={row.label} className="border-b border-[var(--line)] py-2.5 last:border-0">
                    <div className="pay-row text-sm">
                      <span>
                        <span className="font-medium text-[var(--ink-soft)]">{row.label}</span>
                        <span className="ml-2 text-xs text-[var(--muted)]">{row.tip}</span>
                      </span>
                      <span className="tabular-nums font-semibold">{money(row.value)}</span>
                    </div>
                    <div className="pay-bar-track">
                      <div
                        className="pay-bar-fill"
                        style={{
                          width: `${Math.min(100, (n / peak) * 100)}%`,
                          background: row.color,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 rounded-[12px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--muted)]">
              {bn ? "ছাড় (বিক্রির টাকা কমেছে, হাতে আসেনি):" : "Discounts (reduced bill, not cash):"}{" "}
              <strong className="text-[var(--ink)]">
                {bn ? "পয়েন্ট" : "Points"} {money(summary?.total_points_discount || "0")}
              </strong>
              {" · "}
              <strong className="text-[var(--ink)]">
                {bn ? "বিল ডিসকাউন্ট" : "Bill off"} {money(summary?.total_discount || "0")}
              </strong>
            </div>
          </article>

          <article className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3.5">
              <h3 className="text-sm font-semibold">{bn ? "কে বিক্রি করেছে" : "Who sold today"}</h3>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {bn ? "স্টাফ অনুযায়ী আজকের বিল" : "Today’s bills by staff"}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{bn ? "নাম" : "Name"}</th>
                    <th>{bn ? "বিল" : "Bills"}</th>
                    <th>{bn ? "মোট" : "Total"}</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.by_staff || []).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="text-[var(--muted)]">
                        {bn ? "আজ এখনও বিক্রি হয়নি" : "No sales yet today"}
                      </td>
                    </tr>
                  ) : (
                    summary?.by_staff.map((row) => (
                      <tr key={row.user_id}>
                        <td>{row.name}</td>
                        <td className="tabular-nums">{row.bill_count}</td>
                        <td className="tabular-nums font-medium">{money(row.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </DashSection>

      <DashSection
        title={bn ? "৩. বাকি আদায়" : "3. Dues to collect"}
        blurb={
          bn
            ? "সবচেয়ে বেশি বাকি যাদের — কালেক্ট বা SMS/WhatsApp।"
            : "Highest outstanding customers — collect or SMS/WhatsApp."
        }
        action={
          <Link href="/customers" className="text-xs font-semibold underline">
            {bn ? "সব কাস্টমার" : "All customers"}
          </Link>
        }
      >
        {!dueCustomers.length ? (
          <div className="panel px-4 py-6 text-sm text-[var(--muted)]">
            {bn ? "আজ কোনো বাকি নেই" : "No outstanding dues"}
          </div>
        ) : (
          <ul className="panel divide-y divide-[var(--line)] overflow-hidden">
            {dueCustomers.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-[var(--muted)]">{c.phone}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums font-bold text-[var(--danger)]">{money(c.current_due)}</span>
                  <Link href="/customers" className="btn btn-ghost btn-sm">
                    {bn ? "খুলুন" : "Open"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DashSection>

      {/* 4 — Stock money */}
      <DashSection
        title={bn ? "৪. স্টকে কত টাকার মাল আছে" : "4. What’s sitting in stock"}
        blurb={
          bn
            ? "কিনা দাম = আপনার টাকা আটকে আছে। বিক্রি দাম = সব বেচলে কত আসতে পারে।"
            : "Buy cost = your money locked in stock. Sell value = if you sold everything at retail."
        }
        action={
          <Link href="/costs" className="text-xs font-semibold underline">
            {bn ? "খরচ ও ক্ষতি" : "Costs & losses"}
          </Link>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={`f-${i}`} className="panel h-[6.2rem] p-4">
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton mt-3 h-7 w-28" />
                </div>
              ))
            : (
                [
                  {
                    label: bn ? "স্টক · কিনা দাম" : "Stock · buy cost",
                    value: money(finance?.inventory.stock_at_cost),
                    hint: bn
                      ? "কেনার খরচে এখন স্টকের মূল্য"
                      : "Inventory valued at what you paid",
                    tone: "default" as const,
                  },
                  {
                    label: bn ? "স্টক · বিক্রি দাম" : "Stock · sell price",
                    value: money(finance?.inventory.stock_at_sell),
                    hint: bn
                      ? "MRP/সেল প্রাইসে স্টকের মূল্য"
                      : "Inventory valued at selling price",
                    tone: "accent" as const,
                  },
                  {
                    label: bn ? "এ মাসের দোকান খরচ" : "Shop costs this month",
                    value: money(finance?.expenses_month.operating_amount),
                    hint: bn
                      ? "ভাড়া, বিদ্যুৎ, বেতন ইত্যাদি"
                      : "Rent, power, salary, etc.",
                    tone: "default" as const,
                  },
                  {
                    label: bn ? "এ মাসের পণ্য ক্ষতি" : "Product loss this month",
                    value: money(finance?.expenses_month.loss_amount),
                    hint: bn
                      ? "নষ্ট/মেয়াদ — কিনা দামে হিসাব"
                      : "Spoiled/expired — at buy cost",
                    tone: "warn" as const,
                  },
                ] as const
              ).map((card) => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value}
                  hint={card.hint}
                  tone={card.tone}
                />
              ))}
        </div>
        {!loading && finance ? (
          <p className="text-xs text-[var(--muted)]">
            {bn ? "পণ্য লাইন" : "Product lines"}: {finance.inventory.sku_count} ·{" "}
            {bn ? "সম্ভাব্য মার্জিন (বিক্রি − কিনা)" : "Potential margin (sell − buy)"}:{" "}
            <strong className="text-[var(--ink)]">{money(finance.inventory.estimated_margin)}</strong>
          </p>
        ) : null}
      </DashSection>

      {/* 4 — Attention */}
      <DashSection
        title={bn ? "৪. নজর দিতে হবে" : "4. Needs attention"}
        blurb={
          bn
            ? attentionCount
              ? `${attentionCount}টি বিষয় — স্টক শেষ হয়ে যাচ্ছে বা মেয়াদ কাছাকাছি।`
              : "এখন জরুরি কিছু নেই — লো-স্টক ও এক্সপায়ারি পরিষ্কার।"
            : attentionCount
              ? `${attentionCount} items — running low or near expiry.`
              : "Nothing urgent — low stock and expiry look fine."
        }
        action={
          <Link href="/products" className="text-xs font-semibold underline">
            {bn ? "পণ্য তালিকা" : "Products"}
          </Link>
        }
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <article className="panel p-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">{bn ? "লো স্টক" : "Low stock"}</h3>
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "আবার কিনতে হবে" : "Reorder soon"}
                </p>
              </div>
              <span className="dash-count-pill" data-warn={low.length > 0 ? "1" : "0"}>
                {low.length}
              </span>
            </div>
            <ul className="mt-3 max-h-56 overflow-auto">
              {low.slice(0, 10).map((item) => (
                <li key={item.variant_id} className="list-row text-sm">
                  <span>
                    {item.product_name}
                    <span className="text-[var(--muted)]"> · {item.variant_name}</span>
                  </span>
                  <span className="tabular-nums font-medium text-[var(--danger)]">
                    {bn ? "বাকি" : "left"} {item.current_stock}
                    <span className="text-[var(--muted)]"> / {item.low_stock_threshold}</span>
                  </span>
                </li>
              ))}
              {low.length === 0 ? (
                <li className="py-5 text-center text-sm text-[var(--muted)]">
                  {bn ? "সব পণ্যে যথেষ্ট স্টক আছে" : "Stock levels look fine"}
                </li>
              ) : null}
            </ul>
            {low.length > 0 ? (
              <Link href="/purchases" className="btn btn-ghost btn-sm mt-2">
                {bn ? "কেনা পেজে যান" : "Go to purchases"}
              </Link>
            ) : null}
          </article>

          <article
            className="panel p-4"
            style={
              profile.showExpiry && expiring.length > 0
                ? { boxShadow: `0 0 0 1px color-mix(in srgb, ${profile.accent} 40%, transparent)` }
                : undefined
            }
          >
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">
                  {bn ? "মেয়াদ কাছাকাছি" : "Near expiry"}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "৩০ দিনের মধ্যে" : "Within 30 days"}
                </p>
              </div>
              <span className="dash-count-pill" data-warn={expiring.length > 0 ? "1" : "0"}>
                {expiring.length}
              </span>
            </div>
            <ul className="mt-3 max-h-56 overflow-auto">
              {expiring.slice(0, 10).map((item) => (
                <li key={item.batch_id} className="list-row text-sm">
                  <span>
                    {item.product_name}
                    <span className="text-[var(--muted)]"> · {item.variant_name}</span>
                  </span>
                  <span className="tabular-nums font-medium text-[var(--warn)]">
                    {item.expiry_date}
                    <span className="text-[var(--muted)]"> · {item.remaining_qty}</span>
                  </span>
                </li>
              ))}
              {expiring.length === 0 ? (
                <li className="py-5 text-center text-sm text-[var(--muted)]">
                  {bn ? "কাছাকাছি মেয়াদ শেষ নেই" : "Nothing expiring soon"}
                </li>
              ) : null}
            </ul>
            {expiring.length > 0 ? (
              <Link href="/costs" className="btn btn-ghost btn-sm mt-2">
                {bn ? "নষ্ট হলে ক্ষতি রেকর্ড" : "Record loss if spoiled"}
              </Link>
            ) : null}
          </article>
        </div>
      </DashSection>
    </div>
  );
}
