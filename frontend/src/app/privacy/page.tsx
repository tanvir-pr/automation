import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] px-4 py-12">
      <article className="panel mx-auto max-w-3xl space-y-4 p-6 text-sm leading-relaxed">
        <Link href="/" className="brand text-xl">
          Dokan
        </Link>
        <h1 className="text-2xl font-semibold">Privacy Policy</h1>
        <p>Last updated: December 2026</p>
        <p>
          We store shop operational data (products, sales, customers, staff accounts) in our hosted
          database, isolated by shop. Auth tokens, billing email, and usage meters (SMS/AI) are
          processed to run the service and generate invoices.
        </p>
        <p>
          We do not sell personal data. Payment card details are handled by SSLCommerz — we store
          payment order references and invoice status, not full card numbers. You can ask support to
          delete a shop account subject to legal retention for invoices.
        </p>
        <p>
          Contact:{" "}
          <a className="underline" href="https://wa.me/8801700000000">
            WhatsApp support
          </a>
        </p>
        <Link href="/pricing" className="btn btn-ghost">
          Back to pricing
        </Link>
      </article>
    </main>
  );
}
