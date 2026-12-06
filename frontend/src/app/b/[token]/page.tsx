"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, money } from "@/lib/api";

export default function PublicBillPage() {
  const params = useParams<{ token: string }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params?.token) return;
    void api
      .publicBill(params.token)
      .then((r) => setData(r as Record<string, unknown>))
      .catch((e) => setError(e.message || "Not found"));
  }, [params?.token]);

  if (error) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p className="text-[var(--danger)]">{error}</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p className="text-[var(--muted)]">Loading…</p>
      </main>
    );
  }

  const items = (data.items as { qty: string; unit_price: string; discount: string }[]) || [];
  const payments = (data.payments as { method: string; amount: string }[]) || [];

  return (
    <main className="mx-auto min-h-screen max-w-md bg-[var(--canvas,#f6f4ef)] p-6">
      <div className="panel space-y-3 p-5">
        {typeof data.shop_logo_url === "string" && data.shop_logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.shop_logo_url}
            alt=""
            className="mx-auto h-14 w-14 rounded-full object-cover"
          />
        ) : null}
        <p className="text-center text-base font-bold">{String(data.shop_name)}</p>
        {data.shop_address ? (
          <p className="text-center text-xs text-[var(--muted)]">{String(data.shop_address)}</p>
        ) : null}
        {data.shop_phone ? (
          <p className="text-center text-xs text-[var(--muted)]">{String(data.shop_phone)}</p>
        ) : null}
        <h1 className="text-xl font-bold">{String(data.bill_no)}</h1>
        <p className="text-xs text-[var(--muted)]">{String(data.created_at)}</p>
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] py-2 text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex justify-between py-1.5">
              <span>
                {it.qty} × {money(it.unit_price)}
              </span>
              <span className="tabular-nums">{money(Number(it.qty) * Number(it.unit_price) - Number(it.discount || 0))}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>{money(data.total as string)}</span>
        </div>
        <ul className="text-xs text-[var(--muted)]">
          {payments.map((p, i) => (
            <li key={i}>
              {p.method}: {money(p.amount)}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
