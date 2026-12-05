import Link from "next/link";

export default function TosPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] px-4 py-12">
      <article className="panel mx-auto max-w-3xl space-y-4 p-6 text-sm leading-relaxed">
        <Link href="/" className="brand text-xl">
          Dokan
        </Link>
        <h1 className="text-2xl font-semibold">Terms of Service</h1>
        <p>Last updated: December 2026</p>
        <p>
          Dokan Assistant is a multi-tenant POS + AI service. By creating a shop you agree to keep
          account credentials secure, use the service lawfully, and pay invoices for your plan and
          metered usage (SMS, AI) according to the pricing shown in the portal.
        </p>
        <p>
          We may suspend shops that are past due or that abuse the platform. You may request a CSV
          export of your shop data by contacting support. These terms may be updated; continued use
          means acceptance of the latest version.
        </p>
        <p>
          Support:{" "}
          <a className="underline" href="https://wa.me/8801700000000">
            WhatsApp
          </a>
        </p>
        <Link href="/pricing" className="btn btn-ghost">
          Back to pricing
        </Link>
      </article>
    </main>
  );
}
