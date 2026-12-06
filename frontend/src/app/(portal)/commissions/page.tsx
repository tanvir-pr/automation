"use client";

import { useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { User } from "@/lib/types";

type Rule = {
  id: string;
  user_id: string;
  name: string;
  basis: string;
  rate: string;
  is_active: boolean;
};

type Entry = {
  id: string;
  user_id: string;
  sale_id: string;
  amount: string;
  created_at: string;
};

export default function CommissionsPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const bn = lang === "bn";
  const [rules, setRules] = useState<Rule[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [staff, setStaff] = useState<User[]>([]);
  const [staffId, setStaffId] = useState("");
  const [rate, setRate] = useState("2");
  const [error, setError] = useState("");

  async function load() {
    const [r, e, team] = await Promise.all([
      api.commissionRules() as Promise<Rule[]>,
      api.commissionEntries() as Promise<Entry[]>,
      api.shopStaff().catch(() => [] as User[]),
    ]);
    setRules(r);
    setEntries(e);
    setStaff(team);
    if (!staffId && (team[0]?.id || user?.id)) {
      setStaffId(team[0]?.id || user?.id || "");
    }
  }

  useEffect(() => {
    void load().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createRule() {
    const uid = staffId || user?.id;
    if (!uid) return;
    try {
      await api.createCommissionRule({
        user_id: uid,
        name: "Sale percent",
        basis: "percent_of_sale",
        rate,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  function staffName(id: string) {
    return staff.find((s) => s.id === id)?.name || id.slice(0, 8);
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">{bn ? "কমিশন" : "Commissions"}</h1>
        <p className="page-sub">
          {bn
            ? "স্টাফ বেছে রুল সেট করলে বিক্রিতে অটো কমিশন হয়।"
            : "Pick a staff member and set a rule — commission applies on sales."}
        </p>
      </header>
      {error ? <p className="text-[var(--coral)]">{error}</p> : null}

      <section className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="text-sm min-w-[160px] flex-1">
          {bn ? "স্টাফ" : "Staff"}
          <select className="field mt-1" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role})
              </option>
            ))}
            {!staff.length && user ? (
              <option value={user.id}>
                {user.name} ({user.role})
              </option>
            ) : null}
          </select>
        </label>
        <label className="text-sm">
          {bn ? "রেট %" : "Rate %"}
          <input className="field mt-1" value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <button className="btn btn-primary" type="button" onClick={() => void createRule()}>
          {bn ? "রুল যোগ" : "Add rule"}
        </button>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="text-lg font-bold">{bn ? "রুলস" : "Rules"}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {rules.map((r) => (
              <li key={r.id}>
                {staffName(r.user_id)} · {r.name} · {r.rate}%
                {!r.is_active ? (bn ? " · বন্ধ" : " · off") : ""}
              </li>
            ))}
            {!rules.length ? (
              <li className="text-[var(--muted)]">
                {bn ? "রুল নেই — উপরে রেট দিয়ে যোগ করুন" : "No rules — add a rate above"}
              </li>
            ) : null}
          </ul>
        </div>
        <div className="panel p-5">
          <h2 className="text-lg font-bold">{bn ? "এন্ট্রি" : "Entries"}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {entries.map((e) => (
              <li key={e.id}>
                {staffName(e.user_id)} · {money(e.amount)} · {new Date(e.created_at).toLocaleString()}
              </li>
            ))}
            {!entries.length ? (
              <li className="text-[var(--muted)]">
                {bn ? "এখনো কমিশন এন্ট্রি নেই" : "No commission entries yet"}
              </li>
            ) : null}
          </ul>
        </div>
      </section>
    </div>
  );
}
