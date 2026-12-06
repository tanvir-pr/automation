import Link from "next/link";

const NEW_USER = {
  title: "New shop signup (1 month access)",
  points: [
    "Create shop → you become shop Admin (owner)",
    "1 month access window with POS + AI + RAG + SMS on by default",
    "Platform admin can extend days anytime and toggle any feature on/off per shop",
    "Settings shows which features are active vs inactive right now",
    "Plan row starts as Basic (billing); change plan in Billing or via platform admin",
    "Paying an invoice renews access by another month",
    "Access expired / feature off → that capability stops; Suspended → login blocked",
  ],
};

const PLANS = [
  {
    code: "basic",
    name: "Basic",
    price: "৳499",
    blurb: "POS web for one shop",
    fee: "৳499 / month",
    featured: false,
    included: { sms: "0", ai: "0", staff: "5", branches: "1" },
    overage: { sms: "৳0.50", ai: "৳0.20" },
    flags: {
      pos: true,
      ai: false,
      rag: false,
      mobile: false,
      storefront: false,
    },
    items: [
      "POS + products + sales + returns",
      "Stock, purchases, suppliers",
      "Customers, shifts, commissions",
      "Dashboard + shop alerts",
      "Staff invites (up to 5)",
      "1 branch",
      "OTP / transactional SMS only (no included SMS pack — overage billed)",
      "No AI chat / RAG",
    ],
  },
  {
    code: "pro",
    name: "Pro",
    price: "৳999",
    blurb: "POS + AI for growing shops",
    fee: "৳999 / month",
    featured: true,
    included: { sms: "50", ai: "500", staff: "15", branches: "2" },
    overage: { sms: "৳0.45", ai: "৳0.15" },
    flags: {
      pos: true,
      ai: true,
      rag: true,
      mobile: true,
      storefront: false,
    },
    items: [
      "Everything in Basic",
      "AI chat helper (live DB tools)",
      "RAG over shop knowledge",
      "50 SMS + 500 AI requests included / month",
      "Mobile-ready API entitlement",
      "Staff up to 15 · branches up to 2",
    ],
  },
  {
    code: "business",
    name: "Business",
    price: "৳1999",
    blurb: "Multi-branch + storefront flag",
    fee: "৳1999 / month",
    featured: false,
    included: { sms: "200", ai: "2000", staff: "50", branches: "10" },
    overage: { sms: "৳0.40", ai: "৳0.10" },
    flags: {
      pos: true,
      ai: true,
      rag: true,
      mobile: true,
      storefront: true,
    },
    items: [
      "Everything in Pro",
      "200 SMS + 2000 AI requests included / month",
      "Storefront entitlement flag",
      "Staff up to 50 · branches up to 10",
      "Lower overage rates",
    ],
  },
];

const ROLES = [
  {
    role: "Admin (owner)",
    access: "Full shop: billing, plan change, invites, AI (if plan), all POS modules, settings",
  },
  {
    role: "Manager",
    access: "Ops + AI chat (if plan) + invites for staff; no platform admin",
  },
  {
    role: "Staff",
    access: "Day-to-day POS modules; no billing / plan change / platform",
  },
  {
    role: "Platform admin",
    access: "Only emails in PLATFORM_ADMIN_EMAILS → /platform (all shops, free grant, suspend)",
  },
];

function Flag({ ok }: { ok: boolean }) {
  return (
    <span className={ok ? "font-semibold text-[var(--ok)]" : "text-[var(--muted)]"}>
      {ok ? "Yes" : "No"}
    </span>
  );
}

