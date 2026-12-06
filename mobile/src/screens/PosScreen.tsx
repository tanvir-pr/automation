import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError, deviceId, money } from "../api";
import { enqueueOfflineSale, flushOfflineQueue, getOfflineQueue } from "../offline";
import { storageGet, storageSet } from "../storage";
import type { Product, Sale, Shift, Variant } from "../types";
import { colors, radius, shadow, space } from "../theme";
import { useAuth } from "../auth";
import { Chip, Msg } from "../ui";

type CartLine = {
  variant: Variant;
  productName: string;
  qty: number;
  useDealer: boolean;
  sellPriceText: string;
  editingPrice: boolean;
};

type PayMethod = "cash" | "bkash" | "nagad" | "credit";

const PAY_LABEL: Record<PayMethod, string> = {
  cash: "Cash",
  bkash: "bKash",
  nagad: "Nagad",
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
  const [payCredit, setPayCredit] = useState("");
  const [txnId, setTxnId] = useState("");
  const [openShift, setOpenShift] = useState<Shift | null>(null);
  const [held, setHeld] = useState<HeldBill[]>([]);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastLines, setLastLines] = useState<CartLine[]>([]);
  const [queued, setQueued] = useState(0);

  const search = useCallback(async (term = q, cat = category) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.products(term.trim() || undefined, cat || undefined);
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
    void search("", "");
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
    void getOfflineQueue().then((q) => setQueued(q.length));
    void flushOfflineQueue()
      .then((r) => {
        if (r.synced) setMsg(`অফলাইন সিঙ্ক ${r.synced}`);
        return getOfflineQueue();
      })
      .then((q) => setQueued(q.length))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickCategory(cat: string) {
    setCategory(cat);
    void search(q, cat);
  }

  function addVariant(productName: string, variant: Variant) {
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
        .map((l) =>
          l.variant.id === variantId ? { ...l, qty: Math.max(0, l.qty + delta) } : l,
        )
        .filter((l) => l.qty > 0),
    );
  }

  function setSellPrice(variantId: string, text: string) {
    const cleaned = text.replace(/[^\d.]/g, "");
    setCart((prev) =>
      prev.map((l) => (l.variant.id === variantId ? { ...l, sellPriceText: cleaned } : l)),
    );
  }

  function resetSellPrice(line: CartLine) {
    setCart((prev) =>
      prev.map((l) =>
        l.variant.id === line.variant.id
          ? {
              ...l,
              sellPriceText: String(listUnit(l.variant, l.useDealer)),
              editingPrice: false,
            }
          : l,
      ),
    );
  }

  function removeLine(variantId: string) {
    setCart((prev) => prev.filter((l) => l.variant.id !== variantId));
  }

  const total = cart.reduce((sum, l) => sum + sellUnit(l) * l.qty, 0);
  const splitSum =
    Number(payCash || 0) + Number(payBkash || 0) + Number(payNagad || 0) + Number(payCredit || 0);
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
    const payload = {
      items: cart.map((l) => ({
        variant_id: l.variant.id,
        qty: String(l.qty),
        unit_price: String(sellUnit(l).toFixed(2)),
        use_dealer_price: l.useDealer,
        discount: "0",
      })),
      discount: "0",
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
      setLastSale(sale);
      setLastLines(snapshot);
      setMsg(`সেল OK · ${sale.bill_no} · ${money(sale.total)}`);
      setCart([]);
      setPayCash("");
      setPayBkash("");
      setPayNagad("");
      setPayCredit("");
      setTxnId("");
    } catch (e) {
      const network =
        e instanceof ApiError && (e.status === 0 || e.status >= 500);
      if (network) {
        await enqueueOfflineSale(payload);
        const qn = await getOfflineQueue();
        setQueued(qn.length);
        setLastLines(snapshot);
        setMsg(`অফলাইন কিউ · ${qn.length} pending`);
        setCart([]);
      } else {
        setError(e instanceof ApiError ? e.message : "Checkout failed");
      }
    } finally {
      setBusy(false);
    }
  }

  const catalog = items.flatMap((p) =>
    p.variants.filter((v) => v.is_active).map((v) => ({ product: p, variant: v })),
  );

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.top}>
        <View>
          <Text style={styles.kicker}>Quick sell</Text>
          <Text style={styles.title}>{shopName || "POS"}</Text>
          <Text style={styles.shiftHint}>
            {openShift ? "শিফট খোলা" : "শিফট নেই · Shifts থেকে খুলুন"}
          </Text>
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
          placeholder="পণ্য / বারকোড — Go এ স্ক্যান"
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
        contentContainerStyle={styles.chips}
        style={styles.chipsScroll}
      >
        <Chip label="All" active={!category} onPress={() => pickCategory("")} />
        {categories.map((c) => (
          <Chip key={c} label={c} active={category === c} onPress={() => pickCategory(c)} />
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
          return (
            <Pressable
              style={({ pressed }) => [
                styles.productCard,
                low ? { borderColor: colors.danger } : null,
                pressed ? { opacity: 0.92 } : null,
              ]}
              onPress={() => addVariant(item.product.name, item.variant)}
            >
              <Text style={styles.productName} numberOfLines={2}>
                {item.product.name}
              </Text>
              <Text style={styles.productMeta} numberOfLines={1}>
                {item.product.category || "General"} · {item.variant.current_stock}
              </Text>
              <View style={[styles.priceTag, { marginTop: "auto" }]}>
                <Text style={styles.priceTagText}>{money(price)}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      <View style={[styles.cartSheet, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <View style={styles.cartHead}>
          <Text style={styles.cartTitle}>Cart · {cart.length}</Text>
          <Pressable onPress={() => void holdBill()} disabled={!cart.length}>
            <Text style={[styles.holdLink, !cart.length ? { opacity: 0.4 } : null]}>Hold</Text>
          </Pressable>
          <Text style={styles.cartTotal}>{money(total)}</Text>
        </View>

        <ScrollView style={{ maxHeight: 180 }} keyboardShouldPersistTaps="handled">
          {cart.length === 0 ? (
            <Text style={styles.cartEmpty}>পণ্য ট্যাপ করে কার্টে যোগ করো</Text>
          ) : (
            cart.map((l) => {
              const list = listUnit(l.variant, l.useDealer);
              const sell = sellUnit(l);
              const edited = Math.abs(sell - list) > 0.001;
              const showEditor = l.editingPrice || edited;
              return (
                <View key={l.variant.id} style={styles.cartRow}>
                  <View style={styles.cartRowTop}>
                    <Text style={styles.cartName} numberOfLines={1}>
                      {l.productName}
                    </Text>
                    <Pressable onPress={() => removeLine(l.variant.id)}>
                      <Text style={styles.remove}>✕</Text>
                    </Pressable>
                  </View>
                  <View style={styles.qtyRow}>
                    <Pressable style={styles.qtyBtn} onPress={() => bumpQty(l.variant.id, -1)}>
                      <Text style={styles.qtyBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.qtyVal}>{l.qty}</Text>
                    <Pressable style={styles.qtyBtn} onPress={() => bumpQty(l.variant.id, 1)}>
                      <Text style={styles.qtyBtnText}>+</Text>
                    </Pressable>
                    <Text style={styles.linePrice}>
                      {money(sell)}
                      {edited ? " *" : ""}
                    </Text>
                    <Text style={styles.lineSum}>{money(sell * l.qty)}</Text>
                  </View>
                  {!showEditor ? (
                    <Pressable
                      onPress={() =>
                        setCart((prev) =>
                          prev.map((x) =>
                            x.variant.id === l.variant.id ? { ...x, editingPrice: true } : x,
                          ),
                        )
                      }
                    >
                      <Text style={styles.editLink}>দাম এডিট</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.editBox}>
                      <Text style={styles.editHint}>সাধারণ: {money(list)}</Text>
                      <View style={styles.editRow}>
                        <Text style={styles.editLabel}>বিক্রি ৳</Text>
                        <TextInput
                          style={styles.priceInput}
                          keyboardType="decimal-pad"
                          value={l.sellPriceText}
                          onChangeText={(v) => setSellPrice(l.variant.id, v)}
                          selectTextOnFocus
                        />
                        <Pressable onPress={() => resetSellPrice(l)}>
                          <Text style={styles.reset}>রিসেট</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}

          <View style={styles.payBlock}>
            <Pressable onPress={() => setSplitPay((s) => !s)}>
              <Text style={styles.editLink}>{splitPay ? "✓ স্প্লিট পে" : "স্প্লিট পে (ক্যাশ+বিকাশ+বাকি)"}</Text>
            </Pressable>
            {!splitPay ? (
              <View style={styles.payRow}>
                {(["cash", "bkash", "nagad", "credit"] as const).map((m) => (
                  <Pressable
                    key={m}
                    style={[styles.payChip, method === m ? styles.payChipOn : null]}
                    onPress={() => setMethod(m)}
                  >
                    <Text style={[styles.payChipText, method === m ? styles.payChipTextOn : null]}>
                      {PAY_LABEL[m]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={{ gap: 6 }}>
                <Text style={styles.editHint}>বাকি: {money(splitRemaining)}</Text>
                {(
                  [
                    ["cash", payCash, setPayCash],
                    ["bkash", payBkash, setPayBkash],
                    ["nagad", payNagad, setPayNagad],
                    ["credit", payCredit, setPayCredit],
                  ] as const
                ).map(([key, val, setVal]) => (
                  <View key={key} style={styles.editRow}>
                    <Text style={styles.editLabel}>{key}</Text>
                    <TextInput
                      style={styles.priceInput}
                      keyboardType="decimal-pad"
                      value={val}
                      onChangeText={setVal}
                      placeholder="0"
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                ))}
              </View>
            )}
            {(method === "bkash" || method === "nagad" || Number(payBkash || 0) > 0 || Number(payNagad || 0) > 0) ? (
              <TextInput
                style={[styles.priceInput, { marginTop: 6 }]}
                placeholder="Txn ID"
                placeholderTextColor={colors.muted}
                value={txnId}
                onChangeText={setTxnId}
              />
            ) : null}
          </View>

          {lastSale ? (
            <View style={styles.receiptBox}>
              <Text style={styles.receiptTitle}>রসিদ · {lastSale.bill_no}</Text>
              {lastLines.map((l) => (
                <Text key={l.variant.id} style={styles.receiptLine}>
                  {l.productName} × {l.qty} = {money(sellUnit(l) * l.qty)}
                </Text>
              ))}
              <Text style={styles.receiptTotal}>মোট {money(lastSale.total)}</Text>
              {(lastSale.payments || []).map((p) => (
                <Text key={p.id} style={styles.receiptLine}>
                  {p.method}: {money(p.amount)}
                </Text>
              ))}
            </View>
          ) : null}
        </ScrollView>

        <Pressable
          style={[styles.checkout, !cart.length || busy ? { opacity: 0.45 } : null]}
          disabled={!cart.length || busy}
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: space.lg },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: space.md,
  },
  kicker: {
    color: colors.accent,
    fontWeight: "700",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  title: { fontSize: 24, fontWeight: "800", color: colors.ink, letterSpacing: -0.4 },
  shiftHint: { color: colors.muted, fontSize: 11, marginTop: 2 },
  modePill: {
    backgroundColor: colors.panel,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modePillOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  modeText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  modeTextOn: { color: "#fff" },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: space.sm },
  search: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.ink,
    fontSize: 15,
    ...shadow.soft,
  },
  goBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    justifyContent: "center",
    minWidth: 56,
    alignItems: "center",
  },
  scanBtn: {
    backgroundColor: colors.ink,
    borderRadius: radius.md,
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
  chipsScroll: { maxHeight: 44, marginBottom: space.sm },
  chips: { alignItems: "center", paddingRight: 8 },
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
  empty: { paddingVertical: 40, alignItems: "center" },
  emptyTitle: { fontWeight: "700", color: colors.ink },
  emptySub: { color: colors.muted, marginTop: 4 },
  productCard: {
    flex: 1,
    minHeight: 112,
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  productName: { fontWeight: "700", color: colors.ink, fontSize: 14 },
  productMeta: { color: colors.muted, fontSize: 11, marginTop: 4, marginBottom: 8 },
  priceTag: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  priceTagText: { color: colors.accent, fontWeight: "800", fontSize: 13 },
  cartSheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    marginHorizontal: -space.lg,
    paddingHorizontal: space.lg,
    ...shadow.card,
  },
  cartHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  cartTitle: { fontWeight: "800", color: colors.ink, fontSize: 16, flex: 1 },
  holdLink: { color: colors.accent, fontWeight: "700", fontSize: 13 },
  cartTotal: { fontWeight: "800", color: colors.accent, fontSize: 18 },
  cartEmpty: { color: colors.muted, textAlign: "center", paddingVertical: 12 },
  cartRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 8,
    backgroundColor: colors.canvas,
  },
  cartRowTop: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  cartName: { flex: 1, fontWeight: "700", color: colors.ink },
  remove: { color: colors.danger, fontWeight: "700", fontSize: 16 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { fontSize: 16, fontWeight: "800", color: colors.ink },
  qtyVal: { minWidth: 22, textAlign: "center", fontWeight: "800", color: colors.ink },
  linePrice: { marginLeft: "auto", color: colors.muted, fontWeight: "600" },
  lineSum: { fontWeight: "800", color: colors.ink, minWidth: 64, textAlign: "right" },
  editLink: { marginTop: 8, color: colors.accent, fontWeight: "700", fontSize: 12 },
  editBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editHint: { color: colors.muted, fontSize: 11 },
  editRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  editLabel: { fontWeight: "700", color: colors.ink, fontSize: 12, width: 48 },
  priceInput: {
    flex: 1,
    height: 36,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontWeight: "800",
    color: colors.ink,
    backgroundColor: "#fff",
  },
  reset: { color: colors.muted, fontWeight: "700", fontSize: 12 },
  payBlock: { marginTop: 4, marginBottom: 8 },
  payRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  payChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.canvas,
  },
  payChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  payChipText: { fontSize: 12, fontWeight: "700", color: colors.ink },
  payChipTextOn: { color: "#fff" },
  receiptBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  receiptTitle: { fontWeight: "800", color: colors.ink, marginBottom: 4 },
  receiptLine: { fontSize: 11, color: colors.muted },
  receiptTotal: { fontWeight: "800", color: colors.accent, marginTop: 4 },
  checkout: {
    marginTop: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 15,
    alignItems: "center",
  },
  checkoutText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
