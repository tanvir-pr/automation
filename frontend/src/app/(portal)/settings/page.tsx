"use client";

import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { BillingOverview } from "@/lib/types";
import { Alert, PageHeader } from "@/components/ui";
import Link from "next/link";

export default function SettingsPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void api
      .billingOverview()
      .then(setOverview)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load"));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Shop profile and account details for this tenant." />
      {error ? <Alert>{error}</Alert> : null}

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Signed-in user</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[var(--muted)]">Name</dt>
            <dd>{user?.name}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Email</dt>
            <dd>{user?.email}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Role</dt>
            <dd className="capitalize">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Shop ID</dt>
            <dd className="font-mono text-xs">{user?.shop_id || "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Shop</h2>
        {overview ? (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--muted)]">Name</dt>
              <dd>{overview.shop_name}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Status</dt>
              <dd>{overview.status}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Plan</dt>
              <dd>{overview.plan?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Comped</dt>
              <dd>{overview.is_comped ? "Yes" : "No"}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        )}
        <Link href="/billing" className="btn btn-ghost mt-2 inline-flex">
          Open billing
        </Link>
      </section>
    </div>
  );
}
