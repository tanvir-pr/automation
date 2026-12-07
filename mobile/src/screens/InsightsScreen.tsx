import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money, monthStartISO, todayISO } from "../api";
import type { Branch, ExpenseSummary, ExpiringItem, LowStockItem, SalesSummary } from "../types";
import { Btn, Card, Field, Msg, Screen, Stat, Row } from "../ui";
import { colors } from "../theme";

export function InsightsScreen() {
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [expenses, setExpenses] = useState<ExpenseSummary | null>(null);
  const [low, setLow] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringItem[]>([]);
  const [reorder, setReorder] = useState<Record<string, unknown>[]>([]);
  const [seasonal, setSeasonal] = useState<Record<string, unknown>[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchName, setBranchName] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const from = monthStartISO();
      const to = todayISO();
      const [s, e, l, x, r, se, b] = await Promise.all([
        api.salesSummary(from, to),
        api.expenseSummary(from, to),
        api.lowStock(),
        api.expiring(30),
        api.reorder(14),
        api.seasonal(),
        api.branches().catch(() => [] as Branch[]),
      ]);
      setSummary(s);
      setExpenses(e);
      setLow(l);
      setExpiring(x);
      setReorder(r.suggestions || []);
      setSeasonal(se.items || []);
      setBranches(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const profit = Number(summary?.estimated_profit || 0);
  const ops = Number(expenses?.operating_amount || 0);
  const loss = Number(expenses?.loss_amount || 0);

  return (
    <Screen title="Insights" subtitle="Reorder, seasonal, branches">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Btn label="Refresh" onPress={() => void load()} busy={busy} />
      <Row>
        <Stat label="Month sales" value={money(summary?.total_sales)} />
        <Stat label="Net" value={money(profit - ops - loss)} />
      </Row>
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Reorder</Text>
      {reorder.length === 0 ? (
        <Text style={{ color: colors.muted }}>No suggestions</Text>
      ) : (
        reorder.slice(0, 12).map((row, i) => (
          <Card key={i}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>
              {String(row.product_name || row.name || "Item")}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {row.suggested_qty != null ? `qty ${String(row.suggested_qty)}` : ""}
              {row.current_stock != null ? ` · stock ${String(row.current_stock)}` : ""}
            </Text>
          </Card>
        ))
      )}
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Seasonal</Text>
      {seasonal.slice(0, 12).map((row, i) => (
        <Card key={`s-${i}`}>
          <Text style={{ color: colors.ink }}>
            {String(row.product_name || row.name || JSON.stringify(row))}
          </Text>
        </Card>
      ))}
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Low / expiry</Text>
      {low.slice(0, 6).map((i, idx) => (
        <Card key={`l-${idx}`}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{i.product_name}</Text>
          <Text style={{ color: colors.danger, fontSize: 12 }}>stock {i.current_stock}</Text>
        </Card>
      ))}
      {expiring.slice(0, 6).map((i, idx) => (
        <Card key={`e-${idx}`}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{i.product_name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{i.expiry_date}</Text>
        </Card>
      ))}
      <Text style={{ fontWeight: "800", color: colors.ink, marginVertical: 8 }}>Branches</Text>
      <Field placeholder="Branch name" value={branchName} onChangeText={setBranchName} />
      <Btn
        label="Add branch"
        onPress={() => {
          if (!branchName.trim()) return;
          void api
            .createBranch({ name: branchName.trim() })
            .then(async () => {
              setBranchName("");
              setMsg("Branch added");
              setBranches(await api.branches());
            })
            .catch((e) => setError(e instanceof ApiError ? e.message : "Failed"));
        }}
      />
      {branches.map((b) => (
        <Card key={b.id}>
          <Text style={{ fontWeight: "700", color: colors.ink }}>{b.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{b.code || b.address || "—"}</Text>
        </Card>
      ))}
    </Screen>
  );
}
