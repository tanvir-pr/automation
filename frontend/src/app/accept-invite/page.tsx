"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, setToken } from "@/lib/api";
import { Alert } from "@/components/ui";

function AcceptInviteForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        `${(process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "")}/api/v1/auth/accept-invite`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, name, password }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.detail || "Invite failed");
      setToken(data.access_token);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invite failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel mx-auto w-full max-w-md space-y-3 p-6">
      <h1 className="text-lg font-semibold">Accept invite</h1>
      {!token ? <Alert>Missing invite token</Alert> : null}
      <label className="field-label">
        Your name
        <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label className="field-label">
        Password
        <input
          className="field mt-1"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
        />
      </label>
      {error ? <Alert>{error}</Alert> : null}
      <button className="btn btn-primary w-full" type="submit" disabled={busy || !token}>
        Join shop
      </button>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--canvas)] px-4">
      <Suspense fallback={<p className="text-sm text-[var(--muted)]">Loading…</p>}>
        <AcceptInviteForm />
      </Suspense>
    </main>
  );
}
