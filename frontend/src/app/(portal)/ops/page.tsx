"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { flushOfflineQueue, getOfflineQueue } from "@/lib/offline";
import { useI18n } from "@/lib/i18n";

export default function OpsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [offer, setOffer] = useState("Mirpur অফার: School Bag-এ ৫০ টাকা ছাড় আজ!");
  const [area, setArea] = useState("Mirpur");
  const [offerChannels, setOfferChannels] = useState({ sms: true, email: false });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [queueLen, setQueueLen] = useState(0);

  function refreshQueue() {
    setQueueLen(getOfflineQueue().length);
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">
          {bn ? "SMS · মেইল · অফার · অফলাইন" : "SMS · email · offers · offline"}
        </h1>
      </header>
      {error ? <p className="text-[var(--coral)]">{error}</p> : null}
      {msg ? <p className="text-[var(--teal)]">{msg}</p> : null}

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "দৈনিক সারাংশ" : "Daily summary"}</h2>
        <p className="text-sm text-[var(--muted)]">
          {bn
            ? "মালিক ফোন অটোমেশন সেটিংস থেকে। মেইল চাইলে অটোমেশনে owner email সেট করুন।"
            : "Owner phone comes from Automation settings. Set owner email there for mail."}
        </p>
        <button
          className="btn btn-primary"
          type="button"
          onClick={() =>
            void api
              .dailySms()
              .then((r) => {
                const row = r as {
                  to_phone?: string;
                  to_email?: string;
                  sms_sent?: boolean;
                  email_sent?: boolean;
                };
                setMsg(
                  bn
                    ? `পাঠানো → SMS ${row.to_phone || "—"} · মেইল ${row.to_email || "—"}`
                    : `Sent → SMS ${row.to_phone || "—"} · email ${row.to_email || "—"}`,
                );
              })
              .catch((e) => setError(e.message))
          }
        >
          {bn ? "মালিককে SMS পাঠান" : "Send owner SMS"}
        </button>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "বকেয়া রিমাইন্ডার" : "Due reminders"}</h2>
        <p className="text-sm text-[var(--muted)]">
          {bn ? "ফোন থাকলে SMS, ইমেইল থাকলে মেইল।" : "SMS if phone exists; email if address exists."}
        </p>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() =>
            void api
              .dueReminders()
              .then((r) => {
                const list = Array.isArray(r) ? r : [];
                const sms = list.filter((x) => x.sms_sent).length;
                const mail = list.filter((x) => x.email_sent).length;
                setMsg(
                  bn
                    ? `বাকি: ${list.length} জন (SMS ${sms} · মেইল ${mail})`
                    : `Due: ${list.length} (SMS ${sms} · email ${mail})`,
                );
              })
              .catch((e) => setError(e.message))
          }
        >
          {bn ? "সব বাকিতে SMS + মেইল" : "SMS + email all dues"}
        </button>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "অফার নোটিফিকেশন" : "Offer notifications"}</h2>
        <input className="field" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area" />
        <textarea className="field min-h-24" value={offer} onChange={(e) => setOffer(e.target.value)} />
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={offerChannels.sms}
              onChange={(e) => setOfferChannels((c) => ({ ...c, sms: e.target.checked }))}
            />
            SMS
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={offerChannels.email}
              onChange={(e) => setOfferChannels((c) => ({ ...c, email: e.target.checked }))}
            />
            {bn ? "মেইল" : "Email"}
          </label>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          disabled={!offerChannels.sms && !offerChannels.email}
          onClick={() => {
            const channels = [
              ...(offerChannels.sms ? (["sms"] as const) : []),
              ...(offerChannels.email ? (["email"] as const) : []),
            ];
            void api
              .sendOffers({
                area: area || null,
                message: offer,
                only_opt_in: true,
                channels,
              })
              .then((r) => {
                const row = r as { sent_count?: number; sms_count?: number; email_count?: number };
                setMsg(
                  bn
                    ? `অফার: ${row.sent_count ?? 0} জন (SMS ${row.sms_count ?? 0} · মেইল ${row.email_count ?? 0})`
                    : `Offers: ${row.sent_count ?? 0} (SMS ${row.sms_count ?? 0} · email ${row.email_count ?? 0})`,
                );
              })
              .catch((e) => setError(e.message));
          }}
        >
          {bn ? "অপ্ট-ইন কাস্টমারদের পাঠান" : "Send to opted-in"}
        </button>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "AI ইনভয়েস OCR" : "AI invoice OCR"}</h2>
        <p className="text-sm text-[var(--muted)]">
          {bn
            ? "টেক্সট বা ছবি থেকে লাইন + ক্যাটালগ ম্যাচ। পূর্ণ কেনা Purchases পেজে।"
            : "Text or photo → lines + catalog match. Full buy flow is on Purchases."}
        </p>
        <textarea
          className="field min-h-24"
          placeholder={"Item A 10 pcs @ 40\nItem B 5 pcs @ 100"}
          id="ops-ocr-text"
        />
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const el = document.getElementById("ops-ocr-text") as HTMLTextAreaElement | null;
              const text = el?.value?.trim() || "";
              if (!text) {
                setError(bn ? "টেক্সট দিন" : "Paste some text");
                return;
              }
              void api
                .ocrInvoice({ text })
                .then((r) =>
                  setMsg(
                    bn
                      ? `OCR ${r.lines.length} লাইন · ম্যাচ ${r.matched_count ?? 0}`
                      : `OCR ${r.lines.length} lines · matched ${r.matched_count ?? 0}`,
                  ),
                )
                .catch((e) => setError(e.message));
            }}
          >
            {bn ? "টেক্সট OCR" : "OCR text"}
          </button>
          <label className="btn btn-ghost cursor-pointer">
            {bn ? "ছবি OCR" : "Photo OCR"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const raw = String(reader.result || "");
                  const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
                  void api
                    .ocrInvoice({ image_base64: b64 })
                    .then((r) =>
                      setMsg(
                        bn
                          ? `ছবি OCR ${r.lines.length} লাইন · ম্যাচ ${r.matched_count ?? 0}`
                          : `Photo OCR ${r.lines.length} lines · matched ${r.matched_count ?? 0}`,
                      ),
                    )
                    .catch((err) => setError(err.message));
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          <a className="btn btn-primary" href="/purchases">
            {bn ? "Purchases-এ যান" : "Open Purchases"}
          </a>
        </div>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">{bn ? "অফলাইন কিউ" : "Offline queue"}</h2>
        <p className="text-sm opacity-70">
          {bn ? "নেট না থাকলে POS কিউতে রাখে; অনলাইনে সিঙ্ক হয়।" : "POS queues sales offline; sync when online."}
        </p>
        <p className="text-sm">
          {bn ? "অপেক্ষমাণ" : "Pending"}: {queueLen}
        </p>
        <div className="flex gap-2">
          <button className="btn btn-ghost" type="button" onClick={refreshQueue}>
            {bn ? "রিফ্রেশ" : "Refresh"}
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() =>
              void flushOfflineQueue()
                .then((r) => {
                  setMsg(`Synced ${r.synced}, failed ${r.failed}`);
                  refreshQueue();
                })
                .catch((e) => setError(e.message))
            }
          >
            {bn ? "এখন সিঙ্ক" : "Sync now"}
          </button>
        </div>
      </section>
    </div>
  );
}
