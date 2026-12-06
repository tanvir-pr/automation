import { useState } from "react";
import { api, ApiError } from "../api";
import { Btn, Field, Msg, Screen } from "../ui";

export function OpsScreen() {
  const [phone, setPhone] = useState("");
  const [offerMsg, setOfferMsg] = useState("Special offer from Dokan");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function daily() {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.dailySms(phone.trim() || undefined);
      setMsg("Daily SMS queued");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function offers() {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api.sendOffers({ message: offerMsg, channel: "sms" });
      setMsg("Offers queued");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="SMS / Ops" subtitle="Daily summary & offers">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Field
        placeholder="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Btn label="Send daily summary SMS" onPress={() => void daily()} busy={busy} />
      <Field
        placeholder="Offer message"
        value={offerMsg}
        onChangeText={setOfferMsg}
        multiline
      />
      <Btn label="Send offers" tone="ghost" onPress={() => void offers()} busy={busy} />
    </Screen>
  );
}
