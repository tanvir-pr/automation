import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import type { BillingOverview, User } from "../types";
import { Btn, Card, Chip, Field, Msg, Screen } from "../ui";
import { colors } from "../theme";
import { API_BASE } from "../config";
import { BUSINESS_TYPE_LIST } from "../shopProfiles";

export function SettingsScreen() {
  const { user, logout, mobileAllowed, refresh } = useAuth();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [shopTitle, setShopTitle] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"staff" | "manager">("staff");
  const [inviteLink, setInviteLink] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState<User[]>([]);
  const [typeReason, setTypeReason] = useState("");

  const canInvite = user?.role === "admin" || user?.role === "manager";

  useFocusEffect(
    useCallback(() => {
      setShopTitle(user?.shop?.name || "");
      setShopPhone(user?.shop?.phone || "");
      setShopAddress(user?.shop?.address || "");
      void api
        .billingOverview()
        .then(setOverview)
        .catch((e) => setError(e instanceof ApiError ? e.message : "Failed"));
      void api.shopStaff().then(setStaff).catch(() => undefined);
    }, [user]),
  );

  async function saveShop() {
    setBusy(true);
    setError("");
    try {
      await api.updateShopProfile({
        name: shopTitle.trim() || undefined,
        phone: shopPhone.trim() || undefined,
        address: shopAddress.trim() || undefined,
      });
      setMsg("Shop profile saved");
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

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
        <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 8 }}>Shop profile</Text>
        <Field placeholder="Shop name" value={shopTitle} onChangeText={setShopTitle} />
        <Field placeholder="Phone" value={shopPhone} onChangeText={setShopPhone} keyboardType="phone-pad" />
        <Field placeholder="Address" value={shopAddress} onChangeText={setShopAddress} />
        <Btn label="Save shop" onPress={() => void saveShop()} busy={busy} />
      </Card>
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

      {staff.length ? (
        <Card>
          <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 6 }}>Staff</Text>
          {staff.map((s) => (
            <Text key={s.id} style={{ color: colors.muted, marginBottom: 4 }}>
              {s.name} · {s.email} · {s.role}
            </Text>
          ))}
        </Card>
      ) : null}

      <Card>
        <Text style={{ fontWeight: "700", color: colors.ink, marginBottom: 8 }}>Shop type</Text>
        <Field placeholder="Why change?" value={typeReason} onChangeText={setTypeReason} />
        {BUSINESS_TYPE_LIST.map((p) => (
          <Chip
            key={p.id}
            label={p.bn}
            active={user?.shop?.business_type === p.id}
            onPress={() => {
              if (!typeReason.trim()) {
                setError("Shop type বদলাতে কারণ লিখুন");
                return;
              }
              void api
                .applyBusinessTypeChange(p.id, typeReason.trim())
                .then(() => setMsg("Type change requested"))
                .catch((e) => setError(e instanceof ApiError ? e.message : "Request failed"));
            }}
          />
        ))}
      </Card>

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
