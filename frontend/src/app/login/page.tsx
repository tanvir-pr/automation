"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LanguageSwitch, useI18n } from "@/lib/i18n";
import { ThemeSwitch } from "@/lib/theme";
import { BdAddressFields } from "@/components/BdAddressFields";
import { Alert } from "@/components/ui";
import {
  BUSINESS_TYPE_LIST,
  type BusinessType,
  getShopProfile,
} from "@/lib/shopProfiles";

type SignupStep = "type" | "shop" | "contact";

export default function LoginPage() {
  const { user, loading, login, signupShop } = useAuth();
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [signupStep, setSignupStep] = useState<SignupStep>("type");
  const [businessType, setBusinessType] = useState<BusinessType | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [unionName, setUnionName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  const selected = businessType ? getShopProfile(businessType) : null;

  function goSignup() {
    setMode("signup");
    setSignupStep(businessType ? (shopName ? "contact" : "shop") : "type");
    setError("");
  }

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("login.failed"));
    } finally {
      setBusy(false);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!businessType) {
      setError(bn ? "আগে ক্যাটাগরি বেছে নিন" : "Pick a category first");
      setSignupStep("type");
      return;
    }
    if (!shopName.trim()) {
      setError(bn ? "দোকানের নাম দিন" : "Enter shop name");
      setSignupStep("shop");
      return;
    }
    if (!phone.trim()) {
      setError(bn ? "মোবাইল নম্বর দিন" : "Enter phone number");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signupShop({
        shop_name: shopName.trim(),
        owner_name: ownerName.trim() || shopName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        address: address.trim() || undefined,
        division: division.trim() || undefined,
        district: district.trim() || undefined,
        upazila: upazila.trim() || undefined,
        union_name: unionName.trim() || undefined,
        business_type: businessType,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("login.failed"));
    } finally {
      setBusy(false);
    }
  }

  const stepIndex = signupStep === "type" ? 1 : signupStep === "shop" ? 2 : 3;

  return (
    <main className="auth-shell min-h-screen">
      <div className="absolute right-4 top-4 z-10 flex items-center gap-2 md:right-6 md:top-6">
        <ThemeSwitch />
        <LanguageSwitch />
      </div>

      {mode === "signup" ? (
        <div className="mx-auto max-w-5xl px-4 py-10 fade-up md:px-6 md:py-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <Link href="/" className="brand text-3xl tracking-tight text-[var(--ink)]">
                Dokan
              </Link>
              <h1 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
                {signupStep === "type"
                  ? bn
                    ? "১ · দোকানের ক্যাটাগরি"
                    : "1 · Shop category"
                  : signupStep === "shop"
                    ? bn
                      ? "২ · দোকানের নাম"
                      : "2 · Shop name"
                    : bn
                      ? "৩ · যোগাযোগ ও অ্যাকাউন্ট"
                      : "3 · Contact & account"}
              </h1>
              <p className="mt-1 max-w-xl text-sm text-[var(--muted)]">
                {bn
                  ? "ধাপে ধাপে তথ্য দিন — তৈরির পর লোগো ও সেটআপ চেকলিস্ট দেখাবে।"
                  : "Step by step — after create you’ll get a logo & setup checklist."}
              </p>
            </div>
            <div className="auth-steps" aria-label="Signup progress">
              {[1, 2, 3].map((n) => (
                <span key={n} className="auth-step-dot" data-active={stepIndex >= n ? "true" : "false"}>
                  {n}
                </span>
              ))}
            </div>
          </div>

          {signupStep === "type" ? (
            <>
              <div className="shop-type-grid">
                {BUSINESS_TYPE_LIST.map((p) => (
                  <article
                    key={p.id}
                    className="shop-type-card"
                    style={{ ["--shop-accent" as string]: p.accent }}
                  >
                    <h2 className="text-base font-semibold">{bn ? p.bn : p.en}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                      {bn ? p.blurbBn : p.blurbEn}
                    </p>
                    <p className="mt-3 text-xs font-medium text-[var(--ink-soft)]">
                      {bn ? p.examplesBn : p.examplesEn}
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary mt-4 w-full"
                      onClick={() => {
                        setBusinessType(p.id);
                        setSignupStep("shop");
                        setError("");
                      }}
                    >
                      {bn ? "এই ক্যাটাগরি" : "Use this category"}
                    </button>
                  </article>
                ))}
              </div>
              <p className="mt-8 text-center text-sm text-[var(--muted)]">
                {bn ? "আগে থেকে অ্যাকাউন্ট আছে?" : "Already have an account?"}{" "}
                <button type="button" className="font-semibold text-[var(--accent)]" onClick={() => setMode("login")}>
                  {bn ? "লগইন" : "Login"}
                </button>
              </p>
            </>
          ) : null}

          {signupStep === "shop" && selected ? (
            <form
              className="auth-panel panel mx-auto max-w-lg space-y-4 p-6 fade-up-delay"
              onSubmit={(e) => {
                e.preventDefault();
                if (!shopName.trim()) {
                  setError(bn ? "দোকানের নাম দিন" : "Enter shop name");
                  return;
                }
                setError("");
                setSignupStep("contact");
              }}
            >
              <div
                className="rounded-[14px] border px-3 py-2.5"
                style={{
                  borderColor: `color-mix(in srgb, ${selected.accent} 35%, var(--line))`,
                  background: `color-mix(in srgb, ${selected.accent} 10%, transparent)`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{bn ? selected.bn : selected.en}</p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {bn ? selected.examplesBn : selected.examplesEn}
                    </p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSignupStep("type")}>
                    {bn ? "বদলান" : "Change"}
                  </button>
                </div>
              </div>

              <label className="field-label">
                {bn ? "দোকানের নাম *" : "Shop name *"}
                <input
                  className="field mt-1.5 text-base font-semibold"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  required
                  autoFocus
                  placeholder={bn ? "যেমন: রহিম স্টোর" : "e.g. Rahim Store"}
                />
              </label>

              <label className="field-label">
                {bn ? "মালিকের নাম" : "Owner name"}
                <input
                  className="field mt-1.5"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder={bn ? "ঐচ্ছিক — না দিলে দোকানের নাম" : "Optional — defaults to shop name"}
                />
              </label>

              {error ? <Alert>{error}</Alert> : null}

              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setSignupStep("type")}>
                  {bn ? "পেছনে" : "Back"}
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {bn ? "পরবর্তী · যোগাযোগ" : "Next · Contact"}
                </button>
              </div>
            </form>
          ) : null}

          {signupStep === "contact" && selected ? (
            <form
              className="auth-panel panel mx-auto max-w-lg space-y-3 p-6 fade-up-delay"
              onSubmit={(e) => void onCreate(e)}
            >
              <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm">
                <p className="font-semibold">{shopName}</p>
                <p className="text-xs text-[var(--muted)]">
                  {bn ? selected.bn : selected.en}
                  {ownerName ? ` · ${ownerName}` : ""}
                </p>
              </div>

              <label className="field-label">
                {bn ? "মোবাইল *" : "Phone *"}
                <input
                  className="field mt-1.5"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  inputMode="tel"
                  placeholder="01XXXXXXXXX"
                  autoFocus
                />
              </label>

              <label className="field-label">
                {bn ? "ইমেইল *" : "Email *"}
                <input
                  className="field mt-1.5"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="username"
                />
              </label>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {bn ? "ঠিকানা (রসিদে দেখাবে)" : "Address (shows on receipt)"}
                </p>
                <BdAddressFields
                  bn={bn}
                  value={{
                    division,
                    district,
                    upazila,
                    union_name: unionName,
                    address,
                  }}
                  onChange={(next) => {
                    setDivision(next.division);
                    setDistrict(next.district);
                    setUpazila(next.upazila);
                    setUnionName(next.union_name || "");
                    setAddress(next.address);
                  }}
                />
              </div>

              <label className="field-label">
                {bn ? "পাসওয়ার্ড *" : "Password *"}
                <input
                  className="field mt-1.5"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  title="Min 8 chars, letter + number"
                />
                <span className="mt-1 block text-[0.7rem] text-[var(--muted)]">
                  {bn ? "কমপক্ষে ৮ অক্ষর + অক্ষর ও সংখ্যা" : "At least 8 chars with a letter and a number"}
                </span>
              </label>

              <p className="text-xs text-[var(--muted)]">
                {bn
                  ? "তৈরির পর লোগো আপলোড, পণ্য যোগ, শিফট খোলা — সেটআপ চেকলিস্ট দেখাবে।"
                  : "After create: upload logo, add products, open shift — setup checklist appears."}
              </p>

              {error ? <Alert>{error}</Alert> : null}

              <div className="flex gap-2 pt-1">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setSignupStep("shop")}>
                  {bn ? "পেছনে" : "Back"}
                </button>
                <button className="btn btn-primary flex-1" type="submit" disabled={busy}>
                  {busy ? t("login.submitting") : bn ? "দোকান তৈরি করুন" : "Create shop"}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : (
        <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 px-5 py-12 md:grid-cols-[1.05fr_0.95fr] md:px-8">
          <div className="fade-up hidden md:block">
            <Link href="/" className="brand text-4xl tracking-tight text-[var(--ink)]">
              Dokan
            </Link>
            <h1 className="mt-5 text-[2.15rem] font-extrabold leading-[1.12] tracking-tight">
              {bn ? "কাউন্টারে দ্রুত, হিসাবে পরিষ্কার।" : "Fast at the counter. Clear in the books."}
            </h1>
            <p className="mt-3 max-w-md text-[0.95rem] leading-relaxed text-[var(--muted)]">
              {bn
                ? "ক্যাটাগরি বেছে নিন, দোকানের তথ্য দিন, লোগো বসান — রসিদ ও পোর্টালে ব্র্যান্ড দেখাবে।"
                : "Pick a category, add shop details, set your logo — brand shows on receipts and the portal."}
            </p>
            <ul className="mt-7 space-y-3 text-sm text-[var(--ink-soft)]">
              {[
                bn ? "১০ ধরনের দোকান প্রোফাইল" : "10 shop-type profiles",
                bn ? "শিফট + ক্যাশ ক্লোজ" : "Shifts + cash close",
                bn ? "বাকি, কুপন, কোটেশন" : "Dues, coupons, quotations",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--accent-soft)] text-[0.7rem] font-bold text-[var(--accent)]">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={(e) => void onLogin(e)} className="panel auth-panel fade-up-delay p-6 shadow-[var(--shadow)] md:p-8">
            <div className="mb-5 md:hidden">
              <Link href="/" className="brand text-3xl tracking-tight">
                Dokan
              </Link>
              <p className="mt-1 text-sm text-[var(--muted)]">{t("login.tagline")}</p>
            </div>

            <div className="mb-5 seg w-full">
              <button type="button" className="seg-btn flex-1" data-active="true">
                {bn ? "লগইন" : "Login"}
              </button>
              <button type="button" className="seg-btn flex-1" data-active="false" onClick={goSignup}>
                {bn ? "দোকান তৈরি" : "Create shop"}
              </button>
            </div>

            <h2 className="text-xl font-bold tracking-tight">{t("login.title")}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{t("login.subtitle")}</p>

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
                autoComplete="current-password"
                minLength={1}
              />
            </label>

            {error ? (
              <div className="mt-3">
                <Alert>{error}</Alert>
              </div>
            ) : null}

            <button className="btn btn-primary mt-5 w-full" type="submit" disabled={busy}>
              {busy ? t("login.submitting") : t("login.submit")}
            </button>

            <p className="mt-4 text-center text-sm text-[var(--muted)]">
              {bn ? "নতুন দোকান?" : "New shop?"}{" "}
              <button type="button" className="font-semibold text-[var(--accent)]" onClick={goSignup}>
                {bn ? "রেজিস্টার" : "Register"}
              </button>
            </p>
          </form>
        </div>
      )}
    </main>
  );
}
