import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError, money } from "../api";
import type { Shift, ShiftSummary } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";

type TodayRow = {
  id: string;
  user_name: string;
  is_open: boolean;
  opening_cash: string;
  current_cash: string;
  counted_cash: string | null;
  difference: string | null;
  bill_count: number;
  opened_at: string;
  closed_at: string | null;
};

export function ShiftsScreen() {
  const [shift, setShift] = useState<Shift | null>(null);
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [today, setToday] = useState<TodayRow[]>([]);
  const [opening, setOpening] = useState("");
  const [counted, setCounted] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [open, roster] = await Promise.all([api.myOpenShift(), api.shiftsToday()]);
      setShift(open);
      setToday(roster.shifts || []);
      if (open?.id) setSummary(await api.shiftSummary(open.id));
      else {
        setSummary(null);
        setCounted("");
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

  async function openShift() {
    if (opening.trim() === "" || Number.isNaN(Number(opening))) {
      setError("শুরুর ক্যাশ লিখুন");
      return;
    }
    setBusy(true);
    setMsg("");
    setError("");
    try {
      setShift(await api.openShift(opening));
      setMsg("Shift opened");
      setOpening("");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Open failed");
    } finally {
      setBusy(false);
    }
  }

  async function closeShift() {
    if (!shift?.id) return;
    if (counted.trim() === "" || Number.isNaN(Number(counted))) {
      setError("গণনা করা ক্যাশ লিখুন");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.closeShift(shift.id, counted);
      setMsg("Shift closed");
      setCounted("");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Close failed");
    } finally {
      setBusy(false);
    }
  }

  const current = summary?.current_cash ?? summary?.expected_cash;

  return (
    <Screen title="Shifts" subtitle="Opening cash → live drawer → counted close">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      {shift ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink }}>শিফট চলছে</Text>
          <Text style={{ color: colors.muted }}>
            Since {shift.opened_at?.slice(0, 16)}
            {shift.user_name ? ` · ${shift.user_name}` : ""}
          </Text>
          <Text style={{ color: colors.ink, marginTop: 8 }}>
            Opening {money(summary?.opening_cash)} · Cash sales {money(summary?.cash_sales)}
          </Text>
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 18, marginTop: 6 }}>
            Current cash {money(current)}
          </Text>
          <Text style={{ color: colors.muted, marginBottom: 8 }}>
            Bills {summary?.bill_count ?? "—"}
          </Text>
          <Field
            value={counted}
            onChangeText={setCounted}
            keyboardType="decimal-pad"
            placeholder="Counted cash (৳) *"
          />
          <Btn label="Close with counted cash" tone="danger" onPress={() => void closeShift()} busy={busy} />
        </Card>
      ) : (
        <Card>
          <Text style={{ fontWeight: "600", color: colors.ink, marginBottom: 8 }}>
            শিফট খুলুন — শুরুর ক্যাশ দিন
          </Text>
          <Field
            value={opening}
            onChangeText={setOpening}
            keyboardType="decimal-pad"
            placeholder="Opening cash (৳) *"
          />
          <Btn label="Start shift" onPress={() => void openShift()} busy={busy} />
        </Card>
      )}

      <Card>
        <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 8 }}>
          আজ কে কে শিফটে
        </Text>
        {today.length === 0 ? (
          <Text style={{ color: colors.muted }}>আজ এখনো কেউ খোলেনি</Text>
        ) : (
          today.map((row) => (
            <View
              key={row.id}
              style={{
                borderTopWidth: 1,
                borderTopColor: colors.border,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontWeight: "600", color: colors.ink }}>
                {row.user_name} · {row.is_open ? "Open" : "Closed"}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Open {row.opening_cash} → current {row.current_cash}
                {row.counted_cash != null ? ` · counted ${row.counted_cash}` : ""}
                {` · bills ${row.bill_count}`}
              </Text>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
