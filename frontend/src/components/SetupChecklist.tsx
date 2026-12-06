"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fileToLogoDataUrl } from "@/lib/image";
import { useI18n } from "@/lib/i18n";
import { getShopProfile } from "@/lib/shopProfiles";
import { Alert } from "@/components/ui";

const HIDE_KEY = "dokan_setup_hide";

export function SetupChecklist({ forceOpen = false }: { forceOpen?: boolean }) {
  const { user, refresh } = useAuth();
  const { lang } = useI18n();
  const bn = lang === "bn";
  const profile = getShopProfile(user?.shop?.business_type);
  const [hidden, setHidden] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      if (forceOpen) {
        sessionStorage.removeItem("dokan_just_created");
        localStorage.removeItem(HIDE_KEY);
        setHidden(false);
        return;
      }
      setHidden(localStorage.getItem(HIDE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, [forceOpen]);

  const shop = user?.shop;
  const checks = useMemo(() => {
    const hasLogo = Boolean(shop?.logo_url);
    const hasPhone = Boolean(shop?.phone);
    const hasAddress = Boolean(shop?.address);
    return [
      {
        id: "logo",
        done: hasLogo,
        en: "Add shop logo (receipt + sidebar)",
        bn: "দোকানের লোগো যোগ করুন (রসিদ + সাইডবার)",
        href: "/settings#shop-brand",
      },
      {
        id: "address",
        done: hasAddress,
        en: "Add shop address",
        bn: "দোকানের ঠিকানা যোগ করুন",
        href: "/settings#shop-brand",
      },
      {
        id: "phone",
        done: hasPhone,
        en: "Confirm shop phone",
        bn: "মোবাইল নিশ্চিত করুন",
        href: "/settings#shop-brand",
      },
      ...profile.onboard.map((s) => ({
        id: s.id,
        done: false,
        local: true as const,
        en: s.en,
        bn: s.bn,
        href: s.href,
      })),
    ];
  }, [shop?.logo_url, shop?.phone, shop?.address, profile.onboard]);

  const [localDone, setLocalDone] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem("dokan_onboard_done");
      if (raw) setLocalDone(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      /* ignore */
    }
  }, []);

  const rows = checks.map((c) => ({
    ...c,
    done: "local" in c && c.local ? Boolean(localDone[c.id]) : c.done,
  }));
  const remaining = rows.filter((r) => !r.done).length;
  const allDone = remaining === 0;

  if (hidden || !user || allDone) return null;

  async function onLogo(file: File | null) {
    if (!file) return;
    setLogoBusy(true);
    setError("");
    setMsg("");
    try {
      const logo_url = await fileToLogoDataUrl(file);
      await api.updateShopProfile({ logo_url });
      await refresh();
      setMsg(bn ? "লোগো সেভ হয়েছে — রসিদ ও লগইনে দেখাবে" : "Logo saved — shows on receipt & portal");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Logo upload failed");
    } finally {
      setLogoBusy(false);
    }
  }

  function markLocal(id: string) {
    const next = { ...localDone, [id]: true };
    setLocalDone(next);
    localStorage.setItem("dokan_onboard_done", JSON.stringify(next));
  }

  return (
    <section className="panel setup-panel space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
            {bn ? "সেটআপ চেকলিস্ট" : "Setup checklist"}
          </p>
          <h2 className="mt-1 text-base font-semibold">
            {bn
              ? `${shop?.name || "দোকান"} — এগুলো সেট করুন`
              : `${shop?.name || "Your shop"} — finish these`}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {bn
              ? `${remaining} বাকি · লোগো রসিদে ও সাইডবারে দেখাবে`
              : `${remaining} left · logo appears on receipt and sidebar`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            localStorage.setItem(HIDE_KEY, "1");
            setHidden(true);
          }}
        >
          {bn ? "পরে করব" : "Later"}
        </button>
      </div>

      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-3">
        {shop?.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shop.logo_url} alt="" className="shop-logo-preview" />
        ) : (
          <div className="shop-logo-placeholder">{bn ? "লোগো" : "Logo"}</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{bn ? "রসিদের লোগো" : "Receipt logo"}</p>
          <p className="text-xs text-[var(--muted)]">
            {bn ? "স্কয়ার ইমেজ ভালো কাজ করে (JPG/PNG)" : "Square image works best (JPG/PNG)"}
          </p>
          <label className="btn btn-ghost btn-sm mt-2 inline-flex cursor-pointer">
            {logoBusy ? (bn ? "আপলোড…" : "Uploading…") : bn ? "লোগো বেছে নিন" : "Choose logo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={logoBusy}
              onChange={(e) => void onLogo(e.target.files?.[0] || null)}
            />
          </label>
        </div>
      </div>

      <ol className="space-y-2">
        {rows.map((row, i) => (
          <li key={row.id}>
            <Link
              href={row.href}
              className="setup-row"
              data-done={row.done ? "true" : "false"}
              onClick={() => {
                if ("local" in row || row.id === "logo" || row.id === "address" || row.id === "phone") {
                  /* profile steps update from API */
                }
                if (profile.onboard.some((s) => s.id === row.id)) markLocal(row.id);
              }}
            >
              <span className="setup-num">{row.done ? "✓" : i + 1}</span>
              <span className="text-sm font-semibold">{bn ? row.bn : row.en}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
