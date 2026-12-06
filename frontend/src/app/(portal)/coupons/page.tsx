"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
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
      });
      setCode("");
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
        subtitle={bn ? "POS-এ কোড দিয়ে ছাড়।" : "Discount codes at the till."}
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input className="field" placeholder="EID10" value={code} onChange={(e) => setCode(e.target.value)} />
        <select className="field" value={dtype} onChange={(e) => setDtype(e.target.value as typeof dtype)}>
          <option value="percent">%</option>
          <option value="fixed">Fixed ৳</option>
        </select>
        <input className="field" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" />
        <input className="field" value={minBill} onChange={(e) => setMinBill(e.target.value)} placeholder="Min bill" />
        <button className="btn btn-primary" type="button" disabled={!code.trim()} onClick={() => void create()}>
          {bn ? "যোগ" : "Add"}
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
                <th>{bn ? "মিন বিল" : "Min"}</th>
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
                  </td>
                  <td>{money(c.min_bill)}</td>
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
