"use client";

import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { getProductForm } from "@/lib/productForms";
import { getShopProfile } from "@/lib/shopProfiles";

type TipKind = "stock" | "customers" | "purchases";

export function SectionTip({ kind }: { kind: TipKind }) {
  const { user } = useAuth();
  const { lang } = useI18n();
  const bn = lang === "bn";
  const profile = getShopProfile(user?.shop?.business_type);
  const form = getProductForm(user?.shop?.business_type);
  const text =
    kind === "stock"
      ? bn
        ? form.stockTipBn
        : form.stockTipEn
      : kind === "customers"
        ? bn
          ? form.customerTipBn
          : form.customerTipEn
        : bn
          ? form.purchaseTipBn
          : form.purchaseTipEn;

  return (
    <div
      className="rounded-[14px] border px-3 py-2.5 text-sm"
      style={{
        borderColor: `color-mix(in srgb, ${profile.accent} 30%, var(--line))`,
        background: `color-mix(in srgb, ${profile.accent} 8%, transparent)`,
      }}
    >
      <p className="text-xs font-semibold" style={{ color: profile.accent }}>
        {bn ? profile.bn : profile.en}
      </p>
      <p className="mt-0.5 text-[var(--ink-soft)]">{text}</p>
    </div>
  );
}
