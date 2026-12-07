"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { PartyLedgerEntry, Supplier } from "@/lib/types";

export default function SuppliersPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [items, setItems] = useState<Supplier[]>([]);
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [ledger, setLedger] = useState<PartyLedgerEntry[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("1000");
  const [payMethod, setPayMethod] = useState<"cash" | "bkash" | "nagad" | "bank">("cash");
  const [txnId, setTxnId] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    setItems(await api.suppliers());
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);

  async function open(s: Supplier) {
    setSelected(s);
    try {
      setLedger(await api.supplierLedger(s.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ledger failed");
    }
  }

  async function create() {
    try {
      await api.createSupplier({ name, phone: phone || null });
      setName("");
      setPhone("");
      setMsg(bn ? "সাপ্লায়ার যোগ হয়েছে" : "Supplier added");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  async function pay() {
    if (!selected) return;
    if (payMethod !== "cash" && payMethod !== "bank" && !txnId.trim()) {
      setError(bn ? "Txn ID দিন" : "Enter txn ID");
      return;
    }
    try {
      await api.paySupplier(selected.id, {
        amount,
        method: payMethod,
        txn_id: payMethod === "cash" || payMethod === "bank" ? null : txnId.trim(),
      });
      setMsg(bn ? "পেমেন্ট সেভ" : "Payment saved");
      setTxnId("");
      const updated = await api.suppliers();
      setItems(updated);
      const cur = updated.find((x) => x.id === selected.id) || null;
      setSelected(cur);
      if (cur) setLedger(await api.supplierLedger(cur.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bn ? "সাপ্লায়ার" : "Suppliers"}
        subtitle={bn ? "বকেয়া লেজার ও পেমেন্ট।" : "Payable ledger and payments."}
      />
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel flex flex-col gap-3 p-4 sm:flex-row">
        <input className="field" placeholder={bn ? "নাম" : "Name"} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder={bn ? "ফোন" : "Phone"} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="btn btn-primary" type="button" onClick={() => void create()} disabled={!name.trim()}>
          {bn ? "যোগ" : "Add"}
        </button>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel overflow-hidden">
          <table className="table">
            <thead>
              <tr>
                <th>{bn ? "নাম" : "Name"}</th>
                <th>{bn ? "বাকি" : "Due"}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr
                  key={s.id}
                  className={`cursor-pointer ${selected?.id === s.id ? "bg-[var(--surface-2)]" : ""}`}
                  onClick={() => void open(s)}
                >
                  <td>
                    <span className="font-medium">{s.name}</span>
                    <div className="text-xs text-[var(--muted)]">{s.phone || "—"}</div>
                  </td>
                  <td className={`tabular-nums font-semibold ${Number(s.current_due) > 0 ? "text-[var(--danger)]" : ""}`}>
                    {money(s.current_due)}
                  </td>
                </tr>
              ))}
              {!items.length ? (
                <tr>
                  <td colSpan={2} className="py-8 text-center text-sm text-[var(--muted)]">
                    {bn
                      ? "সাপ্লায়ার নেই — উপরে নাম দিয়ে যোগ করুন (কেনার আগে লাগবে)"
                      : "No suppliers — add a name above (needed before purchases)"}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <section className="panel p-5">
          <h2 className="text-lg font-bold">{bn ? "সাপ্লায়ার লেজার" : "Supplier ledger"}</h2>
          {!selected ? (
            <div className="mt-4">
              <EmptyState title={bn ? "একজন সাপ্লায়ার বেছে নিন" : "Select a supplier"} />
            </div>
          ) : (
            <div className="mt-4 space-y-4 text-sm">
              <div className="border border-[var(--line)] bg-[var(--surface-2)] p-3">
                <p className="font-medium">{selected.name}</p>
                <p className="mt-1">
                  {bn ? "বাকি" : "Due"}{" "}
                  <strong className="text-[var(--danger)]">{money(selected.current_due)}</strong>
                </p>
              </div>
              <ul className="max-h-56 space-y-1 overflow-auto">
                {ledger.map((e) => (
                  <li key={e.id} className="list-row py-2 text-xs">
                    <div>
                      <p className="font-semibold">{e.label}</p>
                      <p className="text-[var(--muted)]">{new Date(e.created_at).toLocaleString()}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={Number(e.amount) >= 0 ? "text-[var(--danger)]" : "text-[var(--accent)]"}>
                        {Number(e.amount) >= 0 ? "+" : ""}
                        {money(e.amount)}
                      </p>
                      <p className="text-[var(--muted)]">bal {money(e.balance_after)}</p>
                    </div>
                  </li>
                ))}
                {!ledger.length ? (
                  <li className="text-[var(--muted)]">{bn ? "এখনো এন্ট্রি নেই" : "No entries yet"}</li>
                ) : null}
              </ul>
              <div className="flex flex-wrap gap-2">
                <input className="field w-28" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <select
                  className="field w-28"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                </select>
                {payMethod !== "cash" && payMethod !== "bank" ? (
                  <input
                    className="field min-w-[120px] flex-1"
                    value={txnId}
                    onChange={(e) => setTxnId(e.target.value)}
                    placeholder="Txn ID"
                  />
                ) : null}
                <button className="btn btn-primary" type="button" onClick={() => void pay()}>
                  {bn ? "পেমেন্ট" : "Pay"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
