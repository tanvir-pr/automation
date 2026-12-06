import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth";
import { Btn, LinkRow } from "../ui";
import { colors, space } from "../theme";

const GROUPS: { title: string; items: { name: string; title: string; sub: string }[] }[] = [
  {
    title: "Sell",
    items: [
      { name: "Sales", title: "Sales", sub: "Bills & reprint" },
      { name: "Returns", title: "Returns", sub: "Return against bill" },
      { name: "Shifts", title: "Shifts", sub: "Open / close drawer" },
    ],
  },
  {
    title: "Stock",
    items: [
      { name: "Purchases", title: "Purchases", sub: "Buy from suppliers" },
      { name: "Suppliers", title: "Suppliers", sub: "Add & pay" },
      { name: "Stock", title: "Stock count", sub: "Physical count" },
    ],
  },
  {
    title: "People",
    items: [
      { name: "Customers", title: "Customers", sub: "Due & collect" },
      { name: "Commissions", title: "Commission", sub: "Rules & entries" },
    ],
  },
  {
    title: "Tools",
    items: [
      { name: "Insights", title: "Insights", sub: "Reorder & seasonal" },
      { name: "Logistics", title: "Vans", sub: "Deliveries" },
      { name: "Ops", title: "SMS / Ops", sub: "Daily SMS & offers" },
      { name: "Automation", title: "Shop alerts", sub: "Scan & approve" },
      { name: "Chat", title: "AI helper", sub: "Ask the shop AI" },
    ],
  },
  {
    title: "Account",
    items: [
      { name: "Billing", title: "Billing", sub: "Plan & pay" },
      { name: "Settings", title: "Settings", sub: "Invite staff" },
    ],
  },
];

export function MoreScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, shopName, mobileAllowed, logout } = useAuth();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{
        padding: space.lg,
        paddingTop: Math.max(insets.top, 16) + 8,
        paddingBottom: 40,
      }}
    >
      <Text style={styles.kicker}>Menu</Text>
      <Text style={styles.title}>More</Text>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(shopName || user?.shop?.name || "S").slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{shopName || user?.shop?.name || "Shop"}</Text>
          <Text style={styles.profileMeta}>
            {user?.name} · {user?.role}
            {mobileAllowed === false ? " · mobile off" : ""}
          </Text>
        </View>
      </View>

      {GROUPS.map((g) => (
        <View key={g.title} style={{ marginBottom: 14 }}>
          <Text style={styles.group}>{g.title}</Text>
          {g.items.map((item) => (
            <LinkRow
              key={item.name}
              title={item.title}
              subtitle={item.sub}
              onPress={() => nav.navigate(item.name)}
            />
          ))}
        </View>
      ))}

      <Btn label="Log out" tone="danger" onPress={() => void logout()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kicker: {
    color: colors.accent,
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  profile: {
    backgroundColor: colors.panel,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 18 },
  profileName: { fontWeight: "800", color: colors.ink, fontSize: 16 },
  profileMeta: { color: colors.muted, marginTop: 4, fontSize: 13 },
  group: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
});
