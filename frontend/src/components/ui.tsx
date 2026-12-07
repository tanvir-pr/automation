import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header-enter flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

const TONE_COLOR: Record<string, string> = {
  default: "var(--accent)",
  accent: "var(--accent)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  ok: "var(--ok)",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "accent" | "warn" | "danger" | "ok";
}) {
  return (
    <article
      className="panel stat-card anim-lift p-4"
      style={{ ["--stat-tone" as string]: TONE_COLOR[tone] || TONE_COLOR.default }}
    >
      <p className="text-[0.78rem] font-semibold uppercase tracking-wide text-[var(--muted)]">
        {label}
      </p>
      <p className="stat-value mt-2">{value}</p>
      {hint ? <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p> : null}
    </article>
  );
}

export function EmptyState({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-hero">
      <strong>{title}</strong>
      {detail ? <p className="mt-1 max-w-xs text-[0.8125rem]">{detail}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Alert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "ok";
}) {
  return (
    <div className={`alert alert-enter ${tone === "ok" ? "alert-ok" : "alert-error"}`}>
      {children}
    </div>
  );
}
