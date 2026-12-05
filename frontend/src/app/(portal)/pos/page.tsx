"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, deviceId, money } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { enqueueOfflineSale } from "@/lib/offline";
import { getShopProfile } from "@/lib/shopProfiles";
import Link from "next/link";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import type { Customer, Product, Sale, Shift, Variant } from "@/lib/types";

type CartLine = {
  variant: Variant;
  productName: string;
  qty: number;
  useDealer: boolean;
  unitPrice: number;
  lineDiscount: number;
  editingPrice: boolean;
};

type PayMethod = "cash" | "bkash" | "nagad" | "bank" | "credit";

type HeldBill = {
  id: string;
  name: string;
  note: string;
  cart: CartLine[];
  billDiscount: string;
  invoicePhone: string;
  invoiceEmail: string;
  customerName: string;
  savedAt: string;
};

const HOLD_KEY = "dokan_held_bills";
const MIN_REDEEM = 100;

function listPrice(variant: Variant, useDealer: boolean) {
  return Number(useDealer ? variant.dealer_price : variant.retail_price) || 0;
}

function loadHeld(): HeldBill[] {
  try {
    const raw = localStorage.getItem(HOLD_KEY);
    return raw ? (JSON.parse(raw) as HeldBill[]) : [];
  } catch {
    return [];
  }
}

function saveHeld(bills: HeldBill[]) {
  localStorage.setItem(HOLD_KEY, JSON.stringify(bills));
}

