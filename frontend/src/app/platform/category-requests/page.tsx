"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { PlatformBusinessTypeChangeRequest } from "@/lib/types";
import { getShopProfile } from "@/lib/shopProfiles";
import { Alert, PageHeader } from "@/components/ui";

export default function PlatformCategoryRequestsPage() {
  const [rows, setRows] = useState<PlatformBusinessTypeChangeRequest[]>([]);
  const [status, setStatus] = useState("pending");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async (s: string) => {
    setError("");
    try {
      setRows(await api.platformBusinessTypeRequests(s));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load applications");
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function review(id: string, approve: boolean) {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const row = await api.platformReviewBusinessTypeRequest(id, {
        approve,
        admin_note: note.trim() || undefined,
      });
      setMsg(
        `${row.shop_name}: ${approve ? "approved" : "rejected"} → ${getShopProfile(row.requested_type).en}`,
      );
      setNote("");
      await load(status);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category change applications"
        subtitle="Shop owners cannot change category themselves — approve or reject here."
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <div className="flex flex-wrap gap-2">
        {(["pending", "approved", "rejected", "cancelled"] as const).map((s) => (
          <button
            key={s}
            type="button"
            className={`btn btn-sm ${status === s ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setStatus(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {status === "pending" ? (
        <label className="field-label max-w-lg text-sm">
          Admin note (optional, applied on next approve/reject)
          <input
            className="field mt-1"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason shown to the shop"
          />
        </label>
      ) : null}

      <section className="panel space-y-3 p-4">
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No {status} applications.</p>
        ) : (
          <ul className="space-y-4">
            {rows.map((r) => (
              <li key={r.id} className="border-t border-[var(--border)] pt-3 first:border-0 first:pt-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {r.shop_name}{" "}
                      <span className="text-xs text-[var(--muted)]">/{r.shop_slug}</span>
                    </p>
                    <p className="mt-1 text-sm">
                      {getShopProfile(r.current_type).en} →{" "}
                      <span className="font-semibold">{getShopProfile(r.requested_type).en}</span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{r.reason}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {new Date(r.created_at).toLocaleString()}
                      {r.admin_note ? ` · note: ${r.admin_note}` : ""}
                    </p>
                  </div>
                  {r.status === "pending" ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busy}
                        onClick={() => void review(r.id, true)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => void review(r.id, false)}
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs capitalize text-[var(--muted)]">{r.status}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
