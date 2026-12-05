"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LanguageSwitch, useI18n } from "@/lib/i18n";
import { ThemeSwitch } from "@/lib/theme";
import { Alert } from "@/components/ui";

export default function LoginPage() {
  const { user, loading, login, signupShop } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await signupShop({
          shop_name: shopName.trim(),
          owner_name: ownerName.trim() || shopName.trim(),
          email: email.trim(),
          password,
        });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("login.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--canvas)]">
      <div className="absolute right-4 top-4 flex items-center gap-2 md:right-6 md:top-6">
        <ThemeSwitch />
        <LanguageSwitch />
      </div>

      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-8">
          <p className="brand text-2xl">Dokan</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{t("login.tagline")}</p>
        </div>

        <form onSubmit={onSubmit} className="panel p-6">
          <div className="mb-4 flex gap-2 text-sm">
            <button
              type="button"
              className={`rounded px-3 py-1 ${mode === "login" ? "bg-[var(--accent)] text-white" : "bg-[var(--panel)]"}`}
              onClick={() => setMode("login")}
            >
              Login
            </button>
            <button
              type="button"
              className={`rounded px-3 py-1 ${mode === "signup" ? "bg-[var(--accent)] text-white" : "bg-[var(--panel)]"}`}
              onClick={() => setMode("signup")}
            >
              Create shop
            </button>
          </div>

          <h1 className="text-lg font-semibold">
            {mode === "login" ? t("login.title") : "Create your shop"}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {mode === "login"
              ? t("login.subtitle")
              : "Signup creates a shop and an owner admin account."}
          </p>

          {mode === "signup" ? (
            <>
              <label className="field-label mt-5">
                Shop name
                <input
                  className="field mt-1.5"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  required
                />
              </label>
              <label className="field-label mt-3">
                Owner name
                <input
                  className="field mt-1.5"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  required
                />
              </label>
            </>
          ) : null}

          <label className="field-label mt-5">
            {t("login.email")}
            <input
              className="field mt-1.5"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
          </label>

          <label className="field-label mt-3">
            {t("login.password")}
            <input
              className="field mt-1.5"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={6}
            />
          </label>

          {error ? (
            <div className="mt-3">
              <Alert>{error}</Alert>
            </div>
          ) : null}

          <button className="btn btn-primary mt-5 w-full" type="submit" disabled={busy}>
            {busy
              ? t("login.submitting")
              : mode === "login"
                ? t("login.submit")
                : "Create shop"}
          </button>

          <p className="mt-4 text-center text-xs text-[var(--muted)]">
            <a href="/pricing" className="underline">
              Pricing
            </a>
            {" · "}
            <a href="/tos" className="underline">
              Terms
            </a>
            {" · "}
            <a href="/privacy" className="underline">
              Privacy
            </a>
            {" · "}
            <a href="https://wa.me/8801700000000" className="underline">
              Support
            </a>
          </p>
        </form>
      </div>
    </main>
  );
}