export default function PosPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const bn = lang === "bn";
  const profile = getShopProfile(user?.shop?.business_type);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [hits, setHits] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<PayMethod>("cash");
  const [splitPay, setSplitPay] = useState(false);
  const [payCash, setPayCash] = useState("");
  const [payBkash, setPayBkash] = useState("");
  const [payNagad, setPayNagad] = useState("");
  const [payBank, setPayBank] = useState("");
  const [payCredit, setPayCredit] = useState("");
  const [txnId, setTxnId] = useState("");
  const [txnBkash, setTxnBkash] = useState("");
  const [txnNagad, setTxnNagad] = useState("");
  const [invoicePhone, setInvoicePhone] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [matched, setMatched] = useState<Customer | null>(null);
  const [lookupHint, setLookupHint] = useState("");
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [billDiscount, setBillDiscount] = useState("0");
  const [dealerDefault, setDealerDefault] = useState(profile.defaultDealer);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastCartSnapshot, setLastCartSnapshot] = useState<CartLine[]>([]);
  const [openShift, setOpenShift] = useState<Shift | null>(null);
  const [shiftCash, setShiftCash] = useState<string | null>(null);
  const [held, setHeld] = useState<HeldBill[]>([]);
  const [holdName, setHoldName] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponOff, setCouponOff] = useState(0);
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const subtotal = useMemo(() => {
    return cart.reduce((sum, line) => sum + line.unitPrice * line.qty - line.lineDiscount, 0);
  }, [cart]);

  const afterBillDiscount = Math.max(0, subtotal - Number(billDiscount || 0) - couponOff);
  const pointsDiscount = redeemPoints > 0 ? redeemPoints : 0;
  const total = Math.max(0, afterBillDiscount - pointsDiscount);
  const earnPreview = Math.floor((total * 5) / 1000);

  async function applyCoupon() {
    const code = couponCode.trim();
    if (!code) {
      setCouponOff(0);
      return;
    }
    try {
      const base = Math.max(0, subtotal - Number(billDiscount || 0));
      const p = await api.previewCoupon(code, base);
      setCouponOff(Number(p.discount));
      setMessage(bn ? `কুপন ${p.code}: −${money(p.discount)}` : `Coupon ${p.code}: −${money(p.discount)}`);
    } catch (e) {
      setCouponOff(0);
      setError(e instanceof Error ? e.message : "Coupon failed");
    }
  }

  const splitSum =
    Number(payCash || 0) +
    Number(payBkash || 0) +
    Number(payNagad || 0) +
    Number(payBank || 0) +
    Number(payCredit || 0);
  const splitRemaining = Math.round((total - splitSum) * 100) / 100;

  async function search(term = q, cat = category) {
    setError("");
    try {
      const data = await api.products(term.trim() || undefined, undefined, cat || undefined, 500);
      setHits(data.items);
      return data.items;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("pos.searchFailed"));
      return [] as Product[];
    }
  }

  /** Exact barcode → add to cart (Bisnesy-style scan) */
  async function searchOrScan() {
    const term = q.trim();
    if (!term) {
      await search();
      return;
    }
    const items = await search(term);
    const exact = items
      .flatMap((p) => p.variants.map((v) => ({ p, v })))
      .find((row) => (row.v.barcode || "").trim() === term);
    if (exact) {
      addVariant(exact.p.name, exact.v);
      setQ("");
      setMessage(bn ? `বারকোড: ${exact.p.name} যোগ` : `Barcode: added ${exact.p.name}`);
      searchInputRef.current?.focus();
    }
  }

  async function runLookup(phone = invoicePhone, email = invoiceEmail) {
    const p = phone.trim();
    const e = email.trim();
    if (!p && !e) {
      setMatched(null);
      setLookupHint("");
      setRedeemPoints(0);
      return;
    }
    try {
      const c = await api.lookupCustomer(p || undefined, e || undefined);
      if (c) {
        setMatched(c);
        setInvoicePhone(c.phone || p);
        setInvoiceEmail(c.email || e);
        setCustomerName(c.name);
        setLookupHint("");
        if ((c.loyalty_points || 0) < MIN_REDEEM) setRedeemPoints(0);
      } else {
        setMatched(null);
        setRedeemPoints(0);
        setLookupHint(
          bn
            ? "নতুন কাস্টমার — রেজিস্টার করতে মোবাইল + ইমেইল দুটোই দিন"
            : "New customer — enter both mobile + email to register",
        );
      }
    } catch (err) {
      setMatched(null);
      setLookupHint(err instanceof Error ? err.message : "Lookup failed");
    }
  }

  function scheduleLookup(phone: string, email: string) {
    if (lookupTimer.current) clearTimeout(lookupTimer.current);
    lookupTimer.current = setTimeout(() => void runLookup(phone, email), 450);
  }

  useEffect(() => {
    setDealerDefault(profile.defaultDealer);
    if (profile.emphasizeCredit) setMethod("credit");
  }, [profile.defaultDealer, profile.emphasizeCredit, profile.id]);

  useEffect(() => {
    void search("");
    void api
      .productCategories()
      .then((r) => {
        const merged = Array.from(new Set([...(r.categories || []), ...profile.categories]));
        setCategories(merged);
      })
      .catch(() => setCategories(profile.categories));
    void api
      .myOpenShift()
      .then(async (s) => {
        setOpenShift(s);
        if (s) {
          try {
            const sum = await api.shiftSummary(s.id);
            setShiftCash(sum.current_cash ?? sum.expected_cash);
          } catch {
            setShiftCash(null);
          }
        } else {
          setShiftCash(null);
        }
      })
      .catch(() => {
        setOpenShift(null);
        setShiftCash(null);
      });
    setHeld(loadHeld());
    const syncOnline = () => setOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      if (lookupTimer.current) clearTimeout(lookupTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  function addVariant(productName: string, variant: Variant) {
    setCart((prev) => {
      const existing = prev.find((l) => l.variant.id === variant.id);
      if (existing) {
        return prev.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          variant,
          productName,
          qty: 1,
          useDealer: dealerDefault,
          unitPrice: listPrice(variant, dealerDefault),
          lineDiscount: 0,
          editingPrice: false,
        },
      ];
    });
  }

  function setEditingPrice(id: string, editingPrice: boolean) {
    setCart((prev) => prev.map((l) => (l.variant.id === id ? { ...l, editingPrice } : l)));
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.variant.id === id ? { ...l, qty: Math.max(0, l.qty + delta) } : l))
        .filter((l) => l.qty > 0),
    );
  }

  function changeUnitPrice(id: string, value: string) {
    const unitPrice = Math.max(0, Number(value) || 0);
    setCart((prev) => prev.map((l) => (l.variant.id === id ? { ...l, unitPrice } : l)));
  }

  function toggleRedeem() {
    if (!matched) return;
    const bal = matched.loyalty_points || 0;
    if (bal < MIN_REDEEM) return;
    if (redeemPoints > 0) {
      setRedeemPoints(0);
      return;
    }
    const maxUse = Math.min(bal, Math.floor(afterBillDiscount));
    if (maxUse < MIN_REDEEM) return;
    setRedeemPoints(maxUse);
  }

  function buildPayments(): { method: string; amount: string; txn_id?: string }[] {
    if (!splitPay) {
      if (method === "cash") return [{ method: "cash", amount: String(total.toFixed(2)) }];
      if (method === "credit") return [{ method: "credit", amount: String(total.toFixed(2)) }];
      return [
        {
          method,
          amount: String(total.toFixed(2)),
          txn_id: txnId || `PORTAL-${Date.now()}`,
        },
      ];
    }
    const parts: { method: string; amount: string; txn_id?: string }[] = [];
    const cash = Number(payCash || 0);
    const bkash = Number(payBkash || 0);
    const nagad = Number(payNagad || 0);
    const bank = Number(payBank || 0);
    const credit = Number(payCredit || 0);
    if (cash > 0) parts.push({ method: "cash", amount: cash.toFixed(2) });
    if (bkash > 0)
      parts.push({
        method: "bkash",
        amount: bkash.toFixed(2),
        txn_id: txnBkash || `BK-${Date.now()}`,
      });
    if (nagad > 0)
      parts.push({
        method: "nagad",
        amount: nagad.toFixed(2),
        txn_id: txnNagad || `NG-${Date.now()}`,
      });
    if (bank > 0) parts.push({ method: "bank", amount: bank.toFixed(2) });
    if (credit > 0) parts.push({ method: "credit", amount: credit.toFixed(2) });
    return parts;
  }

  function fillRemainder(field: "cash" | "bkash" | "nagad" | "bank" | "credit") {
    const others =
      (field === "cash" ? 0 : Number(payCash || 0)) +
      (field === "bkash" ? 0 : Number(payBkash || 0)) +
      (field === "nagad" ? 0 : Number(payNagad || 0)) +
      (field === "bank" ? 0 : Number(payBank || 0)) +
      (field === "credit" ? 0 : Number(payCredit || 0));
    const rem = Math.max(0, Math.round((total - others) * 100) / 100);
    if (field === "cash") setPayCash(String(rem));
    if (field === "bkash") setPayBkash(String(rem));
    if (field === "nagad") setPayNagad(String(rem));
    if (field === "bank") setPayBank(String(rem));
    if (field === "credit") setPayCredit(String(rem));
  }

  function holdBill() {
    if (!cart.length) return;
    const bill: HeldBill = {
      id: `H-${Date.now()}`,
      name: holdName.trim() || (bn ? `হোল্ড ${held.length + 1}` : `Hold ${held.length + 1}`),
      note: "",
      cart,
      billDiscount,
      invoicePhone,
      invoiceEmail,
      customerName,
      savedAt: new Date().toISOString(),
    };
    const next = [bill, ...held].slice(0, 20);
    setHeld(next);
    saveHeld(next);
    setCart([]);
    setBillDiscount("0");
    setHoldName("");
    setMessage(bn ? `বিল হোল্ড: ${bill.name}` : `Bill held: ${bill.name}`);
  }

  function resumeHeld(bill: HeldBill) {
    setCart(bill.cart);
    setBillDiscount(bill.billDiscount);
    setInvoicePhone(bill.invoicePhone);
    setInvoiceEmail(bill.invoiceEmail);
    setCustomerName(bill.customerName);
    const next = held.filter((h) => h.id !== bill.id);
    setHeld(next);
    saveHeld(next);
    if (bill.invoicePhone || bill.invoiceEmail) {
      void runLookup(bill.invoicePhone, bill.invoiceEmail);
    }
    setMessage(bn ? `রিজিউম: ${bill.name}` : `Resumed: ${bill.name}`);
  }

  function discardHeld(id: string) {
    const next = held.filter((h) => h.id !== id);
    setHeld(next);
    saveHeld(next);
  }

  async function checkout() {
    if (!cart.length) return;
    if (!openShift) {
      setError(
        bn
          ? "আগে শিফট খুলুন (Shifts পেজ) — ক্যাশ হিসাব মিলবে না"
          : "Open a shift first (Shifts page) — cash drawer won’t match",
      );
      return;
    }
    let effectiveCouponOff = couponOff;
    if (couponCode.trim() && couponOff <= 0) {
      try {
        const base = Math.max(0, subtotal - Number(billDiscount || 0));
        const p = await api.previewCoupon(couponCode.trim(), base);
        effectiveCouponOff = Number(p.discount);
        setCouponOff(effectiveCouponOff);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Coupon failed");
        return;
      }
    }
    const payable = Math.max(
      0,
      subtotal - Number(billDiscount || 0) - effectiveCouponOff - pointsDiscount,
    );
    // rebuild payments against payable when single-method
    let payments = buildPayments();
    if (!splitPay) {
      payments = buildPayments();
      if (payments[0]) payments[0] = { ...payments[0], amount: String(payable.toFixed(2)) };
    }
    if (!payments.length) {
      setError(bn ? "পেমেন্ট অ্যামাউন্ট দিন" : "Enter payment amounts");
      return;
    }
    const paid = payments.reduce((s, p) => s + Number(p.amount), 0);
    if (Math.abs(paid - payable) > 0.02) {
      setError(
        bn
          ? `পেমেন্ট মোট ${money(paid)} ≠ বিল ${money(payable)}`
          : `Payments ${money(paid)} ≠ bill ${money(payable)}`,
      );
      return;
    }
    const phone = invoicePhone.trim();
    const email = invoiceEmail.trim();
    const wantsCredit = payments.some((p) => p.method === "credit");
    if (wantsCredit && !matched && !phone) {
      setError(bn ? "বাকির জন্য মোবাইল দিন" : "Credit needs a mobile number");
      return;
    }
    if (wantsCredit && !matched && !customerName.trim()) {
      setError(bn ? "বাকির জন্য কাস্টমারের নাম দিন" : "Enter customer name for credit");
      return;
    }
    if (wantsCredit && matched) {
      const creditAmt = payments
        .filter((p) => p.method === "credit")
        .reduce((s, p) => s + Number(p.amount), 0);
      const limit = Number(matched.credit_limit || 0);
      const due = Number(matched.current_due || 0);
      if (limit > 0 && due + creditAmt > limit + 0.02) {
        setError(
          bn
            ? `ক্রেডিট লিমিট ছাড়িয়ে যাবে (বাকি ${money(due)} + ${money(creditAmt)} > লিমিট ${money(limit)})`
            : `Credit limit exceeded (due ${money(due)} + ${money(creditAmt)} > limit ${money(limit)})`,
        );
        return;
      }
    }

    setBusy(true);
    setError("");
    setMessage("");
    setLastSale(null);
    let customerId = matched?.id || null;
    const effectiveEmail =
      email || (phone ? `${phone.replace(/\D/g, "") || "customer"}@customer.local` : "");
    // Ensure customer exists before credit sale
    if (wantsCredit && !customerId && phone) {
      try {
        const created = await api.createCustomer({
          name: customerName.trim() || `Customer ${phone}`,
          phone,
          email: effectiveEmail,
          credit_limit: 0,
        });
        customerId = created.id;
        setMatched(created);
      } catch (createErr) {
        try {
          const found = await api.lookupCustomer(phone, effectiveEmail || undefined);
          if (found) {
            customerId = found.id;
            setMatched(found);
          } else {
            throw createErr;
          }
        } catch {
          setBusy(false);
          setError(
            createErr instanceof Error
              ? createErr.message
              : bn
                ? "কাস্টমার তৈরি ব্যর্থ"
                : "Could not create customer",
          );
          return;
        }
      }
    }
    const payload = {
      items: cart.map((l) => ({
        variant_id: l.variant.id,
        qty: String(l.qty),
        unit_price: String(l.unitPrice.toFixed(2)),
        use_dealer_price: l.useDealer,
        discount: String(l.lineDiscount || 0),
      })),
      discount: String(Number(billDiscount || 0)),
      customer_id: customerId,
      customer_name: customerName.trim() || null,
      device_id: deviceId(),
      invoice_phone: phone || null,
      invoice_email: email || (wantsCredit ? effectiveEmail : null) || null,
      points_to_redeem: redeemPoints || 0,
      shift_id: openShift?.id || null,
      coupon_code: couponCode.trim() || null,
      payments,
    };

    try {
      if (!navigator.onLine) {
        enqueueOfflineSale(payload);
        setMessage(bn ? "অফলাইন কিউতে সেভ হয়েছে" : "Saved to offline queue");
        setCart([]);
        return;
      }
      const snapshot = [...cart];
      const sale = await api.createSale(payload);
      if (openShift?.id) {
        void api
          .shiftSummary(openShift.id)
          .then((sum) => setShiftCash(sum.current_cash ?? sum.expected_cash))
          .catch(() => undefined);
      }
      setLastCartSnapshot(snapshot);
      setLastSale(sale);
      const loyaltyBit = sale.loyalty
        ? bn
          ? ` · পয়েন্ট +${sale.loyalty.points_earned} / বাকি ${sale.loyalty.points_balance}`
          : ` · points +${sale.loyalty.points_earned} / bal ${sale.loyalty.points_balance}`
        : "";
      const deliveryNote = sale.invoice_delivery?.detail ? ` · ${sale.invoice_delivery.detail}` : "";
      setMessage(
        `${t("pos.saleSaved", { bill: sale.bill_no, total: money(sale.total) })}${loyaltyBit}${deliveryNote}`,
      );
      setCart([]);
      setTxnId("");
      setTxnBkash("");
      setTxnNagad("");
      setPayCash("");
      setPayBkash("");
      setPayNagad("");
      setPayCredit("");
      setBillDiscount("0");
      setCouponCode("");
      setCouponOff(0);
      setRedeemPoints(0);
      if (phone || email) void runLookup(phone, email);
    } catch (err) {
      if (!navigator.onLine) {
        enqueueOfflineSale(payload);
        setMessage(bn ? "নেট নেই — কিউতে রাখা হয়েছে" : "Offline — queued");
        setCart([]);
      } else {
        setError(err instanceof Error ? err.message : t("pos.saleFailed"));
      }
    } finally {
      setBusy(false);
    }
  }

  function printInvoice() {
    window.print();
  }

  function shareWhatsApp() {
    if (!lastSale) return;
    const shop = user?.shop?.name || "Dokan";
    const link =
      lastSale.public_token && typeof window !== "undefined"
        ? `${window.location.origin}/b/${lastSale.public_token}`
        : "";
    const lines = lastCartSnapshot
      .map((l) => `• ${l.productName} ${l.qty}×${money(l.unitPrice)}`)
      .join("\n");
    const text = [
      `${shop}`,
      `Bill ${lastSale.bill_no}`,
      lines,
      `${bn ? "মোট" : "Total"}: ৳${money(lastSale.total)}`,
      link,
    ]
      .filter(Boolean)
      .join("\n");
    const phone = invoicePhone.trim();
    const url = phone
      ? `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "880")}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function resendInvoice(channel: "sms" | "email") {
    if (!lastSale) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.notifySale(lastSale.bill_no, {
        channels: [channel],
        phone: invoicePhone.trim() || null,
        email: invoiceEmail.trim() || null,
      });
      setMessage(r.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Notify failed");
    } finally {
      setBusy(false);
    }
  }

  const canRedeem = Boolean(matched && (matched.loyalty_points || 0) >= MIN_REDEEM);

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          title={bn ? profile.sellLabelBn : profile.sellLabelEn}
          subtitle={`${bn ? profile.posSubtitleBn : profile.posSubtitleEn}${!online ? (bn ? " · অফলাইন" : " · Offline") : ""}`}
          actions={
            <Link className="btn btn-ghost btn-sm" href="/chat">
              {bn ? "AI জিজ্ঞাসা" : "Ask AI"}
            </Link>
          }
        />

        <div className="flex flex-wrap gap-2 text-xs">
          <span
            className="rounded-full px-3 py-1 font-semibold text-white"
            style={{ background: profile.accent }}
          >
            {bn ? profile.bn : profile.en}
          </span>
          {openShift ? (
            <a
              href="/shifts"
              className="rounded-full bg-[var(--accent-soft,var(--surface-2))] px-3 py-1 font-semibold text-[var(--accent)]"
            >
              {bn ? "শিফট চলছে" : "Shift open"} · {bn ? "ক্যাশ" : "cash"}{" "}
              {shiftCash != null ? money(shiftCash) : "…"}
            </a>
          ) : (
            <a href="/shifts" className="rounded-full border border-[var(--line)] px-3 py-1 font-semibold text-[var(--muted)]">
              {bn ? "শিফট খুলুন — শুরুর ক্যাশ দিন" : "Open shift — enter opening cash"}
            </a>
          )}
          {held.length ? (
            <span className="rounded-full border border-[var(--line)] px-3 py-1">
              {bn ? `হোল্ড ${held.length}` : `Held ${held.length}`}
            </span>
          ) : null}
          {profile.emphasizeCredit ? (
            <span className="rounded-full border border-[var(--warn)] px-3 py-1 font-semibold text-[var(--warn)]">
              {bn ? "বাকি / কিস্তি ফোকাস" : "Credit / part-pay focus"}
            </span>
          ) : null}
          {profile.showExpiry ? (
            <a href="/dashboard" className="rounded-full border border-[var(--line)] px-3 py-1 font-semibold">
              {bn ? "এক্সপায়ারি চেক" : "Check expiry"}
            </a>
          ) : null}
        </div>
        <p className="text-xs text-[var(--muted)]">{bn ? profile.customerHintBn : profile.customerHintEn}</p>

        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="panel p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold tracking-tight">
                {bn ? "পণ্য · ক্যাটাগরি · বারকোড" : "Products · category · barcode"}
              </h2>
              <button
                type="button"
                className="toggle-pill"
                data-on={dealerDefault}
                onClick={() => setDealerDefault((v) => !v)}
              >
                {dealerDefault ? (bn ? "ডিলার দাম" : "Dealer price") : (bn ? "রিটেইল দাম" : "Retail price")}
              </button>
            </div>

            <div className="filter-row mb-3">
              <button
                type="button"
                className="filter-chip"
                data-active={!category}
                onClick={() => {
                  setCategory("");
                  void search(q, "");
                }}
              >
                {bn ? "সব" : "All"}
              </button>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="filter-chip"
                  data-active={category === c}
                  onClick={() => {
                    setCategory(c);
                    void search(q, c);
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <form
              className="mb-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void searchOrScan();
              }}
            >
              <input
                ref={searchInputRef}
                className="field"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={bn ? "নাম বা বারকোড — Enter এ স্ক্যান" : "Name or barcode — Enter to scan"}
                autoFocus
              />
              <button className="btn btn-primary shrink-0" type="submit">
                {t("pos.find")}
              </button>
            </form>

            {hits.length === 0 ? (
              <EmptyState
                title={bn ? "কোনো পণ্য নেই" : "No products"}
                detail={bn ? "ক্যাটাগরি বদলান, বা সার্চ করুন।" : "Try another category or search."}
              />
            ) : (
              <div className="pos-catalog">
                {hits.flatMap((p) =>
                  p.variants.map((v) => {
                    const low = Number(v.current_stock) <= Number(v.low_stock_threshold);
                    const price = dealerDefault ? v.dealer_price : v.retail_price;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className="pos-tile"
                        data-low={low}
                        onClick={() => addVariant(p.name, v)}
                      >
                        <span className="pos-tile-name">
                          {p.name}
                          {v.name && v.name !== "Default" ? ` · ${v.name}` : ""}
                        </span>
                        <span className="pos-tile-meta">
                          {p.category || "General"}
                          {low ? ` · ${bn ? "লো স্টক" : "low stock"} ${v.current_stock}` : ` · ${v.current_stock}`}
                        </span>
                        <span className="pos-tile-price">{money(price)}</span>
                      </button>
                    );
                  }),
                )}
              </div>
            )}
          </section>

          <section className="panel flex flex-col p-4">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold">{t("pos.cart")}</h2>
              <div className="flex items-center gap-2">
                <input
                  className="field w-28 py-1 text-xs"
                  value={holdName}
                  onChange={(e) => setHoldName(e.target.value)}
                  placeholder={bn ? "হোল্ড নাম" : "Hold name"}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={!cart.length}
                  onClick={holdBill}
                >
                  {bn ? "হোল্ড" : "Hold"}
                </button>
                <span className="text-xs text-[var(--muted)]">{cart.length}</span>
              </div>
            </div>

            {held.length ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {held.map((h) => (
                  <span
                    key={h.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-xs"
                  >
                    <button type="button" className="font-semibold" onClick={() => resumeHeld(h)}>
                      {h.name} · {h.cart.length}
                    </button>
                    <button type="button" className="text-[var(--danger)]" onClick={() => discardHeld(h.id)}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="min-h-[8rem] flex-1 overflow-auto">
              {cart.length === 0 ? (
                <EmptyState
                  title={t("pos.empty")}
                  detail={bn ? "বামে পণ্য ট্যাপ করুন — Enter এ বারকোড স্ক্যান।" : "Tap a product on the left — Enter scans a barcode."}
                />
              ) : (
                cart.map((line) => {
                  const catalog = listPrice(line.variant, line.useDealer);
                  const edited = Math.abs(line.unitPrice - catalog) > 0.001;
                  const showEditor = line.editingPrice || edited;
                  return (
                    <div
                      key={line.variant.id}
                      className="mb-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)] p-3"
                    >
                      <p className="text-sm font-semibold">
                        {line.productName} · {line.variant.name}
                        {line.useDealer ? " (D)" : ""}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <div className="qty-stepper">
                          <button
                            type="button"
                            onClick={() => changeQty(line.variant.id, -0.5)}
                            aria-label="Decrease"
                          >
                            −
                          </button>
                          <input
                            className="w-16 border-0 bg-transparent text-center text-sm font-semibold tabular-nums outline-none"
                            type="number"
                            min={0.001}
                            step="0.001"
                            value={line.qty}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isFinite(v) || v < 0) return;
                              setCart((prev) =>
                                prev
                                  .map((l) =>
                                    l.variant.id === line.variant.id ? { ...l, qty: v } : l,
                                  )
                                  .filter((l) => l.qty > 0),
                              );
                            }}
                            aria-label="Qty"
                          />
                          <button
                            type="button"
                            onClick={() => changeQty(line.variant.id, 0.5)}
                            aria-label="Increase"
                          >
                            +
                          </button>
                        </div>
                        <span className="ml-auto text-sm font-semibold tabular-nums">
                          {money(line.unitPrice)}
                          {edited ? " *" : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-sm tabular-nums text-[var(--muted)]">
                        {line.qty} × {money(line.unitPrice)} = {money(line.unitPrice * line.qty)}
                      </p>

                      {!showEditor ? (
                        <button
                          type="button"
                          className="mt-2 text-xs font-semibold text-[var(--accent)]"
                          onClick={() => setEditingPrice(line.variant.id, true)}
                        >
                          {bn ? "দাম এডিট করুন" : "Edit price"}
                        </button>
                      ) : (
                        <div className="mt-2 rounded-[10px] border border-[var(--line)] bg-[var(--panel)] p-2.5">
                          <p className="text-xs text-[var(--muted)]">
                            {bn ? "সাধারণ দাম" : "Normal price"}: {money(catalog)}
                          </p>
                          <label className="mt-2 flex items-center gap-1.5 text-xs font-semibold">
                            {bn ? "বিক্রি ৳" : "Sell ৳"}
                            <input
                              className="field w-24 border-[var(--accent)] py-1.5 text-base font-bold tabular-nums"
                              type="number"
                              min={0}
                              step="0.01"
                              value={line.unitPrice}
                              autoFocus={line.editingPrice && !edited}
                              onChange={(e) => changeUnitPrice(line.variant.id, e.target.value)}
                              onFocus={(e) => e.currentTarget.select()}
                            />
                          </label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm px-2 text-xs"
                              onClick={() => {
                                changeUnitPrice(line.variant.id, String(catalog));
                                setEditingPrice(line.variant.id, false);
                              }}
                            >
                              {bn ? "সাধারণ দামে ফেরত" : "Reset to normal"}
                            </button>
                            {!edited ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm px-2 text-xs"
                                onClick={() => setEditingPrice(line.variant.id, false)}
                              >
                                {bn ? "বন্ধ" : "Close"}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-3 space-y-3 border-t border-[var(--line)] pt-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="field-label">
                  {bn ? "মোবাইল" : "Mobile"}
                  <input
                    className="field mt-1.5"
                    value={invoicePhone}
                    onChange={(e) => {
                      setInvoicePhone(e.target.value);
                      scheduleLookup(e.target.value, invoiceEmail);
                    }}
                    onBlur={() => void runLookup()}
                    placeholder="01XXXXXXXXX"
                  />
                </label>
                <label className="field-label">
                  {bn ? "ইমেইল" : "Email"}
                  <input
                    className="field mt-1.5"
                    type="email"
                    value={invoiceEmail}
                    onChange={(e) => {
                      setInvoiceEmail(e.target.value);
                      scheduleLookup(invoicePhone, e.target.value);
                    }}
                    onBlur={() => void runLookup()}
                    placeholder="name@example.com"
                  />
                </label>
              </div>

              {!matched ? (
                <label className="field-label">
                  {bn ? "নাম (নতুন কাস্টমার)" : "Name (new customer)"}
                  <input
                    className="field mt-1.5"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={
                      method === "credit" || (splitPay && Number(payCredit || 0) > 0)
                        ? bn
                          ? "বাকির জন্য দরকার"
                          : "Required for credit"
                        : bn
                          ? "ঐচ্ছিক"
                          : "Optional"
                    }
                  />
                </label>
              ) : null}

              {matched ? (
                <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5 text-sm">
                  <p className="font-semibold">{matched.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {matched.phone} · {matched.email}
                    {matched.area ? ` · ${matched.area}` : ""}
                  </p>
                  <p className="mt-1.5 tabular-nums">
                    <span className="font-semibold text-[var(--accent)]">
                      {matched.loyalty_points} {bn ? "পয়েন্ট" : "pts"}
                    </span>
                    {" · "}
                    {bn ? "বাকি" : "due"} {money(matched.current_due)}
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm mt-2"
                    disabled={!canRedeem}
                    onClick={toggleRedeem}
                  >
                    {redeemPoints > 0
                      ? bn
                        ? `রিডিম বন্ধ (${redeemPoints})`
                        : `Clear redeem (${redeemPoints})`
                      : canRedeem
                        ? bn
                          ? "পয়েন্ট রিডিম করো"
                          : "Redeem points"
                        : bn
                          ? `রিডিম করতে কমপক্ষে ${MIN_REDEEM} পয়েন্ট লাগে`
                          : `Need ≥ ${MIN_REDEEM} points to redeem`}
                  </button>
                </div>
              ) : lookupHint ? (
                <p className="text-xs text-[var(--muted)]">{lookupHint}</p>
              ) : (
                <p className="text-xs text-[var(--muted)]">
                  {bn
                    ? "মোবাইল বা ইমেইল দিলে কাস্টমার + পয়েন্ট দেখাবে; ইনভয়েসও যাবে।"
                    : "Enter mobile or email to load customer + points; invoice sends too."}
                </p>
              )}

              <label className="field-label">
                {bn ? "বিল ডিসকাউন্ট" : "Bill discount"}
                <input
                  className="field mt-1.5"
                  value={billDiscount}
                  onChange={(e) => setBillDiscount(e.target.value)}
                />
              </label>

              <div className="flex gap-2">
                <input
                  className="field flex-1"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setCouponOff(0);
                  }}
                  placeholder={bn ? "কুপন কোড" : "Coupon code"}
                />
                <button className="btn btn-ghost shrink-0" type="button" onClick={() => void applyCoupon()}>
                  {bn ? "অ্যাপ্লাই" : "Apply"}
                </button>
              </div>

              <div className="space-y-1 border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5 text-sm">
                {couponOff > 0 ? (
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>{bn ? "কুপন" : "Coupon"}</span>
                    <span className="tabular-nums">−{money(couponOff)}</span>
                  </div>
                ) : null}
                {pointsDiscount > 0 ? (
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>{bn ? "পয়েন্ট ছাড়" : "Points discount"}</span>
                    <span className="tabular-nums">−{money(pointsDiscount)}</span>
                  </div>
                ) : null}
                <div className="flex items-end justify-between gap-3">
                  <span className="text-[var(--muted)]">{bn ? "মোট" : "Total"}</span>
                  <span className="stat-value text-xl">{money(total)}</span>
                </div>
                {matched ? (
                  <p className="text-xs text-[var(--muted)]">
                    {bn ? `এই বিলে ≈ ${earnPreview} পয়েন্ট পাবে` : `This bill earns ≈ ${earnPreview} pts`}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="field-label mb-0">{t("pos.payment")}</p>
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={splitPay}
                      onChange={(e) => setSplitPay(e.target.checked)}
                    />
                    {bn ? "স্প্লিট (ক্যাশ+বিকাশ+বাকি)" : "Split pay"}
                  </label>
                </div>

                {!splitPay ? (
                  <>
                    <div className="seg w-full">
                      {(["cash", "bkash", "nagad", "bank", "credit"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className="seg-btn flex-1"
                          data-active={method === m}
                          onClick={() => setMethod(m)}
                        >
                          {t(`pay.${m}` as "pay.cash")}
                        </button>
                      ))}
                    </div>
                    {method === "bkash" || method === "nagad" ? (
                      <label className="field-label mt-2 block">
                        {t("pos.txnId")}
                        <input
                          className="field mt-1.5"
                          value={txnId}
                          onChange={(e) => setTxnId(e.target.value)}
                        />
                      </label>
                    ) : null}
                  </>
                ) : (
                  <div className="space-y-2 rounded-[12px] border border-[var(--line)] p-3">
                    <p className="text-xs text-[var(--muted)]">
                      {bn ? "বাকি" : "Remaining"}:{" "}
                      <strong className={splitRemaining === 0 ? "text-[var(--accent)]" : "text-[var(--danger)]"}>
                        {money(splitRemaining)}
                      </strong>
                    </p>
                    {(
                      [
                        ["cash", payCash, setPayCash],
                        ["bkash", payBkash, setPayBkash],
                        ["nagad", payNagad, setPayNagad],
                        ["bank", payBank, setPayBank],
                        ["credit", payCredit, setPayCredit],
                      ] as const
                    ).map(([key, val, setVal]) => (
                      <div key={key} className="flex items-center gap-2">
                        <span className="w-14 text-xs font-semibold uppercase">{key}</span>
                        <input
                          className="field flex-1 py-1.5"
                          inputMode="decimal"
                          value={val}
                          onChange={(e) => setVal(e.target.value)}
                          placeholder="0"
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-xs"
                          onClick={() => fillRemainder(key)}
                        >
                          {bn ? "বাকি ভরুন" : "Fill rest"}
                        </button>
                      </div>
                    ))}
                    {Number(payBkash || 0) > 0 ? (
                      <input
                        className="field py-1.5 text-xs"
                        placeholder="bKash Txn ID"
                        value={txnBkash}
                        onChange={(e) => setTxnBkash(e.target.value)}
                      />
                    ) : null}
                    {Number(payNagad || 0) > 0 ? (
                      <input
                        className="field py-1.5 text-xs"
                        placeholder="Nagad Txn ID"
                        value={txnNagad}
                        onChange={(e) => setTxnNagad(e.target.value)}
                      />
                    ) : null}
                  </div>
                )}
              </div>

              <button
                id="pos-checkout-btn"
                className="btn btn-primary w-full"
                disabled={busy || !cart.length}
                onClick={() => void checkout()}
                type="button"
              >
                {busy ? t("pos.saving") : `${t("pos.complete")} · ${money(total)}`}
              </button>

              {lastSale ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <button className="btn btn-ghost w-full" type="button" onClick={printInvoice}>
                    {bn ? "রসিদ প্রিন্ট" : "Print receipt"}
                  </button>
                  <button className="btn btn-ghost w-full" type="button" onClick={shareWhatsApp}>
                    WhatsApp
                  </button>
                  <button
                    className="btn btn-ghost w-full"
                    type="button"
                    disabled={busy || !invoicePhone.trim()}
                    onClick={() => void resendInvoice("sms")}
                  >
                    SMS
                  </button>
                  <button
                    className="btn btn-ghost w-full"
                    type="button"
                    disabled={
                      busy ||
                      !invoiceEmail.trim() ||
                      invoiceEmail.includes("@customer.local")
                    }
                    onClick={() => void resendInvoice("email")}
                  >
                    {bn ? "মেইল" : "Email"}
                  </button>
                </div>
              ) : null}

              {message ? <Alert tone="ok">{message}</Alert> : null}
              {error ? <Alert>{error}</Alert> : null}
            </div>
          </section>
        </div>

        {cart.length > 0 ? (
          <div className="pos-sticky-pay no-print">
            <div>
              <p className="text-xs text-[var(--muted)]">
                {cart.length} {bn ? "আইটেম" : "items"}
              </p>
              <p className="stat-value text-lg">{money(total)}</p>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={busy}
              onClick={() => {
                document.getElementById("pos-checkout-btn")?.scrollIntoView({ behavior: "smooth", block: "center" });
                void checkout();
              }}
            >
              {busy ? t("pos.saving") : t("pos.complete")}
            </button>
          </div>
        ) : null}
      </div>

      {lastSale ? (
        <section className="print-receipt thermal panel p-5" aria-label="Invoice">
          <div className="no-print mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{bn ? "থার্মাল রসিদ" : "Thermal receipt"}</h2>
            <button className="btn btn-primary btn-sm" type="button" onClick={printInvoice}>
              {bn ? "প্রিন্ট" : "Print"}
            </button>
          </div>
          <div className="receipt-body space-y-1 text-sm">
            {user?.shop?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.shop.logo_url}
                alt=""
                className="mx-auto mb-1 h-14 w-14 rounded-full object-cover"
              />
            ) : null}
            <p className="text-center text-base font-bold">{user?.shop?.name || "Dokan POS"}</p>
            {[
              user?.shop?.address,
              user?.shop?.union_name,
              user?.shop?.upazila,
              user?.shop?.district,
              user?.shop?.division,
            ]
              .filter(Boolean)
              .join(", ") ? (
              <p className="text-center text-[10px] text-[var(--muted)]">
                {[
                  user?.shop?.address,
                  user?.shop?.union_name,
                  user?.shop?.upazila,
                  user?.shop?.district,
                  user?.shop?.division,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            ) : null}
            {user?.shop?.phone ? (
              <p className="text-center text-[10px] text-[var(--muted)]">{user.shop.phone}</p>
            ) : null}
            <p className="text-center text-xs">{lastSale.bill_no}</p>
            <p className="text-center text-xs text-[var(--muted)]">
              {new Date(lastSale.created_at).toLocaleString()}
            </p>
            {lastSale.customer_name || lastSale.customer_phone ? (
              <div className="py-1 text-center text-xs">
                <p className="font-medium">{lastSale.customer_name || (bn ? "কাস্টমার" : "Customer")}</p>
                {lastSale.customer_phone ? (
                  <p className="text-[var(--muted)]">{lastSale.customer_phone}</p>
                ) : null}
                {lastSale.customer_email ? (
                  <p className="text-[10px] text-[var(--muted)]">{lastSale.customer_email}</p>
                ) : null}
              </div>
            ) : null}
            <hr className="border-dashed border-[var(--line)]" />
            <ul className="space-y-1 py-1">
              {lastCartSnapshot.map((line) => (
                <li key={line.variant.id} className="flex justify-between gap-2 text-xs">
                  <span>
                    {line.productName} · {line.variant.name}
                    <br />
                    {line.qty} × {money(line.unitPrice)}
                  </span>
                  <span className="tabular-nums font-semibold">
                    {money(line.unitPrice * line.qty - line.lineDiscount)}
                  </span>
                </li>
              ))}
            </ul>
            <hr className="border-dashed border-[var(--line)]" />
            <div className="space-y-0.5 text-xs">
              <div className="flex justify-between">
                <span>{bn ? "সাবটোটাল" : "Subtotal"}</span>
                <span className="tabular-nums">{money(lastSale.subtotal)}</span>
              </div>
              {Number(lastSale.discount) > 0 ? (
                <div className="flex justify-between">
                  <span>{bn ? "ডিসকাউন্ট" : "Discount"}</span>
                  <span className="tabular-nums">−{money(lastSale.discount)}</span>
                </div>
              ) : null}
              {Number(lastSale.points_discount || lastSale.loyalty?.points_discount || 0) > 0 ? (
                <div className="flex justify-between">
                  <span>{bn ? "পয়েন্ট" : "Points"}</span>
                  <span className="tabular-nums">
                    −{money(lastSale.points_discount || lastSale.loyalty?.points_discount || "0")}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm font-bold">
                <span>{bn ? "মোট" : "Total"}</span>
                <span className="tabular-nums">{money(lastSale.total)}</span>
              </div>
              {lastSale.loyalty ? (
                <div className="space-y-0.5 border-t border-dashed border-[var(--line)] pt-1 text-[10px] text-[var(--muted)]">
                  {lastSale.loyalty.points_earned ? (
                    <div className="flex justify-between">
                      <span>{bn ? "অর্জিত পয়েন্ট" : "Points earned"}</span>
                      <span>{lastSale.loyalty.points_earned}</span>
                    </div>
                  ) : null}
                  {lastSale.loyalty.points_redeemed ? (
                    <div className="flex justify-between">
                      <span>{bn ? "ব্যবহৃত পয়েন্ট" : "Points used"}</span>
                      <span>{lastSale.loyalty.points_redeemed}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span>{bn ? "পয়েন্ট ব্যালেন্স" : "Points balance"}</span>
                    <span>{lastSale.loyalty.points_balance}</span>
                  </div>
                </div>
              ) : null}
            </div>
            {lastSale.payments?.length ? (
              <>
                <hr className="border-dashed border-[var(--line)]" />
                <ul className="space-y-0.5 text-xs">
                  {lastSale.payments.map((p) => (
                    <li key={p.id} className="flex justify-between">
                      <span className="uppercase">{p.method}</span>
                      <span className="tabular-nums">{money(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {lastSale.public_token ? (
              <p className="break-all pt-2 text-center text-[10px] text-[var(--muted)]">
                {typeof window !== "undefined"
                  ? `${window.location.origin}/b/${lastSale.public_token}`
                  : `/b/${lastSale.public_token}`}
              </p>
            ) : null}
            <p className="pt-2 text-center text-[10px] text-[var(--muted)]">
              {bn ? "ধন্যবাদ · আবার আসবেন" : "Thank you · Come again"}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
