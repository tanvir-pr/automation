"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApiError, api, setToken } from "@/lib/api";
import { Alert } from "@/components/ui";

function AcceptInviteForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const tok = await api.acceptInvite({
        token,
        name: name.trim(),
        password,
      });
      setToken(tok.access_token);
      const me = await api.me();
      window.location.href = me.role === "staff" ? "/pos" : "/dashboard";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invite failed");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="panel mx-auto w-full max-w-md space-y-3 p-6">
      <h1 className="text-lg font-semibold">Accept invite</h1>
      <p className="text-xs text-[var(--muted)]">
        Staff join POS; managers get the full portal.
      </p>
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
          minLength={8}
          title="Min 8 chars, letter + number"
        />
      </label>
      {error ? <Alert>{error}</Alert> : null}
      <button className="btn btn-primary w-full" type="submit" disabled={busy || !token}>
        {busy ? "Joining…" : "Join shop"}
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
