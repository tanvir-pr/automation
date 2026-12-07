import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money, monthStartISO, todayISO } from "../api";
import type { ExpenseCategoryItem, ExpenseSummary, Product, ShopExpense } from "../types";
import { Btn, Card, Chip, Field, Msg, Row, Screen, Stat } from "../ui";
import { colors } from "../theme";

export function CostsScreen() {
  const [cats, setCats] = useState<ExpenseCategoryItem[]>([]);
  const [rows, setRows] = useState<ShopExpense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("rent");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [lossSearch, setLossSearch] = useState("");
  const [lossVariant, setLossVariant] = useState("");
  const [lossQty, setLossQty] = useState("1");
  const [lossReason, setLossReason] = useState("expired");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const from = monthStartISO();
      const to = todayISO();
      const [c, list, sum, prod] = await Promise.all([
        api.expenseCategories(),
        api.expenses(from, to),
        api.expenseSummary(from, to),
        api.products(),
      ]);
      setCats(c.items);
      setRows(list);
      setSummary(sum);
      setProducts(prod.items);
      if (c.items[0]) {
        setCategory((prev) => (c.items.some((x) => x.code === prev) ? prev : c.items[0].code));
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function saveExpense() {
    if (!amount || Number(amount) <= 0) {
      setError("টাকার পরিমাণ ০ এর বেশি হতে হবে");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const cat = cats.find((c) => c.code === category);
      await api.createExpense({
        category,
        title: title.trim() || cat?.label_bn || cat?.label_en || category,
        amount,
        expense_date: todayISO(),
        payment_method: "cash",
        note: note.trim() || undefined,
      });
      setTitle("");
      setAmount("");
      setNote("");
      setMsg("খরচ সেভ হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveLoss() {
    if (!lossVariant) {
      setError("পণ্য বেছে নিন");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.createInventoryLoss({
        variant_id: lossVariant,
        qty: lossQty,
        reason: lossReason,
        expense_date: todayISO(),
      });
      setLossQty("1");
      setMsg("ক্ষতি রেকর্ড হয়েছে");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Loss failed");
    } finally {
      setBusy(false);
    }
  }

  const variants = products
    .flatMap((p) =>
      p.variants.map((v) => ({
        id: v.id,
        label: `${p.name} · ${v.name}`,
        search: `${p.name} ${v.name}`.toLowerCase(),
      })),
    )
    .filter((v) => !lossSearch.trim() || v.search.includes(lossSearch.trim().toLowerCase()))
    .slice(0, 8);

  return (
    <Screen title="Costs / loss" subtitle="ভাড়া, বিল, নষ্ট/মেয়াদোত্তীর্ণ">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Row>
        <Stat label="This month" value={money(summary?.total_amount)} />
        <Stat label="Loss" value={money(summary?.loss_amount)} />
      </Row>

      <Text style={{ fontWeight: "800", color: colors.ink, marginBottom: 8 }}>Add expense</Text>
      <Row>
        {cats.slice(0, 8).map((c) => (
          <Chip key={c.code} label={c.label_bn || c.label_en} active={category === c.code} onPress={() => setCategory(c.code)} />
        ))}
      </Row>
      <Field placeholder="Title" value={title} onChangeText={setTitle} />
      <Field placeholder="Amount ৳" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Field placeholder="Note" value={note} onChangeText={setNote} />
      <Btn label="Save expense" onPress={() => void saveExpense()} busy={busy} />

      <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 16, marginBottom: 8 }}>
        Product loss
      </Text>
      <Field placeholder="Search product" value={lossSearch} onChangeText={setLossSearch} />
      <Row>
        {(["expired", "damaged", "theft", "other"] as const).map((r) => (
          <Chip key={r} label={r} active={lossReason === r} onPress={() => setLossReason(r)} />
        ))}
      </Row>
      {variants.map((v) => (
        <Chip key={v.id} label={v.label} active={lossVariant === v.id} onPress={() => setLossVariant(v.id)} />
      ))}
      <Field placeholder="Qty" value={lossQty} onChangeText={setLossQty} keyboardType="decimal-pad" />
      <Btn label="Record loss" tone="danger" onPress={() => void saveLoss()} busy={busy} />

      <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 16, marginBottom: 8 }}>This month</Text>
      {rows.map((r) => (
        <Card key={r.id}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{r.title}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {r.expense_date} · {r.category} {r.reason ? `· ${r.reason}` : ""}
          </Text>
          <Text style={{ fontWeight: "800", color: colors.ink, marginTop: 4 }}>{money(r.amount)}</Text>
          <Btn
            label="Delete"
            tone="danger"
            compact
            onPress={() =>
              void api
                .deleteExpense(r.id)
                .then(() => load())
                .catch((e) => setError(e instanceof ApiError ? e.message : "Delete failed"))
            }
          />
        </Card>
      ))}
    </Screen>
  );
}
