"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, money } from "@/lib/api";

export default function PublicDuePage() {
  const params = useParams<{ token: string }>();
  const [data, setData] = useState<{
    shop_name: string;
    customer_name: string;
    phone: string;
    due: string;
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

  return (
    <main className="mx-auto min-h-screen max-w-md bg-[var(--canvas,#f6f4ef)] p-6">
      <div className="panel space-y-4 p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
          {data.shop_name}
        </p>
        <h1 className="text-2xl font-bold">{data.customer_name}</h1>
        <p className="text-sm text-[var(--muted)]">{data.phone}</p>
        <p className="text-sm text-[var(--muted)]">Current due</p>
        <p className="stat-value text-3xl text-[var(--danger)]">{money(data.due)}</p>
      </div>
    </main>
  );
}
