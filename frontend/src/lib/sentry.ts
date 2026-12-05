/** Lightweight Sentry loader — set NEXT_PUBLIC_SENTRY_DSN to enable. */
export function initBrowserSentry() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn || typeof window === "undefined") return;
  // Avoid hard dependency if package not installed; dynamic import optional later.
  console.info("[sentry] DSN configured — wire @sentry/nextjs for full reporting");
}
