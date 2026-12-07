"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, money } from "@/lib/api";

type LedgerLine = {
  kind: string;
  label: string;
  bill_no: string | null;
  method: string | null;
  amount: string;
  balance_after: string;
  created_at: string;
  note: string | null;
};

export default function PublicDuePage() {
  const params = useParams<{ token: string }>();
  const [data, setData] = useState<{
    shop_name: string;
    customer_name: string;
    phone: string;
    due: string;
    ledger?: LedgerLine[];
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params?.token) return;
    void api
      .publicDue(params.token)
      .then((r) => setData(r as typeof data))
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

  const ledger = data.ledger || [];

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[var(--canvas,#f6f4ef)] p-6">
      <div className="panel space-y-4 p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
          {data.shop_name}
        </p>
        <h1 className="text-2xl font-bold">{data.customer_name}</h1>
        <p className="text-sm text-[var(--muted)]">{data.phone}</p>
        <p className="text-sm text-[var(--muted)]">Current due / বাকি</p>
        <p className="stat-value text-3xl text-[var(--danger)]">{money(data.due)}</p>
      </div>

      {ledger.length ? (
        <section className="panel mt-4 overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3 text-left">
            <h2 className="text-sm font-semibold">খাতা / Statement</h2>
          </div>
          <ul className="divide-y divide-[var(--line)] text-left text-sm">
            {ledger.map((e, i) => (
              <li key={`${e.created_at}-${i}`} className="flex items-start justify-between gap-3 px-4 py-2.5">
                <div>
                  <p className="font-medium">
                    {e.label}
                    {e.bill_no ? ` · ${e.bill_no}` : ""}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {new Date(e.created_at).toLocaleDateString()}
                    {e.method ? ` · ${e.method}` : ""}
                    {e.note ? ` · ${e.note}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`tabular-nums font-semibold ${
                      Number(e.amount) < 0 ? "text-[var(--accent)]" : "text-[var(--danger)]"
                    }`}
                  >
                    {money(e.amount)}
                  </p>
                  <p className="text-xs tabular-nums text-[var(--muted)]">{money(e.balance_after)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
