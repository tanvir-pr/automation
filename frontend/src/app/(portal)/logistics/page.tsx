"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, EmptyState } from "@/components/ui";
import type { Delivery, Van } from "@/lib/types";

export default function LogisticsPage() {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [vans, setVans] = useState<Van[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [vanId, setVanId] = useState("");
  const [dest, setDest] = useState("");
  const [saleBill, setSaleBill] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const [v, d] = await Promise.all([api.vans(), api.deliveries()]);
    setVans(v);
    setDeliveries(d);
    if (!vanId && v[0]) setVanId(v[0].id);
  }

  useEffect(() => {
    void load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">{bn ? "ভ্যান ও ডেলিভারি" : "Vans & deliveries"}</h1>
        <p className="page-sub">
          {bn ? "ভ্যান যোগ → গন্তব্য দিয়ে ডেলিভারি।" : "Add a van, then create deliveries with a destination."}
        </p>
      </header>
      {error ? <Alert>{error}</Alert> : null}
      {msg ? <Alert tone="ok">{msg}</Alert> : null}

      <section className="panel flex flex-col gap-2 p-4 sm:flex-row">
        <input
          className="field"
          placeholder={bn ? "ভ্যানের নাম" : "Van name"}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input className="field" placeholder="Plate" value={plate} onChange={(e) => setPlate(e.target.value)} />
        <button
          className="btn btn-primary"
          type="button"
          disabled={!name.trim()}
          onClick={() => {
            setError("");
            void api
              .createVan({ name: name.trim(), plate_no: plate || null, driver_name: null })
              .then(() => {
                setName("");
                setPlate("");
                setMsg(bn ? "ভ্যান যোগ হয়েছে" : "Van added");
                return load();
              })
              .catch((e) => setError(e.message));
          }}
        >
          {bn ? "ভ্যান যোগ" : "Add van"}
        </button>
      </section>

      {!vans.length ? (
        <div className="panel p-5">
          <EmptyState
            title={bn ? "আগে ভ্যান যোগ করুন" : "Add a van first"}
            detail={bn ? "ডেলিভারি বানাতে অন্তত একটা ভ্যান লাগবে।" : "Deliveries need at least one van."}
          />
        </div>
      ) : (
        <section className="panel flex flex-col gap-2 p-4 sm:flex-row">
          <select className="field" value={vanId} onChange={(e) => setVanId(e.target.value)}>
            {vans.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.plate_no ? ` · ${v.plate_no}` : ""}
              </option>
            ))}
          </select>
          <input
            className="field"
            placeholder={bn ? "গন্তব্য *" : "Destination *"}
            value={dest}
            onChange={(e) => setDest(e.target.value)}
          />
          <input
            className="field"
            placeholder={bn ? "বিল নং (ঐচ্ছিক)" : "Bill no (optional)"}
            value={saleBill}
            onChange={(e) => setSaleBill(e.target.value)}
          />
          <button
            className="btn btn-ghost"
            type="button"
            disabled={!vanId || !dest.trim()}
            onClick={() => {
              setError("");
              void (async () => {
                let sale_id: string | null = null;
                let customer_id: string | null = null;
                if (saleBill.trim()) {
                  const sale = await api.saleByBill(saleBill.trim());
                  sale_id = sale.id;
                  customer_id = sale.customer_id;
                }
                await api.createDelivery({
                  van_id: vanId,
                  destination: dest.trim(),
                  sale_id,
                  customer_id,
                });
                setDest("");
                setSaleBill("");
                setMsg(bn ? "ডেলিভারি তৈরি" : "Delivery created");
                await load();
              })().catch((e) => setError(e.message));
            }}
          >
            {bn ? "ডেলিভারি" : "Create delivery"}
          </button>
        </section>
      )}

      <div className="panel overflow-x-auto p-2">
        <table className="table">
          <thead>
            <tr>
              <th>Van</th>
              <th>{bn ? "গন্তব্য" : "Destination"}</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d) => (
              <tr key={d.id}>
                <td>{vans.find((v) => v.id === d.van_id)?.name || d.van_id.slice(0, 8)}</td>
                <td>{d.destination || "—"}</td>
                <td>{d.status}</td>
                <td>
                  {d.status !== "delivered" ? (
                    <button
                      className="btn btn-ghost text-xs"
                      type="button"
                      onClick={() =>
                        void api
                          .updateDelivery(d.id, {
                            status: d.status === "pending" ? "in_transit" : "delivered",
                          })
                          .then(load)
                          .catch((e) => setError(e.message))
                      }
                    >
                      {bn ? "আপডেট" : "Advance"}
                    </button>
                  ) : (
                    <span className="text-xs text-[var(--accent)]">{bn ? "ডেলিভারড" : "Done"}</span>
                  )}
                </td>
              </tr>
            ))}
            {!deliveries.length ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-sm text-[var(--muted)]">
                  {bn ? "এখনো ডেলিভারি নেই" : "No deliveries yet"}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
