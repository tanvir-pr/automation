"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { LanguageSwitch, useI18n } from "@/lib/i18n";
import { ThemeSwitch } from "@/lib/theme";
import { flushOfflineQueue, getOfflineQueue } from "@/lib/offline";
import { getShopProfile } from "@/lib/shopProfiles";

type NavItem = { href: string; en: string; bn: string; icon: string };

const ICONS: Record<string, ReactNode> = {
  dashboard: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  pos: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16l-1.2 11.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 7Z" />
      <path d="M9 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  ),
  quote: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M7 8h10M7 12h7M7 16h5" />
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  ),
  sales: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 15l3-4 3 2 4-6" />
    </svg>
  ),
  returns: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z" />
      <path d="M12 12v9M3 8.5l9 3.5 9-3.5" />
    </svg>
  ),
  labels: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h2M8 7h2M12 7h2M4 11h2M8 11h1M4 15h3M9 15h2" />
      <rect x="3" y="4" width="18" height="16" rx="2" />
    </svg>
  ),
  purchases: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 7h18l-1.5 10.5a2 2 0 0 1-2 1.5H6.5a2 2 0 0 1-2-1.5L3 7Z" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  ),
  suppliers: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 21h18" />
      <path d="M5 21V8l7-4 7 4v13" />
      <path d="M9 21v-6h6v6" />
    </svg>
  ),
  stock: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16v12H4z" />
      <path d="M8 7V5h8v2" />
      <path d="M8 12h8M8 16h5" />
    </svg>
  ),
  customers: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5" />
      <path d="M16 8a3 3 0 1 1 0 6" />
      <path d="M19 19c0-2 1-3.5 3-4.2" />
    </svg>
  ),
  coupons: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 9a2 2 0 0 0 0 6v3h16v-3a2 2 0 0 0 0-6V6H4v3Z" />
      <path d="M12 8v8" strokeDasharray="2 3" />
    </svg>
  ),
  shifts: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </svg>
  ),
  commissions: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3v18" />
      <path d="M8 7h5.5a2.5 2.5 0 0 1 0 5H9.5a2.5 2.5 0 0 0 0 5H16" />
    </svg>
  ),
  costs: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 15h3M14 15h4" />
    </svg>
  ),
  insights: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 19V5M4 19h16" />
      <rect x="7" y="11" width="3" height="5" rx="0.5" />
      <rect x="12" y="8" width="3" height="8" rx="0.5" />
      <rect x="17" y="6" width="3" height="10" rx="0.5" />
    </svg>
  ),
  vans: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 16V8h11v8" />
      <path d="M14 10h4l3 3v3h-7" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  ),
  ops: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 6h16M4 12h10M4 18h14" />
      <circle cx="18" cy="12" r="2" />
    </svg>
  ),
  alerts: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 4a6 6 0 0 1 6 6v3l1.5 2.5H4.5L6 13v-3a6 6 0 0 1 6-6Z" />
      <path d="M10 18a2 2 0 0 0 4 0" />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 18 3 21V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5Z" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  ),
  billing: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h3" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.3.6.9 1 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  ),
  menu: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  ),
  people: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5" />
      <path d="M17 11a2.5 2.5 0 1 0 0-5" />
      <path d="M21 19c0-2.2-1.3-3.8-3.2-4.5" />
    </svg>
  ),
};

