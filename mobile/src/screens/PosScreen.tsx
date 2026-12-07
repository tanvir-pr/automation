import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError, deviceId, money } from "../api";
import { enqueueOfflineSale, flushOfflineQueue, getOfflineQueue } from "../offline";
import { storageGet, storageSet } from "../storage";
import type { Customer, Product, Shift, Variant } from "../types";
import { colors, glassStyle, radius, shadow, space, tabReserve, type } from "../theme";
import { useAuth } from "../auth";
import { Atmosphere, Msg } from "../ui";

type CartLine = {
  variant: Variant;
  productName: string;
  qty: number;
  useDealer: boolean;
  sellPriceText: string;
  editingPrice: boolean;
};

type PayMethod = "cash" | "bkash" | "nagad" | "bank" | "credit";
type SheetStep = "items" | "pay";

const MIN_REDEEM = 100;

const PAY_LABEL: Record<PayMethod, string> = {
  cash: "Cash",
  bkash: "bKash",
  nagad: "Nagad",
  bank: "Bank",
  credit: "Due",
};

type HeldBill = {
  id: string;
  name: string;
  cart: CartLine[];
  savedAt: string;
};

const HOLD_KEY = "dokan_mobile_held_bills";

function listUnit(variant: Variant, useDealer: boolean) {
  return Number(useDealer ? variant.dealer_price : variant.retail_price) || 0;
}

