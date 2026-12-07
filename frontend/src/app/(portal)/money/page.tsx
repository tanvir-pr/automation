"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, PageHeader } from "@/components/ui";
import type { MoneyAccount, MoneyLedgerEntry } from "@/lib/types";

const KINDS = ["cash", "bkash", "nagad", "bank"] as const;

export default function MoneyPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [total, setTotal] = useState("0");
  const [ledger, setLedger] = useState<MoneyLedgerEntry[]>([]);
  const [fromKind, setFromKind] = useState("cash");
  const [toKind, setToKind] = useState("bkash");
  const [amount, setAmount] = useState("500");
  const [note, setNote] = useState("");
  const [adjustKind, setAdjustKind] = useState("cash");
  const [adjustBal, setAdjustBal] = useState("0");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);
  const [adjustBusy, setAdjustBusy] = useState(false);

  async function load() {
    const snap = await api.moneyAccounts();
    setAccounts(snap.accounts);
    setTotal(snap.total);
    setLedger(await api.moneyLedger(undefined, 40));
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);

  async function transfer() {
    setTransferBusy(true);
    setError("");
    setMsg("");
    try {
      const snap = await api.moneyTransfer({
        from_kind: fromKind,
        to_kind: toKind,
        amount,
        note: note.trim() || null,
      });
      setAccounts(snap.accounts);
      setTotal(snap.total);
      setLedger(await api.moneyLedger(undefined, 40));
      setMsg(bn ? "ট্রান্সফার হয়েছে" : "Transferred");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setTransferBusy(false);
    }
  }

  async function adjust() {
    setAdjustBusy(true);
    setError("");
    setMsg("");
    try {
      const snap = await api.moneyAdjust({
        kind: adjustKind,
        balance: adjustBal,
        note: bn ? "ওপেনিং / অ্যাডজাস্ট" : "Opening / adjust",
      });
      setAccounts(snap.accounts);
      setTotal(snap.total);
      setLedger(await api.moneyLedger(undefined, 40));
      setMsg(bn ? "ব্যালেন্স সেট" : "Balance set");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setAdjustBusy(false);
    }
  }

  const label = (k: string) => {
    if (k === "cash") return bn ? "ক্যাশ" : "Cash";
    if (k === "bkash") return "bKash";
    if (k === "nagad") return bn ? "নগদ" : "Nagad";
    if (k === "bank") return bn ? "ব্যাংক" : "Bank";
    return k;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "টাকার হিসাব" : "Money / wallets"}
        subtitle={
          bn
            ? "ক্যাশ, বিকাশ, নগদ ও ব্যাংক আলাদা — বিজনেসি/টুকরি স্টাইল ডে-বুক।"
            : "Separate cash, bKash, Nagad & bank — BD day-book style."
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {accounts.map((a) => (
          <div key={a.id} className="panel p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {label(a.kind)}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{money(a.balance)}</p>
          </div>
        ))}
        <div className="panel p-4 bg-[var(--surface-2)]">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            {bn ? "মোট" : "Total"}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent)]">{money(total)}</p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold">{bn ? "ট্রান্সফার" : "Transfer"}</h2>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs">
              {bn ? "থেকে" : "From"}
              <select className="field mt-1" value={fromKind} onChange={(e) => setFromKind(e.target.value)}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {label(k)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              {bn ? "যেখানে" : "To"}
              <select className="field mt-1" value={toKind} onChange={(e) => setToKind(e.target.value)}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {label(k)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <input
            className="field"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={bn ? "পরিমাণ" : "Amount"}
          />
          <input
            className="field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={bn ? "নোট (ঐচ্ছিক)" : "Note (optional)"}
          />
          <button
            className="btn btn-primary"
            type="button"
            disabled={transferBusy}
            onClick={() => void transfer()}
          >
            {transferBusy ? "…" : bn ? "ট্রান্সফার" : "Transfer"}
          </button>
        </section>

        <section className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold">
            {bn ? "ওপেনিং ব্যালেন্স সেট" : "Set opening balance"}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {bn
              ? "কাগজের ডে-বুক থেকে আজকের শুরুর টাকা বসান। এরপর সেল/কালেকশন/খরচ অটো আপডেট করবে।"
              : "Import today’s starting cash from your paper day-book. Sales/collections/expenses update after."}
          </p>
          <select className="field" value={adjustKind} onChange={(e) => setAdjustKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </select>
          <input
            className="field"
            inputMode="decimal"
            value={adjustBal}
            onChange={(e) => setAdjustBal(e.target.value)}
            placeholder="0"
          />
          <button
            className="btn btn-ghost"
            type="button"
            disabled={adjustBusy}
            onClick={() => void adjust()}
          >
            {adjustBusy ? "…" : bn ? "সেট করুন" : "Set balance"}
          </button>
        </section>
      </div>

      <section className="panel overflow-hidden">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="text-sm font-semibold">{bn ? "লেজার" : "Ledger"}</h2>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>{bn ? "সময়" : "When"}</th>
              <th>{bn ? "অ্যাকাউন্ট" : "Account"}</th>
              <th>{bn ? "পরিবর্তন" : "Delta"}</th>
              <th>{bn ? "ব্যালেন্স" : "Balance"}</th>
              <th>{bn ? "নোট" : "Note"}</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map((e) => (
              <tr key={e.id}>
                <td className="text-xs whitespace-nowrap">
                  {new Date(e.created_at).toLocaleString()}
                </td>
                <td>{label(e.account_kind || "")}</td>
                <td
                  className={`tabular-nums font-semibold ${
                    Number(e.delta) < 0 ? "text-[var(--danger)]" : "text-[var(--accent)]"
                  }`}
                >
                  {money(e.delta)}
                </td>
                <td className="tabular-nums">{money(e.balance_after)}</td>
                <td className="text-xs text-[var(--muted)]">
                  {e.ref_type}
                  {e.note ? ` · ${e.note}` : ""}
                </td>
              </tr>
            ))}
            {!ledger.length ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-sm text-[var(--muted)]">
                  {bn ? "এখনো এন্ট্রি নেই — সেল বা ওপেনিং সেট করুন" : "No entries yet — sell or set opening"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