const GROUPS: { en: string; bn: string; items: NavItem[] }[] = [
  {
    en: "Sell",
    bn: "বিক্রি",
    items: [
      { href: "/dashboard", en: "Dashboard", bn: "ড্যাশবোর্ড", icon: "dashboard" },
      { href: "/pos", en: "Quick sale", bn: "দ্রুত বিক্রি", icon: "pos" },
      { href: "/quotations", en: "Quotations", bn: "কোটেশন", icon: "quote" },
      { href: "/sales", en: "Sales", bn: "বিক্রি", icon: "sales" },
      { href: "/returns", en: "Returns", bn: "রিটার্ন", icon: "returns" },
    ],
  },
  {
    en: "Stock",
    bn: "স্টক",
    items: [
      { href: "/products", en: "Products · Add", bn: "পণ্য · যোগ", icon: "products" },
      { href: "/labels", en: "Barcode labels", bn: "বারকোড লেবেল", icon: "labels" },
      { href: "/purchases", en: "Purchases", bn: "কেনা", icon: "purchases" },
      { href: "/suppliers", en: "Suppliers", bn: "সাপ্লায়ার", icon: "suppliers" },
      { href: "/stock", en: "Stock count", bn: "স্টক গণনা", icon: "stock" },
      { href: "/costs", en: "Costs / loss", bn: "খরচ / ক্ষতি", icon: "costs" },
      { href: "/money", en: "Money / wallets", bn: "টাকা / ওয়ালেট", icon: "costs" },
    ],
  },
  {
    en: "People",
    bn: "মানুষ",
    items: [
      { href: "/customers", en: "Customers", bn: "কাস্টমার", icon: "customers" },
      { href: "/coupons", en: "Coupons", bn: "কুপন", icon: "coupons" },
      { href: "/shifts", en: "Shifts", bn: "শিফট", icon: "shifts" },
      { href: "/commissions", en: "Commission", bn: "কমিশন", icon: "commissions" },
    ],
  },
  {
    en: "More",
    bn: "আরও",
    items: [
      { href: "/insights", en: "Insights", bn: "ইনসাইট", icon: "insights" },
      { href: "/logistics", en: "Vans", bn: "ভ্যান", icon: "vans" },
      { href: "/ops", en: "SMS / Import", bn: "SMS / ইমপোর্ট", icon: "ops" },
      { href: "/automation", en: "Shop alerts", bn: "দোকান অ্যালার্ট", icon: "alerts" },
      { href: "/chat", en: "AI helper", bn: "AI সহায়ক", icon: "chat" },
    ],
  },
  {
    en: "Account",
    bn: "অ্যাকাউন্ট",
    items: [
      { href: "/billing", en: "Billing", bn: "বিলিং", icon: "billing" },
      { href: "/settings", en: "Settings", bn: "সেটিংস", icon: "settings" },
    ],
  },
];

