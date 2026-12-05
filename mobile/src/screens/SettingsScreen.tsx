import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import type { BillingOverview, User } from "../types";
import { BdAddressFields } from "../BdAddressFields";
import { formatBdAddress } from "../bdLocations";
import { Btn, Card, Chip, Field, Msg, Screen } from "../ui";
import { THEME_LIST, useTheme } from "../theme";
import { API_BASE } from "../config";
import { BUSINESS_TYPE_LIST } from "../shopProfiles";

function SectionTitle({ label }: { label: string }) {
  const { colors: c } = useTheme();
  return (
    <Text
      style={{
        marginTop: 8,
        marginBottom: 6,
        marginLeft: 4,
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.6,
        textTransform: "uppercase",
        color: c.muted,
      }}
    >
      {label}
    </Text>
  );
}

export function SettingsScreen() {
  const { user, logout, mobileAllowed, refresh } = useAuth();
  const { t, lang, setLang, bn } = useI18n();
  const { themeId, setTheme, colors: c } = useTheme();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [shopTitle, setShopTitle] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopDivision, setShopDivision] = useState("");
  const [shopDistrict, setShopDistrict] = useState("");
  const [shopUpazila, setShopUpazila] = useState("");
  const [shopUnion, setShopUnion] = useState("");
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
      setShopDivision(user?.shop?.division || "");
      setShopDistrict(user?.shop?.district || "");
      setShopUpazila(user?.shop?.upazila || "");
      setShopUnion(user?.shop?.union_name || "");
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
    const street = shopAddress.trim();
    const division = shopDivision.trim();
    const district = shopDistrict.trim();
    const upazila = shopUpazila.trim();
    const union_name = shopUnion.trim();
    const addressLine =
      formatBdAddress({
        address: street,
        union_name,
        upazila,
        district,
        division,
      }) || street;
    try {
      await api.updateShopProfile({
        name: shopTitle.trim() || undefined,
        phone: shopPhone.trim() || undefined,
        address: addressLine || undefined,
        division: division || undefined,
        district: district || undefined,
        upazila: upazila || undefined,
        union_name: union_name || undefined,
      });
      setMsg(t("settings.shopSaved"));
      setShopAddress(addressLine);
      await refresh();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Save failed";
      const looksLikeExtraField =
        /division|district|upazila|union|extra|unexpected|field/i.test(msg) ||
        (e instanceof ApiError && e.status === 422);
      if (looksLikeExtraField && addressLine) {
        try {
          await api.updateShopProfile({
            name: shopTitle.trim() || undefined,
            phone: shopPhone.trim() || undefined,
            address: addressLine,
          });
          setShopAddress(addressLine);
          setMsg(t("settings.shopSaved"));
          await refresh();
          return;
        } catch (e2) {
          setError(e2 instanceof ApiError ? e2.message : "Save failed");
          return;
        }
      }
      setError(msg);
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
    <Screen title={t("settings.title")} subtitle={t("settings.subtitle")}>
      <Msg text={error} />
      <Msg text={msg} tone="ok" />

      <SectionTitle label={t("settings.appearance")} />
      <Card>
        <Text style={{ fontWeight: "700", color: c.ink, marginBottom: 8 }}>{t("settings.theme")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {THEME_LIST.map((th) => {
            const active = themeId === th.id;
            return (
              <Pressable
                key={th.id}
                onPress={() => setTheme(th.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingVertical: 8,
                  paddingHorizontal: 10,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor: active ? c.accent : c.border,
                  backgroundColor: active ? c.accentSoft : c.panelSolid,
                  width: "47%",
                  flexGrow: 1,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: th.swatch[1],
                    borderWidth: 2,
                    borderColor: th.swatch[0],
                  }}
                />
                <View>
                  <Text style={{ fontWeight: "700", color: c.ink, fontSize: 13 }}>
                    {bn ? th.bn : th.en}
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{th.id}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={{ fontWeight: "700", color: c.ink, marginTop: 16, marginBottom: 8 }}>
          {t("settings.language")}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label={t("lang.bn")} active={lang === "bn"} onPress={() => setLang("bn")} />
          <Chip label={t("lang.en")} active={lang === "en"} onPress={() => setLang("en")} />
        </View>
      </Card>

      <SectionTitle label={t("settings.shop")} />
      <Card>
        <Field placeholder={bn ? "দোকানের নাম" : "Shop name"} value={shopTitle} onChangeText={setShopTitle} />
        <Field
          placeholder={bn ? "ফোন" : "Phone"}
          value={shopPhone}
          onChangeText={setShopPhone}
          keyboardType="phone-pad"
        />
        <BdAddressFields
          bn={bn}
          value={{
            division: shopDivision,
            district: shopDistrict,
            upazila: shopUpazila,
            union_name: shopUnion,
            address: shopAddress,
          }}
          onChange={(next) => {
            setShopDivision(next.division);
            setShopDistrict(next.district);
            setShopUpazila(next.upazila);
            setShopUnion(next.union_name || "");
            setShopAddress(next.address);
          }}
        />
        <Btn label={t("settings.saveShop")} onPress={() => void saveShop()} busy={busy} />
      </Card>

      <SectionTitle label={t("settings.account")} />
      <Card>
        <Text style={{ color: c.muted, fontSize: 12 }}>{bn ? "ইউজার" : "User"}</Text>
        <Text style={{ color: c.ink, fontWeight: "600" }}>
          {user?.name} · {user?.email}
        </Text>
        <Text style={{ color: c.muted }}>
          {bn ? "রোল" : "Role"}: {user?.role}
        </Text>
        <Text style={{ color: c.muted }}>
          {bn ? "দোকান" : "Shop"}: {user?.shop?.name || overview?.shop_name}
        </Text>
        <Text style={{ color: c.muted }}>
          {bn ? "মোবাইল ফিচার" : "Mobile feature"}: {mobileAllowed === false ? (bn ? "বন্ধ" : "Off") : bn ? "চালু" : "On"}
        </Text>
        <Text style={{ color: c.muted, fontSize: 11 }}>API: {API_BASE}</Text>
      </Card>

      {overview?.features_effective ? (
        <>
          <SectionTitle label={t("settings.features")} />
          <Card>
            {Object.entries(overview.features_effective).map(([k, v]) => (
              <Text key={k} style={{ color: c.muted, marginBottom: 2 }}>
                {k}: {v ? (bn ? "চালু" : "on") : bn ? "বন্ধ" : "off"}
              </Text>
            ))}
          </Card>
        </>
      ) : null}

      {staff.length ? (
        <>
          <SectionTitle label={t("settings.staff")} />
          <Card>
            {staff.map((s) => (
              <Text key={s.id} style={{ color: c.muted, marginBottom: 4 }}>
                {s.name} · {s.email} · {s.role}
              </Text>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle label={t("settings.shopType")} />
      <Card>
        <Field
          placeholder={bn ? "কেন বদলাবেন?" : "Why change?"}
          value={typeReason}
          onChangeText={setTypeReason}
        />
        {BUSINESS_TYPE_LIST.map((p) => (
          <Chip
            key={p.id}
            label={bn ? p.bn : p.en}
            active={user?.shop?.business_type === p.id}
            onPress={() => {
              if (!typeReason.trim()) {
                setError(bn ? "দোকানের ধরন বদলাতে কারণ লিখুন" : "Write a reason to change shop type");
                return;
              }
              void api
                .applyBusinessTypeChange(p.id, typeReason.trim())
                .then(() => setMsg(bn ? "ধরন পরিবর্তনের আবেদন গেছে" : "Type change requested"))
                .catch((e) => setError(e instanceof ApiError ? e.message : "Request failed"));
            }}
          />
        ))}
      </Card>

      {canInvite ? (
        <>
          <SectionTitle label={t("settings.invite")} />
          <Card>
            <Field placeholder={bn ? "নাম" : "Name"} value={name} onChangeText={setName} />
            <Field
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Btn
              label={`${bn ? "রোল" : "Role"}: ${role}`}
              tone="ghost"
              onPress={() => setRole((r) => (r === "staff" ? "manager" : "staff"))}
            />
            <Btn
              label={bn ? "ইনভাইট পাঠান" : "Send invite"}
              onPress={() => void invite()}
              busy={busy}
            />
            {inviteLink ? (
              <Text selectable style={{ marginTop: 8, color: c.accent, fontSize: 12 }}>
                {inviteLink}
              </Text>
            ) : null}
          </Card>
        </>
      ) : null}

      <Btn label={t("settings.logout")} tone="danger" onPress={() => void logout()} />
    </Screen>
  );
}
