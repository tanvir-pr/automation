"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, api, money } from "@/lib/api";
import type { PlatformStats } from "@/lib/types";
import { Alert, PageHeader, StatCard } from "@/components/ui";

export default function PlatformHomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void api
      .platformStats()
      .then(setStats)
      .catch((e) =>
        setError(
          e instanceof ApiError
            ? e.message
            : "Failed to load. Set PLATFORM_ADMIN_EMAILS to your login email.",
        ),
      );
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        subtitle="SaaS operator console — shops, free grants, invoices."
        actions={
          <Link href="/platform/shops" className="btn btn-primary">
            Manage shops
          </Link>
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {stats ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total shops" value={String(stats.shops_total)} />
          <StatCard label="Active" value={String(stats.shops_active)} />
          <StatCard label="Trial" value={String(stats.shops_trial)} />
          <StatCard label="Suspended" value={String(stats.shops_suspended)} />
          <StatCard label="Comped / free" value={String(stats.shops_comped)} />
          <StatCard label="Open invoices" value={String(stats.open_invoices)} />
          <StatCard label="Open invoice ৳" value={money(stats.open_invoice_total_bdt)} />
        </div>
      ) : !error ? (
        <p className="text-sm text-[var(--muted)]">Loading…</p>
      ) : null}
    </div>
  );
}