export function PortalShell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [queued, setQueued] = useState(0);
  const profile = getShopProfile(user?.shop?.business_type);

  const staffAllowed = useMemo(
    () =>
      new Set([
        "/pos",
        "/sales",
        "/returns",
        "/products",
        "/customers",
        "/shifts",
      ]),
    [],
  );

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || user.role !== "staff") return;
    const allowed =
      staffAllowed.has(pathname) ||
      [...staffAllowed].some((h) => pathname.startsWith(`${h}/`));
    if (!allowed) router.replace("/pos");
  }, [user, pathname, router, staffAllowed]);

  useEffect(() => {
    const sync = () => {
      setQueued(getOfflineQueue().length);
      void flushOfflineQueue()
        .then(() => setQueued(getOfflineQueue().length))
        .catch(() => undefined);
    };
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.style.setProperty("--shop-accent", profile.accent);
    document.documentElement.dataset.shopType = profile.id;
    return () => {
      document.documentElement.style.removeProperty("--shop-accent");
      delete document.documentElement.dataset.shopType;
    };
  }, [profile.accent, profile.id]);

  // Only block when we have no user yet — cached session keeps portal usable while /me refreshes
  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <div className="panel rise-in w-full max-w-sm space-y-3 p-5">
          <div className="skeleton h-3 w-28" />
          <div className="skeleton h-8 w-40" />
          <div className="skeleton h-3 w-full" />
          <p className="pt-1 text-sm text-[var(--muted)]">{t("nav.checkingSession")}</p>
        </div>
      </main>
    );
  }

  const isStaff = user.role === "staff";

  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !profile.hideNav.includes(item.href))
      .filter((item) => !isStaff || staffAllowed.has(item.href))
      .map((item) => {
        if (item.href === "/pos") {
          return {
            ...item,
            en: profile.sellLabelEn,
            bn: profile.sellLabelBn,
          };
        }
        if (item.href === "/products") {
          return {
            ...item,
            en: profile.productLabelEn,
            bn: profile.productLabelBn,
          };
        }
        return item;
      }),
  })).filter((g) => g.items.length > 0);

  const nav = (
    <>
      <div className="shrink-0 border-b border-[var(--sidebar-border)] px-4 py-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          {user.shop?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.shop.logo_url} alt="" className="shop-logo-nav" />
          ) : (
            <span
              className="grid h-8 w-8 place-items-center rounded-lg text-xs font-extrabold text-white"
              style={{ background: profile.accent }}
            >
              {(user.shop?.name || "D").slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="brand truncate text-[1.05rem] text-[var(--sidebar-text)]">
              {user.shop?.name || "Dokan"}
            </p>
            <p className="truncate text-[0.7rem] font-semibold" style={{ color: profile.accent }}>
              {lang === "bn" ? profile.bn : profile.en}
            </p>
          </div>
        </Link>
        <div className="shell-user-card mt-3">
          <p className="text-sm font-semibold text-[var(--sidebar-text)]">{user.name}</p>
          {user.shop?.phone ? (
            <p className="text-xs text-[var(--muted)]">{user.shop.phone}</p>
          ) : null}
          <p className="mt-1 text-xs capitalize text-[var(--sidebar-muted)]">{user.role}</p>
        </div>
        {queued > 0 ? (
          <p className="mt-2 text-xs font-medium text-[var(--warn)]">Offline queue: {queued}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 py-3">
        {groups.map((group) => (
          <div key={group.en}>
            <p className="shell-section-label mb-1.5 px-2 text-[0.68rem] font-bold uppercase tracking-wider">
              {lang === "bn" ? group.bn : group.en}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  data-active={pathname === item.href}
                  data-highlight={profile.highlightNav.includes(item.href) ? "true" : "false"}
                >
                  <span className="nav-icon">{ICONS[item.icon]}</span>
                  <span>{lang === "bn" ? item.bn : item.en}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[var(--sidebar-border)] p-3">
        <button className="btn btn-ghost w-full" onClick={logout} type="button">
          {t("nav.signOut")}
        </button>
      </div>
    </>
  );

  const wide = pathname === "/pos" || pathname === "/labels";
  const dock = (
    isStaff
      ? ([
          { href: "/pos", en: "Sell", bn: "বিক্রি", icon: "pos" },
          { href: "/sales", en: "Sales", bn: "বিক্রি", icon: "sales" },
          { href: "/customers", en: "People", bn: "মানুষ", icon: "people" },
        ] as const)
      : ([
          { href: "/pos", en: "Sell", bn: "বিক্রি", icon: "pos" },
          { href: "/products", en: "Stock", bn: "স্টক", icon: "products" },
          { href: "/customers", en: "People", bn: "মানুষ", icon: "people" },
        ] as const)
  );

  return (
    <div className="min-h-screen md:grid md:h-dvh md:grid-cols-[248px_1fr] md:overflow-hidden">
      <aside className="shell-aside hidden md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-hidden">
        {nav}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="shell-backdrop absolute inset-0"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="shell-aside-mobile relative z-10 flex h-full w-[min(86vw,280px)] flex-col overflow-hidden">
            {nav}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-col has-mobile-dock md:h-dvh md:overflow-y-auto">
        <div className="shell-topbar flex items-center justify-between gap-3 px-3 py-2.5 md:hidden">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMobileOpen(true)}>
            <span className="nav-icon">{ICONS.menu}</span>
            {lang === "bn" ? "মেনু" : "Menu"}
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            {user.shop?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.shop.logo_url} alt="" className="shop-logo-nav-sm" />
            ) : null}
            <span className="brand text-base">{user.shop?.name || "Dokan"}</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        </div>
        <div className="shell-content" data-wide={wide ? "true" : "false"}>
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </div>
      </div>

      <nav className="mobile-dock no-print" aria-label="Quick navigation">
        {dock.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="mobile-dock-link"
            data-active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
          >
            <span className="mobile-dock-icon">{ICONS[item.icon]}</span>
            <span>{lang === "bn" ? item.bn : item.en}</span>
          </Link>
        ))}
        <button type="button" className="mobile-dock-link" onClick={() => setMobileOpen(true)}>
          <span className="mobile-dock-icon">{ICONS.menu}</span>
          <span>{lang === "bn" ? "মেনু" : "Menu"}</span>
        </button>
      </nav>
    </div>
  );
}
