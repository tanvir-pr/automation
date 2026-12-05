import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { storageGet, storageSet } from "./storage";

export type Lang = "en" | "bn";

const STORAGE_KEY = "dokan_lang";

const dict = {
  en: {
    "tab.home": "Home",
    "tab.pos": "Sale",
    "tab.products": "Stock",
    "tab.more": "More",
    "more.title": "More",
    "more.menu": "Menu",
    "more.sales": "Sales",
    "more.stock": "Stock",
    "more.people": "People",
    "more.money": "Money",
    "more.tools": "Tools",
    "more.account": "Account",
    "nav.sales": "Sales",
    "nav.quotations": "Quotations",
    "nav.returns": "Returns",
    "nav.labels": "Barcode labels",
    "nav.costs": "Costs / loss",
    "nav.coupons": "Coupons",
    "nav.shifts": "Shifts",
    "nav.purchases": "Purchases",
    "nav.suppliers": "Suppliers",
    "nav.stock": "Stock count",
    "nav.customers": "Customers",
    "nav.money": "Money",
    "nav.commissions": "Commission",
    "nav.insights": "Insights",
    "nav.logistics": "Vans",
    "nav.ops": "SMS / Ops",
    "nav.automation": "Shop alerts",
    "nav.chat": "AI helper",
    "nav.billing": "Billing",
    "nav.settings": "Settings",
    "settings.title": "Settings",
    "settings.subtitle": "Appearance, language, shop, and team",
    "settings.appearance": "Appearance",
    "settings.theme": "Theme",
    "settings.language": "Language",
    "settings.shop": "Shop profile",
    "settings.account": "Account",
    "settings.features": "Features",
    "settings.staff": "Staff",
    "settings.shopType": "Shop type",
    "settings.invite": "Invite staff",
    "settings.saveShop": "Save shop",
    "settings.logout": "Log out",
    "settings.shopSaved": "Shop profile saved",
    "lang.en": "English",
    "lang.bn": "Bangla",
  },
  bn: {
    "tab.home": "হোম",
    "tab.pos": "সেল",
    "tab.products": "স্টক",
    "tab.more": "আরও",
    "more.title": "আরও",
    "more.menu": "মেনু",
    "more.sales": "সেল",
    "more.stock": "স্টক",
    "more.people": "মানুষ",
    "more.money": "টাকা",
    "more.tools": "টুলস",
    "more.account": "অ্যাকাউন্ট",
    "nav.sales": "সেল / বিল",
    "nav.quotations": "কোটেশন",
    "nav.returns": "রিটার্ন",
    "nav.labels": "বারকোড লেবেল",
    "nav.costs": "খরচ / লস",
    "nav.coupons": "কুপন",
    "nav.shifts": "শিফট",
    "nav.purchases": "পারচেজ",
    "nav.suppliers": "সাপ্লায়ার",
    "nav.stock": "স্টক কাউন্ট",
    "nav.customers": "কাস্টমার",
    "nav.money": "টাকা / ওয়ালেট",
    "nav.commissions": "কমিশন",
    "nav.insights": "ইনসাইট",
    "nav.logistics": "ভ্যান",
    "nav.ops": "SMS / অপস",
    "nav.automation": "অ্যালার্ট",
    "nav.chat": "AI হেল্পার",
    "nav.billing": "বিলিং",
    "nav.settings": "সেটিংস",
    "settings.title": "সেটিংস",
    "settings.subtitle": "থিম, ভাষা, দোকান ও টিম",
    "settings.appearance": "দেখা ও ভাষা",
    "settings.theme": "থিম",
    "settings.language": "ভাষা",
    "settings.shop": "দোকান প্রোফাইল",
    "settings.account": "অ্যাকাউন্ট",
    "settings.features": "ফিচার",
    "settings.staff": "স্টাফ",
    "settings.shopType": "দোকানের ধরন",
    "settings.invite": "স্টাফ ইনভাইট",
    "settings.saveShop": "সেভ করুন",
    "settings.logout": "লগ আউট",
    "settings.shopSaved": "দোকান প্রোফাইল সেভ হয়েছে",
    "lang.en": "English",
    "lang.bn": "বাংলা",
  },
} as const;

export type MsgKey = keyof (typeof dict)["en"];

type I18nState = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: MsgKey) => string;
  bn: boolean;
};

const I18nContext = createContext<I18nState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("bn");

  useEffect(() => {
    void storageGet(STORAGE_KEY).then((raw) => {
      if (raw === "en" || raw === "bn") setLangState(raw);
    });
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    void storageSet(STORAGE_KEY, next);
  }, []);

  const t = useCallback(
    (key: MsgKey) => dict[lang][key] ?? dict.en[key] ?? key,
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLang, t, bn: lang === "bn" }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}
