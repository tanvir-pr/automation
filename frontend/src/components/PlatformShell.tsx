"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

const LINKS = [
  { href: "/platform", label: "Overview" },
  { href: "/platform/shops", label: "Shops" },
  { href: "/platform/category-requests", label: "Category apps" },
];

export function PlatformShell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-sm text-[var(--muted)]">Checking session…</p>
      </main>
    );
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[200px_1fr]">
      <aside className="shell-aside flex flex-col border-r border-[var(--sidebar-border)]">
        <div className="border-b border-[var(--sidebar-border)] px-4 py-4">
          <p className="brand text-lg text-[var(--sidebar-text)]">Dokan Ops</p>
          <p className="mt-1 text-xs text-[var(--sidebar-muted)]">Platform admin</p>
          <p className="mt-3 text-sm text-[var(--sidebar-text)]">{user.email}</p>
        </div>
        <nav className="flex-1 space-y-1 px-2 py-3">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="nav-link"
              data-active={pathname === l.href}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/dashboard" className="nav-link mt-4">
            ← Shop portal
          </Link>
        </nav>
        <div className="border-t border-[var(--sidebar-border)] p-3">
          <button type="button" className="btn btn-ghost w-full" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="mx-auto w-full max-w-[1100px] px-4 py-5 md:px-7 md:py-6">{children}</div>
    </div>
  );
}