function sellUnit(line: CartLine) {
  const n = Number(line.sellPriceText);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function PosScreen() {
  const insets = useSafeAreaInsets();
  const { shopName } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const scanLock = useRef(false);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [dealer, setDealer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<PayMethod>("cash");
  const [splitPay, setSplitPay] = useState(false);
  const [payCash, setPayCash] = useState("");
  const [payBkash, setPayBkash] = useState("");
  const [payNagad, setPayNagad] = useState("");
  const [payBank, setPayBank] = useState("");
  const [payCredit, setPayCredit] = useState("");
  const [txnId, setTxnId] = useState("");
  const [openShift, setOpenShift] = useState<Shift | null>(null);
  const [held, setHeld] = useState<HeldBill[]>([]);
  const [lastLines, setLastLines] = useState<CartLine[]>([]);
  const [success, setSuccess] = useState<{ bill: string; total: string; offline?: boolean } | null>(
    null,
  );
  const successScale = useRef(new Animated.Value(0.72)).current;
  const [queued, setQueued] = useState(0);
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [matched, setMatched] = useState<Customer | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponOff, setCouponOff] = useState(0);
  const [sheetStep, setSheetStep] = useState<SheetStep>("items");
  const [billDiscount, setBillDiscount] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState("");
  const [redeemPoints, setRedeemPoints] = useState(0);

  const search = useCallback(async (term = q, cat = category) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.products(term.trim() || undefined, undefined, cat || undefined);
      setItems(data.items);
      return data.items;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Load failed");
      return [] as Product[];
    } finally {
      setLoading(false);
    }
  }, [q, category]);

  useEffect(() => {
    void api
      .productCategories()
      .then((r) => setCategories(r.categories || []))
      .catch(() => undefined);
    void api.myOpenShift().then(setOpenShift).catch(() => setOpenShift(null));
    void storageGet(HOLD_KEY).then((raw) => {
      if (raw) {
        try {
          setHeld(JSON.parse(raw) as HeldBill[]);
        } catch {
          /* ignore */
        }
      }
    });
    void getOfflineQueue().then((queue) => setQueued(queue.length));
    void flushOfflineQueue()
      .then((r) => {
        if (r.synced) setMsg(`অফলাইন সিঙ্ক ${r.synced}`);
        return getOfflineQueue();
      })
      .then((q) => setQueued(q.length))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      void search(q, category);
    }, [search, q, category]),
  );

  useEffect(() => {
    if (!success) return;
    successScale.setValue(0.72);
    Animated.spring(successScale, {
      toValue: 1,
      friction: 6,
      tension: 140,
      useNativeDriver: true,
    }).start();
    const t = setTimeout(() => setSuccess(null), 1800);
    return () => clearTimeout(t);
  }, [success, successScale]);

  function pickCategory(cat: string) {
    setCategory(cat);
    void search(q, cat);
  }

  function addVariant(productName: string, variant: Variant) {
    setSheetStep("items");
    setCart((prev) => {
      const existing = prev.find((l) => l.variant.id === variant.id);
      if (existing) {
        return prev.map((l) =>
          l.variant.id === variant.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      const unit = listUnit(variant, dealer);
      return [
        ...prev,
        {
          variant,
          productName,
          qty: 1,
          useDealer: dealer,
          sellPriceText: String(unit),
          editingPrice: false,
        },
      ];
    });
  }

  async function searchOrScan() {
    const term = q.trim();
    const list = await search(term);
    if (!term) return;
    const exact = list
      .flatMap((p) => p.variants.map((v) => ({ p, v })))
      .find((row) => (row.v.barcode || "").trim() === term);
    if (exact) {
      addVariant(exact.p.name, exact.v);
      setQ("");
      setMsg(`বারকোড: ${exact.p.name}`);
    }
  }

  function bumpQty(variantId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.variant.id !== variantId) return l;
          const next = Math.round((l.qty + delta) * 100) / 100;
          return { ...l, qty: Math.max(0, next) };
        })
        .filter((l) => l.qty > 0),
    );
  }

  function setSellPrice(variantId: string, text: string) {
    const cleaned = text.replace(/[^\d.]/g, "");
    setCart((prev) =>
      prev.map((l) => (l.variant.id === variantId ? { ...l, sellPriceText: cleaned } : l)),
    );
  }

  function removeLine(variantId: string) {
    setCart((prev) => {
      const next = prev.filter((l) => l.variant.id !== variantId);
      if (!next.length) setSheetStep("items");
      return next;
    });
  }

  const subtotal = cart.reduce((sum, l) => sum + sellUnit(l) * l.qty, 0);
  const afterBillDiscount = Math.max(0, subtotal - Number(billDiscount || 0) - couponOff);
  const pointsDiscount = redeemPoints > 0 ? redeemPoints : 0;
  const total = Math.max(0, afterBillDiscount - pointsDiscount);
  const canRedeem = Boolean(matched && (matched.loyalty_points || 0) >= MIN_REDEEM);
  const splitSum =
    Number(payCash || 0) +
    Number(payBkash || 0) +
    Number(payNagad || 0) +
    Number(payBank || 0) +
    Number(payCredit || 0);
  const splitRemaining = Math.round((total - splitSum) * 100) / 100;

  function buildPayments() {
    if (!splitPay) {
      if (method === "cash") return [{ method: "cash", amount: String(total.toFixed(2)) }];
      if (method === "credit") return [{ method: "credit", amount: String(total.toFixed(2)) }];
      return [
        {
          method,
          amount: String(total.toFixed(2)),
          txn_id: txnId || `MOB-${Date.now()}`,
        },
      ];
    }
    const parts: { method: string; amount: string; txn_id?: string }[] = [];
    if (Number(payCash || 0) > 0)
      parts.push({ method: "cash", amount: Number(payCash).toFixed(2) });
    if (Number(payBkash || 0) > 0)
      parts.push({
        method: "bkash",
        amount: Number(payBkash).toFixed(2),
        txn_id: txnId || `BK-${Date.now()}`,
      });
    if (Number(payNagad || 0) > 0)
      parts.push({
        method: "nagad",
        amount: Number(payNagad).toFixed(2),
        txn_id: txnId || `NG-${Date.now()}`,
      });
    if (Number(payBank || 0) > 0)
      parts.push({
        method: "bank",
        amount: Number(payBank).toFixed(2),
        txn_id: txnId || `BN-${Date.now()}`,
      });
    if (Number(payCredit || 0) > 0)
      parts.push({ method: "credit", amount: Number(payCredit).toFixed(2) });
    return parts;
  }

  async function persistHeld(next: HeldBill[]) {
    setHeld(next);
    await storageSet(HOLD_KEY, JSON.stringify(next));
  }

  async function holdBill() {
    if (!cart.length) return;
    const bill: HeldBill = {
      id: `H-${Date.now()}`,
      name: `Hold ${held.length + 1}`,
      cart,
      savedAt: new Date().toISOString(),
    };
    await persistHeld([bill, ...held].slice(0, 15));
    setCart([]);
    setSheetStep("items");
    setMsg(`হোল্ড: ${bill.name}`);
  }

  async function resumeHeld(bill: HeldBill) {
    setCart(bill.cart);
    await persistHeld(held.filter((h) => h.id !== bill.id));
    setMsg(`রিজিউম: ${bill.name}`);
  }

  async function onBarcode(code: string) {
    if (scanLock.current) return;
    scanLock.current = true;
    setScannerOpen(false);
    setQ(code);
    const list = await search(code);
    const exact = list
      .flatMap((p) => p.variants.map((v) => ({ p, v })))
      .find((row) => (row.v.barcode || "").trim() === code.trim());
    if (exact) {
      addVariant(exact.p.name, exact.v);
      setMsg(`স্ক্যান: ${exact.p.name}`);
      setQ("");
    } else {
      setError(`বারকোড পাওয়া যায়নি: ${code}`);
    }
    setTimeout(() => {
      scanLock.current = false;
    }, 800);
  }

  async function openScanner() {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setError("ক্যামেরা পারমিশন লাগবে");
        return;
      }
    }
    setScannerOpen(true);
  }

  async function lookupPhone(value: string) {
    setPhone(value);
    if (value.trim().length < 8) {
      setMatched(null);
      return;
    }
    try {
      const c = await api.lookupCustomer(value.trim());
      setMatched(c);
      if (c) setCustomerName(c.name);
    } catch {
      setMatched(null);
    }
  }

  async function applyCoupon() {
    const code = couponCode.trim();
    if (!code) {
      setCouponOff(0);
      return;
    }
    try {
      const p = await api.previewCoupon(code, Math.max(0, subtotal - Number(billDiscount || 0)));
      setCouponOff(Number(p.discount));
      setMsg(`কুপন ${p.code}: −${money(p.discount)}`);
    } catch (e) {
      setCouponOff(0);
      setError(e instanceof ApiError ? e.message : "Coupon failed");
    }
  }

  async function checkout() {
    if (!cart.length) return;
    for (const l of cart) {
      if (sellUnit(l) <= 0) {
        setError(`${l.productName}: বিক্রির দাম দাও`);
        return;
      }
    }
    const payments = buildPayments();
    if (!payments.length) {
      setError("পেমেন্ট দিন");
      return;
    }
    const paid = payments.reduce((s, p) => s + Number(p.amount), 0);
    if (Math.abs(paid - total) > 0.02) {
      setError(`পেমেন্ট ${money(paid)} ≠ বিল ${money(total)}`);
      return;
    }
    let customerId = matched?.id || null;
    const wantsCredit = payments.some((p) => p.method === "credit");
    if (wantsCredit && !customerId && phone.trim()) {
      try {
        const created = await api.createCustomer({
          name: customerName.trim() || `Customer ${phone.trim()}`,
          phone: phone.trim(),
          email: `${phone.replace(/\D/g, "") || "customer"}@customer.local`,
        });
        customerId = created.id;
        setMatched(created);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "কাস্টমার তৈরি ব্যর্থ");
        return;
      }
    }
    if (wantsCredit && !customerId && !phone.trim()) {
      setError("বাকির জন্য মোবাইল দিন");
      return;
    }
    const payload = {
      items: cart.map((l) => ({
        variant_id: l.variant.id,
        qty: String(l.qty),
        unit_price: String(sellUnit(l).toFixed(2)),
        use_dealer_price: l.useDealer,
        discount: "0",
      })),
      discount: String(Number(billDiscount || 0)),
      customer_id: customerId,
      customer_name: customerName.trim() || null,
      invoice_phone: phone.trim() || null,
      invoice_email: invoiceEmail.trim() || null,
      points_to_redeem: redeemPoints || 0,
      coupon_code: couponCode.trim() || null,
      device_id: deviceId(),
      shift_id: openShift?.id || null,
      payments,
    };
    setBusy(true);
    setError("");
    setMsg("");
    const snapshot = [...cart];
    try {
      const sale = await api.createSale(payload);
      setLastLines(snapshot);
      setSuccess({ bill: sale.bill_no, total: money(sale.total) });
      setCart([]);
      setPayCash("");
      setPayBkash("");
      setPayNagad("");
      setPayCredit("");
      setTxnId("");
      setCouponCode("");
      setCouponOff(0);
      setPhone("");
      setCustomerName("");
      setMatched(null);
      setInvoiceEmail("");
      setBillDiscount("");
      setRedeemPoints(0);
      setSheetStep("items");
    } catch (e) {
      const network =
        e instanceof ApiError && (e.status === 0 || e.status >= 500);
      if (network) {
        await enqueueOfflineSale(payload);
        const qn = await getOfflineQueue();
        setQueued(qn.length);
        setLastLines(snapshot);
        setSuccess({
          bill: "অফলাইন",
          total: money(total),
          offline: true,
        });
        setCart([]);
        setSheetStep("items");
      } else {
        setError(e instanceof ApiError ? e.message : "Checkout failed");
      }
    } finally {
      setBusy(false);
    }
  }

  const catalog = items.flatMap((p) =>
    p.variants
      .filter((v) => v.is_active !== false)
      .map((v) => ({ product: p, variant: v })),
  );

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 8), paddingBottom: tabReserve - 8 }]}>
      <Atmosphere />
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={type.headline} numberOfLines={1}>
            {shopName || "Sell"}
          </Text>
          <Text style={type.caption}>{openShift ? "শিফট খোলা" : "শিফট নেই"}</Text>
        </View>
        <Pressable
          style={[styles.modePill, dealer ? styles.modePillOn : null]}
          onPress={() => setDealer((d) => !d)}
        >
          <Text style={[styles.modeText, dealer ? styles.modeTextOn : null]}>
            {dealer ? "Dealer" : "Retail"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="খুঁজুন / বারকোড"
          placeholderTextColor={colors.muted}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => void searchOrScan()}
          returnKeyType="search"
        />
        {Platform.OS !== "web" ? (
          <Pressable style={styles.scanBtn} onPress={() => void openScanner()}>
            <Text style={styles.goText}>Scan</Text>
          </Pressable>
        ) : null}
        <Pressable style={styles.goBtn} onPress={() => void searchOrScan()}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.goText}>Go</Text>
          )}
        </Pressable>
      </View>
      {queued > 0 ? (
        <Pressable
          onPress={() =>
            void flushOfflineQueue().then(async (r) => {
              setMsg(`সিঙ্ক ${r.synced}, বাকি ${r.failed}`);
              setQueued((await getOfflineQueue()).length);
            })
          }
        >
          <Text style={styles.queueHint}>Offline queue: {queued} · tap to sync</Text>
        </Pressable>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catScroll}
        contentContainerStyle={styles.catRow}
      >
        <Pressable
          onPress={() => pickCategory("")}
          style={[styles.catChip, !category ? styles.catChipOn : null]}
        >
          <Text style={[styles.catChipText, !category ? styles.catChipTextOn : null]}>All</Text>
        </Pressable>
        {categories.map((c) => (
          <Pressable
            key={c}
            onPress={() => pickCategory(c)}
            style={[styles.catChip, category === c ? styles.catChipOn : null]}
          >
            <Text style={[styles.catChipText, category === c ? styles.catChipTextOn : null]}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {held.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 36, marginBottom: 6 }}>
          {held.map((h) => (
            <Pressable key={h.id} style={styles.holdChip} onPress={() => void resumeHeld(h)}>
              <Text style={styles.holdChipText}>{h.name} · {h.cart.length}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <Msg text={error} />
      <Msg text={msg} tone="ok" />

      <View style={styles.gridWrap}>
      <FlatList
        style={{ flex: 1 }}
        data={catalog}
        keyExtractor={(row) => row.variant.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 8, marginBottom: 8 }}
        contentContainerStyle={{ paddingBottom: 8 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>কোনো পণ্য নেই</Text>
            <Text style={styles.emptySub}>ক্যাটাগরি বা সার্চ বদলে দেখো</Text>
          </View>
        }
        renderItem={({ item }) => {
          const price = dealer ? item.variant.dealer_price : item.variant.retail_price;
          const low =
            Number(item.variant.current_stock) <= Number(item.variant.low_stock_threshold);
          const inCart = cart.find((l) => l.variant.id === item.variant.id);
          return (
            <Pressable
              style={({ pressed }) => [
                styles.productCard,
                low ? { borderColor: colors.danger } : null,
                inCart ? styles.productCardInCart : null,
                pressed ? { opacity: 0.92 } : null,
              ]}
              onPress={() => addVariant(item.product.name, item.variant)}
            >
              <View style={styles.productTop}>
                <Text style={styles.productName} numberOfLines={2}>
                  {item.product.name}
                </Text>
                <View style={[styles.addBadge, inCart ? styles.addBadgeOn : null]}>
                  <Text style={styles.addBadgeText}>{inCart ? inCart.qty : "+"}</Text>
                </View>
              </View>
              <Text style={styles.productMeta} numberOfLines={1}>
                {item.product.category || "General"}
              </Text>
              <Text style={styles.priceTagText}>{money(price)}</Text>
            </Pressable>
          );
        }}
      />
      </View>

      <View style={[styles.cartDock, { paddingBottom: 10 }]}>
        {cart.length === 0 ? (
          <Text style={styles.cartEmpty}>পণ্য ট্যাপ করুন — কার্টে যোগ হবে</Text>
        ) : (
          <>
            <ScrollView style={styles.cartLines} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {cart.map((l) => {
                const sell = sellUnit(l);
                return (
                  <View key={l.variant.id} style={styles.compactLine}>
                    <Text style={styles.compactName} numberOfLines={1}>
                      {l.productName}
                    </Text>
                    <Pressable style={styles.qtyBtn} onPress={() => bumpQty(l.variant.id, -0.5)}>
                      <Text style={styles.qtyBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.qtyVal}>{l.qty}</Text>
                    <Pressable style={styles.qtyBtn} onPress={() => bumpQty(l.variant.id, 0.5)}>
                      <Text style={styles.qtyBtnText}>+</Text>
                    </Pressable>
                    <Text style={styles.lineSum}>{money(sell * l.qty)}</Text>
                    <Pressable onPress={() => removeLine(l.variant.id)}>
                      <Text style={styles.remove}>✕</Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.dockRow}>
              <Pressable onPress={() => void holdBill()}>
                <Text style={styles.holdLink}>Hold</Text>
              </Pressable>
              <Pressable style={styles.checkoutDock} onPress={() => setSheetStep("pay")}>
                <Text style={styles.checkoutText}>
                  পে · {cart.length} আইটেম · {money(subtotal)}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      <Modal
        visible={sheetStep === "pay" && cart.length > 0}
        animationType="slide"
        onRequestClose={() => setSheetStep("items")}
      >
        <View style={[styles.payModal, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.cartHead}>
            <Pressable onPress={() => setSheetStep("items")} hitSlop={8}>
              <Text style={styles.holdLink}>পণ্য</Text>
            </Pressable>
            <Text style={styles.cartTitle}>চেকআউট</Text>
            <Text style={styles.cartTotal}>{money(total)}</Text>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 28 }}
          >
            <Msg text={error} />
            <Msg text={msg} tone="ok" />

            <Text style={styles.sec}>বিল</Text>
            <View style={styles.group}>
              {cart.map((l, idx) => (
                <View key={l.variant.id}>
                  {idx ? <View style={styles.hair} /> : null}
                  <View style={styles.formRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.formTitle} numberOfLines={1}>
                        {l.productName}
                      </Text>
                      <Text style={styles.formHint}>
                        × {l.qty} · লিস্ট {money(listUnit(l.variant, l.useDealer))}
                      </Text>
                    </View>
                    <TextInput
                      style={styles.inlineAmt}
                      keyboardType="decimal-pad"
                      value={l.sellPriceText}
                      onChangeText={(v) => setSellPrice(l.variant.id, v)}
                      selectTextOnFocus
                    />
                  </View>
                </View>
              ))}
              <View style={styles.hair} />
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>সাবটোটাল</Text>
                <Text style={styles.formValue}>{money(subtotal)}</Text>
              </View>
            </View>

            <Text style={styles.sec}>কাস্টমার</Text>
            <View style={styles.group}>
              {matched ? (
                <>
                  <View style={styles.customerHero}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {(matched.name || "C").slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.formTitle}>{matched.name}</Text>
                      <Text style={styles.formHint}>
                        {matched.loyalty_points || 0} পয়েন্ট · বাকি {money(matched.current_due)}
                      </Text>
                    </View>
                    <Pressable
                      disabled={!canRedeem}
                      onPress={() => {
                        if (redeemPoints > 0) {
                          setRedeemPoints(0);
                          return;
                        }
                        const bal = matched.loyalty_points || 0;
                        setRedeemPoints(Math.min(bal, Math.floor(afterBillDiscount)));
                      }}
                      style={[styles.redeem, !canRedeem ? { opacity: 0.4 } : null]}
                    >
                      <Text style={styles.redeemText}>
                        {redeemPoints > 0 ? "রিডিম অফ" : "রিডিম"}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.hair} />
                </>
              ) : null}
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>মোবাইল</Text>
                <TextInput
                  style={styles.rowInput}
                  placeholder="01XXXXXXXXX"
                  placeholderTextColor={colors.muted}
                  value={phone}
                  onChangeText={(v) => void lookupPhone(v)}
                  keyboardType="phone-pad"
                />
              </View>
              <View style={styles.hair} />
              {matched ? null : (
                <>
                  <View style={styles.formRow}>
                    <Text style={styles.formLabel}>নাম</Text>
                    <TextInput
                      style={styles.rowInput}
                      placeholder="নতুন কাস্টমার"
                      placeholderTextColor={colors.muted}
                      value={customerName}
                      onChangeText={setCustomerName}
                    />
                  </View>
                  <View style={styles.hair} />
                </>
              )}
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>ইমেইল</Text>
                <TextInput
                  style={styles.rowInput}
                  placeholder="ঐচ্ছিক"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={invoiceEmail}
                  onChangeText={setInvoiceEmail}
                />
              </View>
            </View>

            <Text style={styles.sec}>অফার</Text>
            <View style={styles.group}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>ডিসকাউন্ট</Text>
                <TextInput
                  style={styles.inlineAmt}
                  placeholder="৳০"
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  value={billDiscount}
                  onChangeText={setBillDiscount}
                />
              </View>
              <View style={styles.hair} />
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>কুপন</Text>
                <TextInput
                  style={styles.rowInput}
                  placeholder="কোড"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  value={couponCode}
                  onChangeText={(v) => {
                    setCouponCode(v.toUpperCase());
                    setCouponOff(0);
                  }}
                />
                <Pressable onPress={() => void applyCoupon()} hitSlop={8}>
                  <Text style={styles.holdLink}>Apply</Text>
                </Pressable>
              </View>
              {couponOff > 0 || pointsDiscount > 0 ? (
                <>
                  <View style={styles.hair} />
                  <View style={styles.formRow}>
                    <Text style={styles.formHint}>
                      {couponOff > 0 ? `কুপন −${money(couponOff)}` : ""}
                      {couponOff > 0 && pointsDiscount > 0 ? " · " : ""}
                      {pointsDiscount > 0 ? `পয়েন্ট −${money(pointsDiscount)}` : ""}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>

            <Text style={styles.sec}>পেমেন্ট</Text>
            <View style={styles.paySeg}>
              {(["cash", "bkash", "nagad", "bank", "credit"] as const).map((m) => (
                <Pressable
                  key={m}
                  style={[styles.paySegItem, method === m && !splitPay ? styles.paySegOn : null]}
                  onPress={() => {
                    setSplitPay(false);
                    setMethod(m);
                  }}
                >
                  <Text
                    style={[styles.paySegText, method === m && !splitPay ? styles.paySegTextOn : null]}
                  >
                    {PAY_LABEL[m]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setSplitPay((s) => !s)} style={styles.splitLink}>
              <Text style={styles.holdLink}>{splitPay ? "এক পেমেন্টে ফিরুন" : "স্প্লিট পে"}</Text>
            </Pressable>
            {splitPay ? (
              <View style={styles.group}>
                <View style={styles.formRow}>
                  <Text style={styles.formHint}>বাকি {money(splitRemaining)}</Text>
                </View>
                {(
                  [
                    ["ক্যাশ", payCash, setPayCash],
                    ["বিকাশ", payBkash, setPayBkash],
                    ["নগদ", payNagad, setPayNagad],
                    ["ব্যাংক", payBank, setPayBank],
                    ["বাকি", payCredit, setPayCredit],
                  ] as const
                ).map(([key, val, setVal]) => (
                  <View key={key}>
                    <View style={styles.hair} />
                    <View style={styles.formRow}>
                      <Text style={styles.formLabel}>{key}</Text>
                      <TextInput
                        style={styles.inlineAmt}
                        keyboardType="decimal-pad"
                        value={val}
                        onChangeText={setVal}
                        placeholder="0"
                        placeholderTextColor={colors.muted}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {method === "bkash" ||
            method === "nagad" ||
            method === "bank" ||
            Number(payBkash || 0) > 0 ||
            Number(payNagad || 0) > 0 ||
            Number(payBank || 0) > 0 ? (
              <View style={[styles.group, { marginTop: 10 }]}>
                <View style={styles.formRow}>
                  <Text style={styles.formLabel}>Txn ID</Text>
                  <TextInput
                    style={styles.rowInput}
                    placeholder="ঐচ্ছিক"
                    placeholderTextColor={colors.muted}
                    value={txnId}
                    onChangeText={setTxnId}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>
          <Pressable
            style={[styles.checkoutPay, busy ? { opacity: 0.45 } : null]}
            disabled={busy}
            onPress={() => void checkout()}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.checkoutText}>
                {splitPay ? "Split" : PAY_LABEL[method]} · {money(total)}
              </Text>
            )}
          </Pressable>
        </View>
      </Modal>

      <Modal visible={scannerOpen} animationType="slide" onRequestClose={() => setScannerOpen(false)}>
        <View style={styles.scannerRoot}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "code128", "qr", "upc_a", "upc_e"] }}
            onBarcodeScanned={(res) => void onBarcode(res.data)}
          />
          <Pressable style={styles.scannerClose} onPress={() => setScannerOpen(false)}>
            <Text style={styles.checkoutText}>Close scanner</Text>
          </Pressable>
        </View>
      </Modal>

      <Modal visible={!!success} transparent animationType="fade" onRequestClose={() => setSuccess(null)}>
        <View style={styles.successScrim}>
          <View style={styles.successCard}>
            <Animated.View style={{ transform: [{ scale: successScale }] }}>
              <View style={styles.successMark}>
                <Text style={styles.successTick}>✓</Text>
              </View>
            </Animated.View>
            <Text style={styles.successTitle}>
              {success?.offline ? "অফলাইনে সেভ" : "পেমেন্ট হয়েছে"}
            </Text>
            <Text style={styles.successSub}>
              {success?.bill} · {success?.total}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: space.md },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
    zIndex: 1,
  },
  modePill: {
    backgroundColor: "rgba(255,255,255,0.55)",
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  modePillOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  modeText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  modeTextOn: { color: "#fff" },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  search: {
    flex: 1,
    ...glassStyle,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    color: colors.ink,
    fontSize: 16,
  },
  goBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    justifyContent: "center",
    minWidth: 52,
    alignItems: "center",
    ...shadow.btn,
  },
  scanBtn: {
    backgroundColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  goText: { color: "#fff", fontWeight: "800" },
  queueHint: { color: colors.accent, fontWeight: "700", fontSize: 12, marginBottom: 6 },
  scannerRoot: { flex: 1, backgroundColor: "#000" },
  scannerClose: {
    position: "absolute",
    bottom: 40,
    left: 24,
    right: 24,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  catScroll: { flexGrow: 0, maxHeight: 38, marginBottom: 8 },
  catRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 8 },
  catChip: {
    backgroundColor: "rgba(255,255,255,0.5)",
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  catChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  catChipText: { fontSize: 12, fontWeight: "700", color: colors.ink },
  catChipTextOn: { color: "#fff" },
  holdChip: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  holdChipText: { fontSize: 12, fontWeight: "700", color: colors.ink },
  gridWrap: { flex: 1, minHeight: 0, overflow: "hidden" },
  empty: { paddingVertical: 40, alignItems: "center" },
  emptyTitle: { fontWeight: "700", color: colors.ink },
  emptySub: { color: colors.muted, marginTop: 4 },
  productCard: {
    flex: 1,
    minHeight: 78,
    ...glassStyle,
    borderRadius: radius.md,
    padding: 10,
    ...shadow.soft,
  },
  productCardInCart: { borderColor: colors.accent, backgroundColor: "rgba(14,124,116,0.16)" },
  productTop: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  productName: { flex: 1, fontWeight: "700", color: colors.ink, fontSize: 13 },
  productMeta: { color: colors.muted, fontSize: 11, marginTop: 4, marginBottom: 6 },
  addBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  addBadgeOn: { backgroundColor: colors.ink },
  addBadgeText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  priceTagText: { color: colors.accent, fontWeight: "800", fontSize: 14 },
  cartDock: {
    ...glassStyle,
    borderRadius: radius.xl,
    paddingTop: 8,
    paddingHorizontal: space.md,
    ...shadow.float,
  },
  cartLines: { maxHeight: 84 },
  compactLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  compactName: { flex: 1, fontWeight: "700", color: colors.ink, fontSize: 13 },
  dockRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 4 },
  payModal: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingHorizontal: space.lg,
  },
  sec: {
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
    letterSpacing: 0.2,
  },
  group: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
  },
  hair: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 16 },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
  },
  formLabel: { width: 86, fontSize: 16, color: colors.ink, fontWeight: "500" },
  formTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  formHint: { fontSize: 13, color: colors.muted, marginTop: 2 },
  formValue: { marginLeft: "auto", fontSize: 16, fontWeight: "600", color: colors.ink },
  rowInput: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    textAlign: "right",
    paddingVertical: 4,
  },
  inlineAmt: {
    minWidth: 84,
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "right",
    paddingVertical: 4,
  },
  customerHero: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.accent, fontWeight: "700", fontSize: 16 },
  redeem: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  redeemText: { color: colors.accent, fontWeight: "700", fontSize: 12 },
  paySeg: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  paySegItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  paySegOn: { backgroundColor: colors.accent },
  paySegText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  paySegTextOn: { color: "#fff" },
  splitLink: { alignSelf: "flex-end", paddingVertical: 8, paddingHorizontal: 4 },
  cartHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  cartTitle: { fontWeight: "700", color: colors.ink, fontSize: 17, flex: 1, textAlign: "center" },
  holdLink: { color: colors.accent, fontWeight: "600", fontSize: 16 },
  cartTotal: { fontWeight: "700", color: colors.ink, fontSize: 17 },
  cartEmpty: { color: colors.muted, textAlign: "center", paddingVertical: 6, fontSize: 12 },
  cartName: { flex: 1, fontWeight: "700", color: colors.ink },
  remove: { color: colors.danger, fontWeight: "700", fontSize: 16 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { fontSize: 16, fontWeight: "800", color: colors.ink },
  qtyVal: { minWidth: 22, textAlign: "center", fontWeight: "800", color: colors.ink },
  lineSum: { fontWeight: "800", color: colors.ink, minWidth: 56, textAlign: "right", fontSize: 13 },
  editHint: { color: colors.muted, fontSize: 13 },
  checkout: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: "center",
    ...shadow.btn,
  },
  checkoutDock: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: "center",
    ...shadow.btn,
  },
  checkoutPay: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: "center",
    ...shadow.btn,
  },
  checkoutText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  successScrim: {
    flex: 1,
    backgroundColor: "rgba(28,28,30,0.32)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  successCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: "#fff",
    borderRadius: 28,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
    ...shadow.float,
  },
  successMark: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.ok,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTick: { color: "#fff", fontSize: 36, fontWeight: "700", marginTop: -2 },
  successTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.ink,
    textAlign: "center",
  },
  successSub: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: "500",
    color: colors.muted,
    textAlign: "center",
  },
});
