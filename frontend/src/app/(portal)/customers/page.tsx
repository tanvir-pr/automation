"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { waLink } from "@/lib/wa";
import { BdAddressFields } from "@/components/BdAddressFields";
import { SectionTip } from "@/components/SectionTip";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Customer, CustomerHistoryItem, PartyLedgerEntry } from "@/lib/types";

function waDueLink(phone: string, name: string, due: string | number) {
  const text = `প্রিয় ${name}, আপনার বাকি টাকা ৳${money(due)}। অনুগ্রহ করে পরিশোধ করুন। — Dokan`;
  return waLink(phone, text);
}

export default function CustomersPage() {
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const [sortDue, setSortDue] = useState(false);
  const [items, setItems] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [history, setHistory] = useState<CustomerHistoryItem[]>([]);
  const [ledger, setLedger] = useState<PartyLedgerEntry[]>([]);
  const [tab, setTab] = useState<"ledger" | "bills">("ledger");
  const [collectAmt, setCollectAmt] = useState("500");
  const [collectMethod, setCollectMethod] = useState<"cash" | "bkash" | "nagad" | "bank">("cash");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newArea, setNewArea] = useState("");
  const [newDivision, setNewDivision] = useState("");
  const [newDistrict, setNewDistrict] = useState("");
  const [newUpazila, setNewUpazila] = useState("");
  const [newOpeningDue, setNewOpeningDue] = useState("");
  const [creating, setCreating] = useState(false);
  const [editLimit, setEditLimit] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editDivision, setEditDivision] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editUpazila, setEditUpazila] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [notifying, setNotifying] = useState<string | null>(null);

  async function load(filter = area) {
    setError("");
    try {
      setItems(await api.customers(filter || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.failed"));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openCustomer(customer: Customer) {
    setSelected(customer);
    setTab("ledger");
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditEmail(customer.email);
    setEditArea(customer.area || "");
    setEditDivision(customer.division || "");
    setEditDistrict(customer.district || "");
    setEditUpazila(customer.upazila || "");
    setEditLimit(String(customer.credit_limit ?? "0"));
    try {
      const [h, l, link] = await Promise.all([
        api.customerHistory(customer.id),
        api.customerLedger(customer.id),
        api.ensureDueLink(customer.id).catch(() => null),
      ]);
      setHistory(h);
      setLedger(l);
      if (link?.due_token) {
        setSelected({ ...customer, due_token: link.due_token });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "History failed");
    }
  }

  async function saveCustomerProfile() {
    if (!selected) return;
    setSavingProfile(true);
    setError("");
    try {
      const updated = await api.updateCustomer(selected.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim(),
        area: editArea.trim() || null,
        division: editDivision.trim() || null,
        district: editDistrict.trim() || null,
        upazila: editUpazila.trim() || null,
        credit_limit: editLimit || "0",
      });
      setSelected(updated);
      setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setMsg(bn ? "কাস্টমার আপডেট" : "Customer updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingProfile(false);
    }
  }

  async function toggleOffer(customer: Customer) {
    setSaving(customer.id);
    try {
      const updated = await api.updateCustomer(customer.id, {
        offer_opt_in: !customer.offer_opt_in,
      });
      setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("customers.updateFailed"));
    } finally {
      setSaving(null);
    }
  }

  async function collect() {
    if (!selected) return;
    try {
      const updated = await api.collectDue(selected.id, {
        amount: collectAmt,
        method: collectMethod,
        txn_id: collectMethod === "cash" ? null : `COL-${Date.now()}`,
      });
      setMsg(bn ? "কালেকশন সেভ" : "Collection saved");
      setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
      setLedger(await api.customerLedger(updated.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Collect failed");
    }
  }

  async function createCustomer() {
    setCreating(true);
    setError("");
    setMsg("");
    try {
      const phone = newPhone.trim();
      const digits = phone.replace(/\D/g, "") || "customer";
      const email =
        newEmail.trim() || `${digits}@customer.local`;
      const c = await api.createCustomer({
        name: newName.trim(),
        phone,
        email,
        area: newArea.trim() || null,
        division: newDivision.trim() || null,
        district: newDistrict.trim() || null,
        upazila: newUpazila.trim() || null,
        credit_limit: 0,
        opening_due: newOpeningDue.trim() || 0,
      });
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setNewArea("");
      setNewDivision("");
      setNewDistrict("");
      setNewUpazila("");
      setNewOpeningDue("");
      setMsg(bn ? "কাস্টমার যোগ হয়েছে" : "Customer added");
      await load();
      void openCustomer(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t("customers.title")} subtitle={t("customers.subtitle")} />

      <SectionTip kind="customers" />

      <section className="panel space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            className="field"
            placeholder={bn ? "নাম" : "Name"}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            className="field"
            placeholder="01XXXXXXXXX"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
          />
          <input
            className="field"
            type="email"
            placeholder={bn ? "ইমেইল (ঐচ্ছিক)" : "Email (optional)"}
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <input
            className="field"
            inputMode="decimal"
            placeholder={bn ? "খাতা ওপেনিং বাকি ৳" : "Opening due ৳"}
            value={newOpeningDue}
            onChange={(e) => setNewOpeningDue(e.target.value)}
            title={bn ? "কাগজের খাতা থেকে পুরনো বাকি" : "Import paper khata balance"}
          />
        </div>
        <BdAddressFields
          bn={bn}
          showUnion={false}
          compact
          value={{
            division: newDivision,
            district: newDistrict,
            upazila: newUpazila,
            address: newArea,
          }}
          onChange={(next) => {
            setNewDivision(next.division);
            setNewDistrict(next.district);
            setNewUpazila(next.upazila);
            setNewArea(next.address);
          }}
        />
        <button
          className="btn btn-primary"
          type="button"
          disabled={creating || !newName.trim() || !newPhone.trim()}
          onClick={() => void createCustomer()}
        >
          {creating ? "…" : bn ? "কাস্টমার যোগ" : "Add customer"}
        </button>
      </section>

      <form
        className="panel toolbar p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label className="field-label min-w-[160px]">
          {bn ? "সার্চ" : "Search"}
          <input
            className="field mt-2"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bn ? "নাম / ফোন" : "Name / phone"}
          />
        </label>
        <label className="field-label min-w-[160px] flex-1">
          {bn ? "এলাকা" : "Area"}
          <input
            className="field mt-2"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder={t("customers.areaPlaceholder")}
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" checked={sortDue} onChange={(e) => setSortDue(e.target.checked)} />
          {bn ? "বাকি বেশি আগে" : "Highest due first"}
        </label>
        <button className="btn btn-primary" type="submit">
          {t("customers.filter")}
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setArea("");
            void load("");
          }}
        >
          {t("customers.clear")}
        </button>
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
                    ? `বাকি রিমাইন্ডার: ${list.length} জন (SMS ${sms} · মেইল ${mail})`
                    : `Due reminders: ${list.length} (SMS ${sms} · email ${mail})`,
                );
              })
              .catch((e) => setError(e.message))
          }
        >
          {bn ? "বাকি SMS+মেইল" : "Due SMS+email"}
        </button>
      </form>

      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("dash.name")}</th>
                  <th>{bn ? "পয়েন্ট" : "Points"}</th>
                  <th>{t("customers.due")}</th>
                  <th>{t("customers.offers")}</th>
                </tr>
              </thead>
              <tbody>
                {[...items]
                  .filter((c) => {
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      c.name.toLowerCase().includes(q) ||
                      c.phone.includes(q) ||
                      (c.email || "").toLowerCase().includes(q)
                    );
                  })
                  .sort((a, b) =>
                    sortDue
                      ? Number(b.current_due) - Number(a.current_due)
                      : a.name.localeCompare(b.name),
                  )
                  .map((c) => (
                  <tr
                    key={c.id}
                    className={`cursor-pointer ${selected?.id === c.id ? "bg-[var(--surface-2)]" : ""}`}
                    onClick={() => void openCustomer(c)}
                  >
                    <td>
                      <span className="font-medium">{c.name}</span>
                      <div className="text-xs text-[var(--muted)]">
                        {c.phone} · {c.email}
                        {c.area ? ` · ${c.area}` : ""}
                      </div>
                    </td>
                    <td className="tabular-nums font-semibold">{c.loyalty_points ?? 0}</td>
                    <td
                      className={`tabular-nums font-semibold ${
                        Number(c.current_due) > 0 ? "text-[var(--danger)]" : ""
                      }`}
                    >
                      {money(c.current_due)}
                    </td>
                    <td>
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        disabled={saving === c.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleOffer(c);
                        }}
                      >
                        {c.offer_opt_in ? t("customers.optedIn") : t("customers.optIn")}
                      </button>
                    </td>
                  </tr>
                ))}
                {!items.length ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-[var(--muted)]">
                      {bn
                        ? "এখনো কাস্টমার নেই — উপরে নাম + মোবাইল + ইমেইল দিয়ে যোগ করুন"
                        : "No customers yet — add with name + mobile + email above"}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <section className="panel p-5">
          <h2 className="text-lg font-bold">{bn ? "পার্টি লেজার / কালেকশন" : "Party ledger / collection"}</h2>
          {!selected ? (
            <div className="mt-4">
              <EmptyState
                title={bn ? "একজন কাস্টমার বেছে নিন" : "Select a customer"}
                detail={bn ? "বাম তালিকা থেকে ক্লিক করুন" : "Click a row on the left"}
              />
            </div>
          ) : (
            <div className="mt-4 space-y-4 text-sm">
              <div className="space-y-3 border border-[var(--line)] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--muted)]">
                  {bn ? "বাকি" : "Due"}{" "}
                  <strong className="text-[var(--danger)]">{money(selected.current_due)}</strong>
                  {" · "}
                  {bn ? "লিমিট ০ = আনলিমিটেড" : "limit 0 = unlimited"}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="field"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={bn ? "নাম" : "Name"}
                  />
                  <input
                    className="field"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="Phone"
                  />
                  <input
                    className="field"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                  />
                  <input
                    className="field"
                    value={editLimit}
                    onChange={(e) => setEditLimit(e.target.value)}
                    placeholder={bn ? "ক্রেডিট লিমিট ৳" : "Credit limit ৳"}
                  />
                  <div className="sm:col-span-2">
                    <BdAddressFields
                      bn={bn}
                      showUnion={false}
                      compact
                      value={{
                        division: editDivision,
                        district: editDistrict,
                        upazila: editUpazila,
                        address: editArea,
                      }}
                      onChange={(next) => {
                        setEditDivision(next.division);
                        setEditDistrict(next.district);
                        setEditUpazila(next.upazila);
                        setEditArea(next.address);
                      }}
                    />
                  </div>
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={savingProfile || !editName.trim() || !editPhone.trim() || !editEmail.trim()}
                    onClick={() => void saveCustomerProfile()}
                  >
                    {savingProfile ? "…" : bn ? "প্রোফাইল সেভ" : "Save profile"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Number(selected.current_due) > 0 ? (
                    <>
                      {selected.phone ? (
                        <a
                          className="btn btn-ghost btn-sm"
                          href={waDueLink(selected.phone, selected.name, selected.current_due)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          WhatsApp
                        </a>
                      ) : null}
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        disabled={notifying === "sms" || !selected.phone}
                        onClick={() => {
                          setNotifying("sms");
                          void api
                            .notifyCustomer(selected.id, { channels: ["sms"], kind: "due" })
                            .then((r) => setMsg(r.detail))
                            .catch((e) => setError(e.message))
                            .finally(() => setNotifying(null));
                        }}
                      >
                        {notifying === "sms" ? "…" : "SMS"}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        disabled={
                          notifying === "email" ||
                          !selected.email ||
                          selected.email.includes("@customer.local")
                        }
                        onClick={() => {
                          setNotifying("email");
                          void api
                            .notifyCustomer(selected.id, { channels: ["email"], kind: "due" })
                            .then((r) => setMsg(r.detail))
                            .catch((e) => setError(e.message))
                            .finally(() => setNotifying(null));
                        }}
                      >
                        {notifying === "email" ? "…" : bn ? "মেইল" : "Email"}
                      </button>
                    </>
                  ) : null}
                  {selected.due_token ? (
                    <a
                      className="btn btn-ghost btn-sm"
                      href={`/due/${selected.due_token}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {bn ? "বাকি লিংক" : "Due link"}
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="seg w-full">
                <button
                  type="button"
                  className="seg-btn flex-1"
                  data-active={tab === "ledger"}
                  onClick={() => setTab("ledger")}
                >
                  {bn ? "লেজার" : "Ledger"}
                </button>
                <button
                  type="button"
                  className="seg-btn flex-1"
                  data-active={tab === "bills"}
                  onClick={() => setTab("bills")}
                >
                  {bn ? "সব বিল" : "All bills"}
                </button>
              </div>

              {tab === "ledger" ? (
                <ul className="max-h-56 space-y-1 overflow-auto">
                  {ledger.map((e) => (
                    <li key={e.id} className="list-row py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {e.label}
                          {e.bill_no ? ` · ${e.bill_no}` : ""}
                          {e.method ? ` · ${e.method}` : ""}
                        </p>
                        <p className="text-[var(--muted)]">
                          {new Date(e.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p
                          className={`font-bold ${
                            Number(e.amount) >= 0 ? "text-[var(--danger)]" : "text-[var(--accent)]"
                          }`}
                        >
                          {Number(e.amount) >= 0 ? "+" : ""}
                          {money(e.amount)}
                        </p>
                        <p className="text-[var(--muted)]">bal {money(e.balance_after)}</p>
                      </div>
                    </li>
                  ))}
                  {!ledger.length ? (
                    <li className="text-[var(--muted)]">
                      {bn ? "কোনো বাকি/কালেকশন নেই" : "No credit / collections yet"}
                    </li>
                  ) : null}
                </ul>
              ) : (
                <ul className="max-h-56 space-y-1 overflow-auto">
                  {history.map((h) => (
                    <li key={h.sale_id} className="list-row py-2">
                      <span>{h.bill_no}</span>
                      <span className="tabular-nums font-semibold">{money(h.total)}</span>
                    </li>
                  ))}
                  {!history.length ? (
                    <li className="text-[var(--muted)]">{bn ? "কোনো বিল নেই" : "No bills"}</li>
                  ) : null}
                </ul>
              )}

              <div className="flex flex-wrap gap-2">
                <input
                  className="field min-w-[100px] flex-1"
                  value={collectAmt}
                  onChange={(e) => setCollectAmt(e.target.value)}
                />
                <select
                  className="field w-28"
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value as typeof collectMethod)}
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                </select>
                <button className="btn btn-primary shrink-0" type="button" onClick={() => void collect()}>
                  {bn ? "কালেক্ট" : "Collect"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