export default function PricingPage() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-[var(--surface-solid)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="brand text-2xl">
            Dokan
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost btn-sm">
              Log in
            </Link>
            <Link href="/login" className="btn btn-primary btn-sm">
              Start free
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">Pricing</p>
        <h1 className="page-title mt-2">Simple plans for growing shops</h1>
        <p className="page-sub mt-2 max-w-2xl">
          Hybrid billing: monthly plan fee + SMS/AI overage. Usage shows in the portal; pay at month
          end via SSLCommerz.
        </p>

        <section className="panel mt-8 space-y-3 p-5 md:p-6">
          <h2 className="text-lg font-bold tracking-tight">{NEW_USER.title}</h2>
          <ul className="grid gap-2 text-sm text-[var(--ink-soft)] md:grid-cols-2">
            {NEW_USER.points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="mt-0.5 text-[var(--accent)]">•</span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => (
            <article key={p.code} className="price-card" data-featured={p.featured ? "true" : "false"}>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{p.code}</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight">{p.name}</h2>
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                {p.price}
                <span className="text-base font-medium text-[var(--muted)]">/mo</span>
              </p>
              <p className="mt-2 text-sm text-[var(--muted)]">{p.blurb}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs">
                <dt className="text-[var(--muted)]">SMS incl.</dt>
                <dd className="font-semibold">{p.included.sms}/mo</dd>
                <dt className="text-[var(--muted)]">AI incl.</dt>
                <dd className="font-semibold">{p.included.ai}/mo</dd>
                <dt className="text-[var(--muted)]">Staff max</dt>
                <dd className="font-semibold">{p.included.staff}</dd>
                <dt className="text-[var(--muted)]">Branches</dt>
                <dd className="font-semibold">{p.included.branches}</dd>
                <dt className="text-[var(--muted)]">AI chat</dt>
                <dd>
                  <Flag ok={p.flags.ai} />
                </dd>
                <dt className="text-[var(--muted)]">Mobile API</dt>
                <dd>
                  <Flag ok={p.flags.mobile} />
                </dd>
              </dl>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-[var(--ink-soft)]">
                {p.items.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-[var(--accent)]">✓</span>
                    <span>{i}</span>
                  </li>
                ))}
              </ul>
              <Link href="/login" className={`btn mt-5 w-full ${p.featured ? "btn-primary" : "btn-ghost"}`}>
                Get started
              </Link>
            </article>
          ))}
        </div>

        <section className="panel mt-8 overflow-x-auto p-5 md:p-6">
          <h2 className="text-lg font-bold tracking-tight">Compare plans</h2>
          <table className="table mt-4 min-w-[640px]">
            <thead>
              <tr>
                <th>Feature</th>
                {PLANS.map((p) => (
                  <th key={p.code}>{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Monthly fee</td>
                {PLANS.map((p) => (
                  <td key={p.code} className="font-semibold">
                    {p.fee}
                  </td>
                ))}
              </tr>
              <tr>
                <td>POS / inventory / sales</td>
                {PLANS.map((p) => (
                  <td key={p.code}>
                    <Flag ok={p.flags.pos} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>AI chat</td>
                {PLANS.map((p) => (
                  <td key={p.code}>
                    <Flag ok={p.flags.ai} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>RAG knowledge</td>
                {PLANS.map((p) => (
                  <td key={p.code}>
                    <Flag ok={p.flags.rag} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>SMS included</td>
                {PLANS.map((p) => (
                  <td key={p.code}>{p.included.sms}</td>
                ))}
              </tr>
              <tr>
                <td>AI requests included</td>
                {PLANS.map((p) => (
                  <td key={p.code}>{p.included.ai}</td>
                ))}
              </tr>
              <tr>
                <td>Staff / branches</td>
                {PLANS.map((p) => (
                  <td key={p.code}>
                    {p.included.staff} / {p.included.branches}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Storefront flag</td>
                {PLANS.map((p) => (
                  <td key={p.code}>
                    <Flag ok={p.flags.storefront} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>

        <section className="panel mt-8 space-y-3 p-5 md:p-6">
          <h2 className="text-lg font-bold tracking-tight">Roles</h2>
          <ul className="space-y-3 text-sm">
            {ROLES.map((r) => (
              <li key={r.role} className="border-b border-[var(--line)] pb-3 last:border-0 last:pb-0">
                <span className="font-bold">{r.role}</span>
                <p className="mt-0.5 text-[var(--muted)]">{r.access}</p>
              </li>
            ))}
          </ul>
        </section>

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
