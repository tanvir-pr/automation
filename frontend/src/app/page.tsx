"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { LanguageSwitch, useI18n } from "@/lib/i18n";
import { ThemeSwitch } from "@/lib/theme";

const FEATURES = [
  {
    en: "Counter-ready POS",
    bn: "কাউন্টার-রেডি POS",
    enBody: "Fast checkout, dues, coupons, and receipts — built for busy shop floors.",
    bnBody: "দ্রুত বিক্রি, বাকি, কুপন ও রসিদ — ব্যস্ত দোকানের জন্য তৈরি।",
  },
  {
    en: "Stock you can trust",
    bn: "বিশ্বস্ত স্টক",
    enBody: "Purchases, low-stock alerts, barcodes, and expiry in one calm workspace.",
    bnBody: "কেনা, লো-স্টক অ্যালার্ট, বারকোড ও এক্সপায়ারি — এক জায়গায় পরিষ্কার হিসাব।",
  },
  {
    en: "Ask your shop AI",
    bn: "AI-কে জিজ্ঞেস করুন",
    enBody: "Live answers on sales, stock, and dues — without digging through ledgers.",
    bnBody: "বিক্রি, স্টক ও বাকি — লেজার খুঁজে না দেখেই লাইভ উত্তর।",
  },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { lang } = useI18n();
  const bn = lang === "bn";

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <p className="text-sm text-[var(--muted)]">
          {bn ? "লোড হচ্ছে…" : "Loading Dokan…"}
        </p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <p className="text-sm text-[var(--muted)]">
          {bn ? "ড্যাশবোর্ডে যাচ্ছি…" : "Opening dashboard…"}
        </p>
      </main>
    );
  }

  return (
    <main>
      <section className="landing-hero">
        <header className="landing-nav">
          <p className="brand landing-brand">Dokan</p>
          <div className="flex items-center gap-2">
            <ThemeSwitch tone="dark" />
            <LanguageSwitch tone="dark" />
            <Link href="/login" className="btn btn-ghost-on-dark btn-sm hidden sm:inline-flex">
              {bn ? "লগইন" : "Log in"}
            </Link>
          </div>
        </header>

        <div className="landing-stage">
        <div className="landing-copy rise-in">
          <p className="landing-kicker">
            <span className="pulse-dot" style={{ background: "#5eead4" }} />
            {bn ? "দোকানের POS + AI সহায়ক" : "Shop POS + AI assistant"}
          </p>
          <h1 className="landing-title">
            {bn ? "আপনার দোকান, পরিষ্কার হিসাব।" : "Your shop. Clear books."}
          </h1>
          <p className="landing-sub">
            {bn
              ? "স্টেশনারি ও জেনারেল স্টোরের জন্য তৈরি — বিক্রি, স্টক ও বাকি এক পোর্টালে।"
              : "Built for stationery and general stores — sell, stock, and dues in one calm portal."}
          </p>
          <div className="landing-cta">
            <Link href="/login" className="btn btn-on-dark">
              {bn ? "ফ্রি শুরু করুন" : "Start free"}
            </Link>
            <Link href="/pricing" className="btn btn-ghost-on-dark">
              {bn ? "প্ল্যান দেখুন" : "See plans"}
            </Link>
          </div>
        </div>
        <div className="landing-mock rise-in" aria-hidden>
          <div className="pos-preview">
            <div className="pos-preview-bar">
              <div>
                <p className="text-[0.7rem] font-bold uppercase tracking-wide text-[#5B736F]">POS</p>
                <p className="text-sm font-extrabold tracking-tight">Rahim Store</p>
              </div>
              <span className="rounded-full bg-[#CCFBF1] px-2.5 py-1 text-[0.7rem] font-bold text-[#0F766E]">
                {bn ? "শিফট খোলা" : "Shift open"}
              </span>
            </div>
            <div className="pos-preview-grid">
              {(bn
                ? [
                    ["খাতা A4", "৳45"],
                    ["কলম", "৳12"],
                    ["ইরেজার", "৳8"],
                    ["স্ট্যাপলার", "৳90"],
                  ]
                : [
                    ["Notebook A4", "৳45"],
                    ["Pen", "৳12"],
                    ["Eraser", "৳8"],
                    ["Stapler", "৳90"],
                  ]
              ).map(([name, price]) => (
                <div key={name} className="pos-preview-tile">
                  <p className="text-[0.78rem] font-bold">{name}</p>
                  <p className="mt-2 text-sm font-extrabold">{price}</p>
                </div>
              ))}
            </div>
            <div className="pos-preview-pay">{bn ? "পে · ৳155" : "Pay · ৳155"}</div>
          </div>
        </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-section-inner">
          <h2 className="page-title">
            {bn ? "কেন Dokan" : "Why shop owners stay"}
          </h2>
          <p className="page-sub">
            {bn
              ? "কাউন্টারে দ্রুত, অফিসে পরিষ্কার — কোনো অতিরিক্ত ঝামেলা নয়।"
              : "Fast at the counter, clear in the back office — without clutter."}
          </p>
          <div className="feature-grid mt-8">
            {FEATURES.map((f) => (
              <article key={f.en} className="feature-tile fade-up">
                <h3>{bn ? f.bn : f.en}</h3>
                <p>{bn ? f.bnBody : f.enBody}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section pt-0">
        <div className="landing-section-inner panel p-6 md:flex md:items-center md:justify-between md:gap-8 md:p-8">
          <div>
            <h2 className="page-title">
              {bn ? "আজই দোকান খুলুন" : "Open your shop today"}
            </h2>
            <p className="page-sub">
              {bn
                ? "১ মাসের অ্যাক্সেস দিয়ে শুরু — পণ্য যোগ করুন, বিক্রি শুরু করুন।"
                : "Start with one month of access — add products and take your first sale."}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 md:mt-0">
            <Link href="/login" className="btn btn-primary">
              {bn ? "দোকান তৈরি" : "Create shop"}
            </Link>
            <Link href="/pricing" className="btn btn-ghost">
              {bn ? "মূল্য" : "Pricing"}
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] px-5 py-6 text-sm text-[var(--muted)]">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3">
          <p className="brand text-base text-[var(--ink)]">Dokan</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/pricing">{bn ? "মূল্য" : "Pricing"}</Link>
            <Link href="/tos">{bn ? "শর্তাবলি" : "Terms"}</Link>
            <Link href="/privacy">{bn ? "গোপনীয়তা" : "Privacy"}</Link>
            <Link href="/login">{bn ? "লগইন" : "Log in"}</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
