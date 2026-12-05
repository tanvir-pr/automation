import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { Atmosphere, Btn, Glass, LinkRow } from "../ui";
import { space, tabReserve, type, useTheme } from "../theme";
import { getShopProfile } from "../shopProfiles";

type GroupKey = "sales" | "stock" | "people" | "money" | "tools" | "account";

const GROUPS: {
  key: GroupKey;
  items: { name: string; titleEn: string; titleBn: string; subEn: string; subBn: string; href: string }[];
}[] = [
  {
    key: "sales",
    items: [
      { name: "Sales", titleEn: "Sales", titleBn: "সেল / বিল", subEn: "Bills & reprint", subBn: "বিল ও রসিদ", href: "/sales" },
      { name: "Quotations", titleEn: "Quotations", titleBn: "কোটেশন", subEn: "Offer then convert", subBn: "অফার থেকে সেল", href: "/quotations" },
      { name: "Returns", titleEn: "Returns", titleBn: "রিটার্ন", subEn: "Return against bill", subBn: "বিল অনুযায়ী রিটার্ন", href: "/returns" },
      { name: "Shifts", titleEn: "Shifts", titleBn: "শিফট", subEn: "Open / close drawer", subBn: "ড্রয়ার খোলা/বন্ধ", href: "/shifts" },
    ],
  },
  {
    key: "stock",
    items: [
      { name: "Purchases", titleEn: "Purchases", titleBn: "পারচেজ", subEn: "Buy from suppliers", subBn: "সাপ্লায়ার থেকে কেনা", href: "/purchases" },
      { name: "Suppliers", titleEn: "Suppliers", titleBn: "সাপ্লায়ার", subEn: "Add & pay", subBn: "যোগ ও পেমেন্ট", href: "/suppliers" },
      { name: "Stock", titleEn: "Stock count", titleBn: "স্টক কাউন্ট", subEn: "Physical count", subBn: "ফিজিক্যাল কাউন্ট", href: "/stock" },
      { name: "Labels", titleEn: "Barcode labels", titleBn: "বারকোড লেবেল", subEn: "Generate & print", subBn: "তৈরি ও প্রিন্ট", href: "/labels" },
      { name: "Costs", titleEn: "Costs / loss", titleBn: "খরচ / লস", subEn: "Rent, bills, expiry", subBn: "ভাড়া, বিল, এক্সপায়ারি", href: "/costs" },
    ],
  },
  {
    key: "people",
    items: [
      { name: "Customers", titleEn: "Customers", titleBn: "কাস্টমার", subEn: "Due & collect", subBn: "বাকি ও আদায়", href: "/customers" },
      { name: "Coupons", titleEn: "Coupons", titleBn: "কুপন", subEn: "Discount codes", subBn: "ডিসকাউন্ট কোড", href: "/coupons" },
      { name: "Commissions", titleEn: "Commission", titleBn: "কমিশন", subEn: "Rules & entries", subBn: "রুল ও এন্ট্রি", href: "/commissions" },
    ],
  },
  {
    key: "money",
    items: [
      { name: "Money", titleEn: "Money / wallets", titleBn: "টাকা / ওয়ালেট", subEn: "Cash · bKash · Nagad · Bank", subBn: "নগদ · বিকাশ · নগদ · ব্যাংক", href: "/money" },
    ],
  },
  {
    key: "tools",
    items: [
      { name: "Insights", titleEn: "Insights", titleBn: "ইনসাইট", subEn: "Reorder & seasonal", subBn: "রিঅর্ডার ও সিজনাল", href: "/insights" },
      { name: "Logistics", titleEn: "Vans", titleBn: "ভ্যান", subEn: "Deliveries", subBn: "ডেলিভারি", href: "/logistics" },
      { name: "Ops", titleEn: "SMS / Ops", titleBn: "SMS / অপস", subEn: "Daily SMS & offers", subBn: "দৈনিক SMS ও অফার", href: "/ops" },
      { name: "Automation", titleEn: "Shop alerts", titleBn: "অ্যালার্ট", subEn: "Scan & approve", subBn: "স্ক্যান ও অ্যাপ্রুভ", href: "/automation" },
      { name: "Chat", titleEn: "AI helper", titleBn: "AI হেল্পার", subEn: "Ask the shop AI", subBn: "দোকান AI জিজ্ঞাসা", href: "/chat" },
    ],
  },
  {
    key: "account",
    items: [
      { name: "Billing", titleEn: "Billing", titleBn: "বিলিং", subEn: "Plan & pay", subBn: "প্ল্যান ও পেমেন্ট", href: "/billing" },
      { name: "Settings", titleEn: "Settings", titleBn: "সেটিংস", subEn: "Theme, language, team", subBn: "থিম, ভাষা, টিম", href: "/settings" },
    ],
  },
];

export function MoreScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, shopName, mobileAllowed, logout } = useAuth();
  const { t, bn } = useI18n();
  const { colors: c } = useTheme();
  const profile = getShopProfile(user?.shop?.business_type);

  const groupTitle: Record<GroupKey, string> = {
    sales: t("more.sales"),
    stock: t("more.stock"),
    people: t("more.people"),
    money: t("more.money"),
    tools: t("more.tools"),
    account: t("more.account"),
  };

  const groups = GROUPS.map((g) => ({
    ...g,
    title: groupTitle[g.key],
    items: g.items
      .filter((item) => !profile.hideNav.includes(item.href))
      .map((item) => ({
        ...item,
        title: bn ? item.titleBn : item.titleEn,
        sub: bn ? item.subBn : item.subEn,
      })),
  })).filter((g) => g.items.length);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Atmosphere />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: Math.max(insets.top, 16) + 4,
          paddingBottom: tabReserve + 16,
        }}
      >
        <Text style={[type.kicker, { color: c.accent }]}>{t("more.menu")}</Text>
        <Text style={[type.largeTitle, { marginBottom: 14, color: c.ink }]}>{t("more.title")}</Text>
        <Glass style={styles.profile} intensity={50}>
          <View style={[styles.avatar, { backgroundColor: profile.accent || c.accent }]}>
            <Text style={styles.avatarText}>
              {(shopName || user?.shop?.name || "S").slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.ink }]}>{shopName || user?.shop?.name || "Shop"}</Text>
            <Text style={[type.footnote, { marginTop: 3, color: c.muted }]}>
              {user?.name} · {user?.role} · {bn ? profile.bn : profile.en}
              {mobileAllowed === false ? (bn ? " · মোবাইল বন্ধ" : " · mobile off") : ""}
            </Text>
          </View>
        </Glass>

        {groups.map((g) => (
          <View key={g.key} style={{ marginBottom: 18 }}>
            <Text style={[styles.group, { color: c.muted }]}>{g.title}</Text>
            <Glass style={{ paddingVertical: 2 }}>
              {g.items.map((item, idx) => (
                <View key={item.name}>
                  {idx ? <View style={[styles.hairline, { backgroundColor: c.border }]} /> : null}
                  <LinkRow
                    grouped
                    title={item.title}
                    subtitle={item.sub}
                    onPress={() => nav.navigate(item.name)}
                  />
                </View>
              ))}
            </Glass>
          </View>
        ))}

        <Btn label={t("settings.logout")} tone="danger" onPress={() => void logout()} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: {
    padding: 14,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  group: {
    ...type.caption,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: 14 },
});
