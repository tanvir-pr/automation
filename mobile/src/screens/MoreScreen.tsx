import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth";
import { Atmosphere, Btn, Glass, LinkRow } from "../ui";
import { colors, space, tabReserve, type } from "../theme";
import { getShopProfile } from "../shopProfiles";

const GROUPS: {
  title: string;
  items: { name: string; title: string; sub: string; href: string }[];
}[] = [
  {
    title: "সেল",
    items: [
      { name: "Sales", title: "Sales", sub: "Bills & reprint", href: "/sales" },
      { name: "Quotations", title: "Quotations", sub: "Offer then convert", href: "/quotations" },
      { name: "Returns", title: "Returns", sub: "Return against bill", href: "/returns" },
      { name: "Shifts", title: "Shifts", sub: "Open / close drawer", href: "/shifts" },
    ],
  },
  {
    title: "স্টক",
    items: [
      { name: "Purchases", title: "Purchases", sub: "Buy from suppliers", href: "/purchases" },
      { name: "Suppliers", title: "Suppliers", sub: "Add & pay", href: "/suppliers" },
      { name: "Stock", title: "Stock count", sub: "Physical count", href: "/stock" },
      { name: "Labels", title: "Barcode labels", sub: "Generate & print", href: "/labels" },
      { name: "Costs", title: "Costs / loss", sub: "Rent, bills, expiry", href: "/costs" },
    ],
  },
  {
    title: "মানুষ",
    items: [
      { name: "Customers", title: "Customers", sub: "Due & collect", href: "/customers" },
      { name: "Coupons", title: "Coupons", sub: "Discount codes", href: "/coupons" },
      { name: "Commissions", title: "Commission", sub: "Rules & entries", href: "/commissions" },
    ],
  },
  {
    title: "টাকা",
    items: [
      { name: "Money", title: "Money / wallets", sub: "Cash · bKash · Nagad · Bank", href: "/money" },
    ],
  },
  {
    title: "টুলস",
    items: [
      { name: "Insights", title: "Insights", sub: "Reorder & seasonal", href: "/insights" },
      { name: "Logistics", title: "Vans", sub: "Deliveries", href: "/logistics" },
      { name: "Ops", title: "SMS / Ops", sub: "Daily SMS & offers", href: "/ops" },
      { name: "Automation", title: "Shop alerts", sub: "Scan & approve", href: "/automation" },
      { name: "Chat", title: "AI helper", sub: "Ask the shop AI", href: "/chat" },
    ],
  },
  {
    title: "অ্যাকাউন্ট",
    items: [
      { name: "Billing", title: "Billing", sub: "Plan & pay", href: "/billing" },
      { name: "Settings", title: "Settings", sub: "Invite staff", href: "/settings" },
    ],
  },
];

export function MoreScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, shopName, mobileAllowed, logout } = useAuth();
  const profile = getShopProfile(user?.shop?.business_type);
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !profile.hideNav.includes(item.href)),
  })).filter((g) => g.items.length);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Atmosphere />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: Math.max(insets.top, 16) + 4,
          paddingBottom: tabReserve + 16,
        }}
      >
        <Text style={type.kicker}>মেনু</Text>
        <Text style={[type.largeTitle, { marginBottom: 14 }]}>আরও</Text>
        <Glass style={styles.profile} intensity={50}>
          <View style={[styles.avatar, { backgroundColor: profile.accent }]}>
            <Text style={styles.avatarText}>
              {(shopName || user?.shop?.name || "S").slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.headline}>{shopName || user?.shop?.name || "Shop"}</Text>
            <Text style={[type.footnote, { marginTop: 3 }]}>
              {user?.name} · {user?.role} · {profile.bn}
              {mobileAllowed === false ? " · mobile off" : ""}
            </Text>
          </View>
        </Glass>

        {groups.map((g) => (
          <View key={g.title} style={{ marginBottom: 18 }}>
            <Text style={styles.group}>{g.title}</Text>
            <Glass style={{ paddingVertical: 2 }}>
              {g.items.map((item, idx) => (
                <View key={item.name}>
                  {idx ? <View style={styles.hairline} /> : null}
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

        <Btn label="Log out" tone="danger" onPress={() => void logout()} />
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
    backgroundColor: colors.accent,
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
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 14 },
});
