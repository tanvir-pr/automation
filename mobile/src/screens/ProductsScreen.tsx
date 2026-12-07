import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Product } from "../types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, shadow, space, tabReserve, type } from "../theme";
import { Atmosphere, Chip } from "../ui";

export function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [onlyLow, setOnlyLow] = useState(false);
  const [manual, setManual] = useState(false);
  const [mName, setMName] = useState("");
  const [mRetail, setMRetail] = useState("");
  const [mQty, setMQty] = useState("0");
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRetail, setEditRetail] = useState("");
  const [draft, setDraft] = useState<{
    name: string;
    category: string;
    retail: string;
    dealer: string;
    cost: string;
    qty: string;
    image: string;
    matched?: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.products(
        q.trim() || undefined,
        onlyLow || undefined,
        category || undefined,
      );
      setItems(data.items);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }, [q, onlyLow, category]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void api.productCategories().then((r) => setCategories(r.categories || [])).catch(() => undefined);
    }, []),
  );

  async function saveManual() {
    if (!mName.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api.createProduct({
        name: mName.trim(),
        category: category || "General",
        opening_qty: mQty || "0",
        variants: [
          {
            name: "Default",
            retail_price: mRetail || "0",
            dealer_price: mRetail || "0",
          },
        ],
      });
      setMName("");
      setMRetail("");
      setMQty("0");
      setManual(false);
      setMsg("Product saved");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function scanPhoto() {
    setError("");
    setMsg("");
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission needed");
      return;
    }
    const shot = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      base64: true,
    });
    if (shot.canceled || !shot.assets?.[0]?.base64) return;
    const asset = shot.assets[0];
    const dataUrl = `data:image/jpeg;base64,${asset.base64}`;
    setBusy(true);
    try {
      const scan = await api.scanProduct(dataUrl);
      setDraft({
        name: scan.name,
        category: scan.category_guess || "General",
        retail: String(scan.retail_price || "0"),
        dealer: String(scan.dealer_price || "0"),
        cost: "0",
        qty: "0",
        image: dataUrl,
        matched: scan.matched_product?.name,
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      await api.createProduct({
        name: draft.name.trim(),
        category: draft.category.trim() || "General",
        opening_cost_price: draft.cost || "0",
        opening_qty: draft.qty || "0",
        image_base64: draft.image,
        variants: [
          {
            name: "Default",
            retail_price: draft.retail || "0",
            dealer_price: draft.dealer || "0",
          },
        ],
      });
      setMsg("Product saved");
      setDraft(null);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 12), paddingBottom: tabReserve }]}>
      <Atmosphere />
      <Text style={type.kicker}>ইনভেন্টরি</Text>
      <Text style={[type.largeTitle, { marginBottom: 12 }]}>পণ্য</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          value={q}
          onChangeText={setQ}
          placeholder="Search"
          placeholderTextColor={colors.muted}
          onSubmitEditing={() => void load()}
        />
        <Pressable style={styles.btnSm} onPress={() => void load()}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnSmText}>Go</Text>}
        </Pressable>
      </View>

      <View style={styles.chipWrap}>
        <Chip label="All" active={!category} onPress={() => setCategory("")} />
        {categories.map((c) => (
          <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <View style={styles.row}>
        <Chip label="Low stock" active={onlyLow} onPress={() => setOnlyLow((v) => !v)} />
        <Chip label="Manual add" active={manual} onPress={() => setManual((v) => !v)} />
      </View>
      {manual ? (
        <View style={styles.draft}>
          <TextInput style={styles.input} placeholder="Name" placeholderTextColor={colors.muted} value={mName} onChangeText={setMName} />
          <View style={styles.row}>
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Retail" keyboardType="decimal-pad" placeholderTextColor={colors.muted} value={mRetail} onChangeText={setMRetail} />
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Open qty" keyboardType="decimal-pad" placeholderTextColor={colors.muted} value={mQty} onChangeText={setMQty} />
          </View>
          <Pressable style={styles.btn} onPress={() => void saveManual()} disabled={busy}>
            <Text style={styles.btnText}>Save product</Text>
          </Pressable>
        </View>
      ) : null}
      <Pressable style={styles.btn} onPress={() => void scanPhoto()} disabled={busy}>
        <Text style={styles.btnText}>{busy ? "Working…" : "Scan packaging photo"}</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {msg ? <Text style={styles.ok}>{msg}</Text> : null}

      {draft ? (
        <View style={styles.draft}>
          {draft.matched ? (
            <Text style={styles.ok}>Match hint: {draft.matched}</Text>
          ) : null}
          <Image source={{ uri: draft.image }} style={styles.preview} />
          <TextInput
            style={styles.input}
            value={draft.name}
            onChangeText={(v) => setDraft({ ...draft, name: v })}
          />
          <TextInput
            style={styles.input}
            value={draft.category}
            onChangeText={(v) => setDraft({ ...draft, category: v })}
            placeholder="Category"
            placeholderTextColor={colors.muted}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={draft.retail}
              onChangeText={(v) => setDraft({ ...draft, retail: v })}
              placeholder="Retail"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.muted}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={draft.cost}
              onChangeText={(v) => setDraft({ ...draft, cost: v })}
              placeholder="Cost"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.muted}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={draft.qty}
              onChangeText={(v) => setDraft({ ...draft, qty: v })}
              placeholder="Open qty"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.muted}
            />
          </View>
          <Pressable style={styles.btn} onPress={() => void saveDraft()} disabled={busy}>
            <Text style={styles.btnText}>Save product</Text>
          </Pressable>
          <Pressable onPress={() => setDraft(null)}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        ListEmptyComponent={
          !loading ? (
            <View style={{ paddingVertical: 36, alignItems: "center" }}>
              <Text style={{ fontWeight: "700", color: colors.ink }}>কোনো পণ্য নেই</Text>
              <Text style={{ color: colors.muted, marginTop: 4 }}>সার্চ বদলান, বা ছবি দিয়ে অ্যাড করুন</Text>
            </View>
          ) : (
            <View />
          )
        }
        renderItem={({ item }) => {
          const v = item.variants[0];
          const low = v
            ? Number(v.current_stock) <= Number(v.low_stock_threshold)
            : false;
          const editing = editId === item.id;
          return (
            <Pressable
              style={styles.card}
              onPress={() => {
                setEditId(item.id);
                setEditName(item.name);
                setEditRetail(v ? String(v.retail_price) : "");
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={{ fontWeight: "800", color: colors.ink }}>
                  {v ? money(v.retail_price) : "—"}
                </Text>
              </View>
              <Text style={[styles.cardMeta, low ? { color: colors.danger, fontWeight: "700" } : null]}>
                {item.category || "—"}
                {v ? ` · stock ${v.current_stock}` : ""}
              </Text>
              {editing ? (
                <View style={{ marginTop: 10 }}>
                  <TextInput
                    style={styles.input}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Name"
                    placeholderTextColor={colors.muted}
                  />
                  <TextInput
                    style={styles.input}
                    value={editRetail}
                    onChangeText={setEditRetail}
                    keyboardType="decimal-pad"
                    placeholder="Retail"
                    placeholderTextColor={colors.muted}
                  />
                  <Pressable
                    style={styles.btn}
                    disabled={busy}
                    onPress={() =>
                      void (async () => {
                        setBusy(true);
                        try {
                          await api.updateProduct(item.id, { name: editName.trim() });
                          if (v) await api.updateVariant(v.id, { retail_price: editRetail });
                          setEditId(null);
                          setMsg("Updated");
                          await load();
                        } catch (e) {
                          setError(e instanceof ApiError ? e.message : "Update failed");
                        } finally {
                          setBusy(false);
                        }
                      })()
                    }
                  >
                    <Text style={styles.btnText}>Save changes</Text>
                  </Pressable>
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas, padding: space.lg },
  row: { flexDirection: "row", gap: 8, marginBottom: 10 },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 8,
  },
  input: {
    borderWidth: 0,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    color: colors.ink,
    marginBottom: 8,
    fontSize: 16,
  },
  btnSm: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    justifyContent: "center",
    marginBottom: 8,
  },
  btnSmText: { color: "#fff", fontWeight: "700" },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  btnText: { color: "#fff", fontWeight: "800" },
  draft: {
    backgroundColor: "rgba(255,255,255,0.62)",
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    ...shadow.soft,
  },
  preview: { width: "100%", height: 140, borderRadius: 8, marginBottom: 8 },
  card: {
    backgroundColor: "rgba(255,255,255,0.62)",
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    ...shadow.soft,
  },
  cardTitle: { fontWeight: "700", color: colors.ink },
  cardMeta: { marginTop: 4, color: colors.muted, fontSize: 12 },
  error: { color: colors.danger, marginBottom: 6, fontWeight: "600" },
  ok: { color: colors.ok, marginBottom: 6, fontWeight: "600" },
  cancel: { textAlign: "center", color: colors.muted, marginTop: 6 },
});
