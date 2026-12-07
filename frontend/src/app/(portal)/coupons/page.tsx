"use client";

import { useEffect, useState } from "react";
import { api, money, todayISO } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Coupon } from "@/lib/types";

export default function CouponsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [items, setItems] = useState<Coupon[]>([]);
  const [code, setCode] = useState("");
  const [dtype, setDtype] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("10");
  const [minBill, setMinBill] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [startsAt, setStartsAt] = useState(todayISO());
  const [endsAt, setEndsAt] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    setItems(await api.coupons());
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);

  async function create() {
    setError("");
    try {
      await api.createCoupon({
        code,
        discount_type: dtype,
        value,
        min_bill: minBill,
        max_discount: maxDiscount.trim() || null,
        usage_limit: usageLimit.trim() ? Number(usageLimit) : null,
        starts_at: startsAt ? `${startsAt}T00:00:00Z` : null,
        ends_at: endsAt ? `${endsAt}T23:59:59Z` : null,
      });
      setCode("");
      setMaxDiscount("");
      setUsageLimit("");
      setEndsAt("");
      setMsg(bn ? "কুপন তৈরি" : "Coupon created");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function toggleActive(c: Coupon) {
    setError("");
    try {
      await api.updateCoupon(c.id, { is_active: !c.is_active });
      setMsg(c.is_active ? (bn ? "কুপন বন্ধ" : "Coupon off") : bn ? "কুপন চালু" : "Coupon on");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "কুপন" : "Coupons"}
        subtitle={
          bn
            ? "ঈদ/পরীক্ষা অফার — মেয়াদ, ব্যবহার লিমিট ও ম্যাক্স ছাড়।"
            : "Eid/exam promos — validity, usage limit, max discount."
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input className="field" placeholder="EID10" value={code} onChange={(e) => setCode(e.target.value)} />
        <select className="field" value={dtype} onChange={(e) => setDtype(e.target.value as typeof dtype)}>
          <option value="percent">%</option>
          <option value="fixed">Fixed ৳</option>
        </select>
        <input className="field" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" />
        <input className="field" value={minBill} onChange={(e) => setMinBill(e.target.value)} placeholder="Min bill" />
        <input
          className="field"
          value={maxDiscount}
          onChange={(e) => setMaxDiscount(e.target.value)}
          placeholder={bn ? "ম্যাক্স ছাড় ৳" : "Max discount ৳"}
        />
        <input
          className="field"
          value={usageLimit}
          onChange={(e) => setUsageLimit(e.target.value)}
          placeholder={bn ? "ব্যবহার লিমিট" : "Usage limit"}
        />
        <input className="field" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <input className="field" type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        <button className="btn btn-primary sm:col-span-2 lg:col-span-4" type="button" disabled={!code.trim()} onClick={() => void create()}>
          {bn ? "কুপন যোগ" : "Add coupon"}
        </button>
      </section>

      <div className="panel overflow-hidden">
        {!items.length ? (
          <div className="p-6">
            <EmptyState title={bn ? "এখনো কুপন নেই" : "No coupons yet"} />
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>{bn ? "ছাড়" : "Off"}</th>
                <th>{bn ? "মিন" : "Min"}</th>
                <th>{bn ? "মেয়াদ" : "Valid"}</th>
                <th>{bn ? "ব্যবহার" : "Used"}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold">{c.code}</td>
                  <td>
                    {c.discount_type === "percent" ? `${c.value}%` : money(c.value)}
                    {c.max_discount ? ` · max ${money(c.max_discount)}` : ""}
                  </td>
                  <td>{money(c.min_bill)}</td>
                  <td className="text-xs text-[var(--muted)]">
                    {c.starts_at ? new Date(c.starts_at).toLocaleDateString() : "—"}
                    {" → "}
                    {c.ends_at ? new Date(c.ends_at).toLocaleDateString() : "∞"}
                  </td>
                  <td>
                    {c.used_count}
                    {c.usage_limit != null ? ` / ${c.usage_limit}` : ""}
                    {!c.is_active ? " · off" : ""}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void toggleActive(c)}
                    >
                      {c.is_active ? (bn ? "বন্ধ" : "Disable") : bn ? "চালু" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
