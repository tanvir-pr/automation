import Link from "next/link";

const PLANS = [
  {
    code: "basic",
    name: "Basic",
    price: "৳499",
    blurb: "POS web for one shop",
    items: ["POS + products + sales", "Staff invites", "OTP SMS only", "No AI chat"],
  },
  {
    code: "pro",
    name: "Pro",
    price: "৳999",
    blurb: "POS + AI for growing shops",
    items: ["Everything in Basic", "AI chat + RAG", "50 SMS + 500 AI incl.", "Mobile-ready API"],
  },
  {
    code: "business",
    name: "Business",
    price: "৳1999",
    blurb: "Multi-branch + storefront flag",
    items: ["Everything in Pro", "Higher SMS/AI quotas", "Storefront entitlement", "Priority support"],
  },
];

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <p className="brand text-2xl">Dokan</p>
        <h1 className="page-title mt-4">Pricing</h1>
        <p className="page-sub mt-2 max-w-2xl">
          Hybrid billing: monthly plan fee + SMS/AI overage. You see usage in the portal and pay at
          month end (bKash / Nagad / card via SSLCommerz).
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => (
            <article key={p.code} className="panel p-5">
              <p className="text-sm uppercase tracking-wide text-[var(--muted)]">{p.code}</p>
              <h2 className="mt-1 text-xl font-semibold">{p.name}</h2>
              <p className="mt-2 text-3xl font-semibold">{p.price}<span className="text-base font-normal">/mo</span></p>
              <p className="mt-2 text-sm text-[var(--muted)]">{p.blurb}</p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {p.items.map((i) => (
                  <li key={i}>• {i}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/login" className="btn btn-primary">
            Start free trial
          </Link>
          <Link href="/tos" className="btn btn-ghost">
            Terms
          </Link>
          <Link href="/privacy" className="btn btn-ghost">
            Privacy
          </Link>
        </div>
      </div>
    </main>
  );
}
