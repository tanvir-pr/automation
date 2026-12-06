import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import type { BillingOverview } from "../types";
import { Btn, Card, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";
import { API_BASE } from "../config";

export function SettingsScreen() {
  const { user, logout, mobileAllowed } = useAuth();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"staff" | "manager">("staff");
  const [inviteLink, setInviteLink] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const canInvite = user?.role === "admin" || user?.role === "manager";

  useFocusEffect(
    useCallback(() => {
      void api
        .billingOverview()
        .then(setOverview)
        .catch((e) => setError(e instanceof ApiError ? e.message : "Failed"));
    }, []),
  );

  async function invite() {
    if (!canInvite) return;
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const res = await api.inviteStaff({
        name: name.trim() || undefined,
        email: email.trim(),
        role,
      });
      const hint = res.invite_url_hint.startsWith("http")
        ? res.invite_url_hint
        : `https://dokan-auto.vercel.app${res.invite_url_hint.startsWith("/") ? "" : "/"}${res.invite_url_hint}`;
      setInviteLink(hint);
      setMsg(`Invited ${res.email} as ${res.role}`);
      setEmail("");
      setName("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Invite failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Settings" subtitle="Account, invite, features">
      <Msg text={error} />
      <Msg text={msg} tone="ok" />
      <Card>
        <Text style={{ color: colors.muted, fontSize: 12 }}>User</Text>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>
          {user?.name} · {user?.email}
        </Text>
        <Text style={{ color: colors.muted }}>Role: {user?.role}</Text>
        <Text style={{ color: colors.muted }}>Shop: {user?.shop?.name || overview?.shop_name}</Text>
        <Text style={{ color: colors.muted }}>
          Mobile feature: {mobileAllowed === false ? "Off" : "On"}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>API: {API_BASE}</Text>
      </Card>

      {overview?.features_effective ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 6 }}>Features</Text>
          {Object.entries(overview.features_effective).map(([k, v]) => (
            <Text key={k} style={{ color: colors.muted }}>
              {k}: {v ? "on" : "off"}
            </Text>
          ))}
        </Card>
      ) : null}

      {canInvite ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 8 }}>
            Invite staff
          </Text>
          <Field placeholder="Name" value={name} onChangeText={setName} />
          <Field
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Btn
            label={`Role: ${role}`}
            tone="ghost"
            onPress={() => setRole((r) => (r === "staff" ? "manager" : "staff"))}
          />
          <Btn label="Send invite" onPress={() => void invite()} busy={busy} />
          {inviteLink ? (
            <Text selectable style={{ marginTop: 8, color: colors.accent, fontSize: 12 }}>
              {inviteLink}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Btn label="Log out" tone="danger" onPress={() => void logout()} />
    </Screen>
  );
}
