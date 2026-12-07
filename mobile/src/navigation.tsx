import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { useAuth } from "./auth";
import { colors, fonts, glassStyle, shadow, type } from "./theme";
import { LoginScreen } from "./screens/LoginScreen";
import { DashboardScreen } from "./screens/DashboardScreen";
import { PosScreen } from "./screens/PosScreen";
import { ProductsScreen } from "./screens/ProductsScreen";
import { MoreScreen } from "./screens/MoreScreen";
import { SalesScreen } from "./screens/SalesScreen";
import { ReturnsScreen } from "./screens/ReturnsScreen";
import { ShiftsScreen } from "./screens/ShiftsScreen";
import { PurchasesScreen } from "./screens/PurchasesScreen";
import { SuppliersScreen } from "./screens/SuppliersScreen";
import { StockScreen } from "./screens/StockScreen";
import { CustomersScreen } from "./screens/CustomersScreen";
import { CommissionsScreen } from "./screens/CommissionsScreen";
import { InsightsScreen } from "./screens/InsightsScreen";
import { LogisticsScreen } from "./screens/LogisticsScreen";
import { OpsScreen } from "./screens/OpsScreen";
import { AutomationScreen } from "./screens/AutomationScreen";
import { ChatScreen } from "./screens/ChatScreen";
import { BillingScreen } from "./screens/BillingScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { QuotationsScreen } from "./screens/QuotationsScreen";
import { CouponsScreen } from "./screens/CouponsScreen";
import { LabelsScreen } from "./screens/LabelsScreen";
import { CostsScreen } from "./screens/CostsScreen";
import { MoneyScreen } from "./screens/MoneyScreen";

const RootStack = createNativeStackNavigator();
const AppStack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const TAB_ICONS: Record<string, string> = {
  Home: "⌂",
  POS: "🛒",
  Products: "▣",
  More: "···",
};

function TabBarGlass() {
  return (
    <View style={[styles.tabGlassWrap, shadow.float]}>
      <BlurView
        intensity={64}
        tint="systemChromeMaterialLight"
        experimentalBlurMethod="dimezisBlurView"
        style={[StyleSheet.absoluteFill, glassStyle, { borderRadius: 32 }]}
      />
    </View>
  );
}

function MainTabs() {
  const { mobileAllowed } = useAuth();
  return (
    <Tabs.Navigator
      detachInactiveScreens={Platform.OS !== "web"}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontFamily: fonts.ui,
          fontWeight: "600",
          fontSize: 10,
          letterSpacing: 0.2,
        },
        tabBarIcon: ({ color, focused }) => (
          <Text style={{ color, fontSize: focused ? 18 : 16, fontWeight: "700", opacity: focused ? 1 : 0.7 }}>
            {TAB_ICONS[route.name] || "•"}
          </Text>
        ),
        tabBarStyle: styles.tabBar,
        tabBarBackground: () => <TabBarGlass />,
        tabBarItemStyle: { paddingTop: 4 },
        safeAreaInsets: { bottom: 0 },
        sceneStyle: {
          flex: 1,
          backgroundColor: colors.canvas,
          ...(Platform.OS === "web" ? ({ display: "flex" } as object) : null),
        },
        lazy: true,
        ...(Platform.OS === "web" ? { tabBarHideOnKeyboard: true } : null),
      })}
    >
      <Tabs.Screen
        name="Home"
        component={DashboardScreen}
        options={{ title: "Home", tabBarLabel: "হোম" }}
      />
      <Tabs.Screen name="POS" component={PosScreen} options={{ tabBarLabel: "সেল" }} />
      <Tabs.Screen name="Products" component={ProductsScreen} options={{ tabBarLabel: "স্টক" }} />
      <Tabs.Screen
        name="More"
        component={MoreScreen}
        options={{
          tabBarLabel: "আরও",
          tabBarBadge: mobileAllowed === false ? "!" : undefined,
        }}
      />
    </Tabs.Navigator>
  );
}

function AuthenticatedApp() {
  return (
    <AppStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: "700", fontFamily: fonts.ui },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <AppStack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <AppStack.Screen name="Sales" component={SalesScreen} options={{ title: "Sales" }} />
      <AppStack.Screen name="Quotations" component={QuotationsScreen} options={{ title: "Quotations" }} />
      <AppStack.Screen name="Returns" component={ReturnsScreen} options={{ title: "Returns" }} />
      <AppStack.Screen name="Labels" component={LabelsScreen} options={{ title: "Barcode labels" }} />
      <AppStack.Screen name="Costs" component={CostsScreen} options={{ title: "Costs / loss" }} />
      <AppStack.Screen name="Coupons" component={CouponsScreen} options={{ title: "Coupons" }} />
      <AppStack.Screen name="Shifts" component={ShiftsScreen} options={{ title: "Shifts" }} />
      <AppStack.Screen name="Purchases" component={PurchasesScreen} options={{ title: "Purchases" }} />
      <AppStack.Screen name="Suppliers" component={SuppliersScreen} options={{ title: "Suppliers" }} />
      <AppStack.Screen name="Stock" component={StockScreen} options={{ title: "Stock count" }} />
      <AppStack.Screen name="Customers" component={CustomersScreen} options={{ title: "Customers" }} />
      <AppStack.Screen name="Money" component={MoneyScreen} options={{ title: "Money" }} />
      <AppStack.Screen
        name="Commissions"
        component={CommissionsScreen}
        options={{ title: "Commission" }}
      />
      <AppStack.Screen name="Insights" component={InsightsScreen} options={{ title: "Insights" }} />
      <AppStack.Screen name="Logistics" component={LogisticsScreen} options={{ title: "Vans" }} />
      <AppStack.Screen name="Ops" component={OpsScreen} options={{ title: "SMS / Ops" }} />
      <AppStack.Screen
        name="Automation"
        component={AutomationScreen}
        options={{ title: "Shop alerts" }}
      />
      <AppStack.Screen name="Chat" component={ChatScreen} options={{ title: "AI helper" }} />
      <AppStack.Screen name="Billing" component={BillingScreen} options={{ title: "Billing" }} />
      <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: "Settings" }} />
    </AppStack.Navigator>
  );
}

export function RootNavigation() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.canvas,
        }}
      >
        <ActivityIndicator color={colors.accent} />
        <Text style={[type.footnote, { marginTop: 8 }]}>Loading…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <RootStack.Navigator key={user ? "app" : "auth"} screenOptions={{ headerShown: false }}>
        {user ? (
          <RootStack.Screen name="App" component={AuthenticatedApp} />
        ) : (
          <RootStack.Screen name="Login" component={LoginScreen} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.OS === "web" ? 14 : 12,
    height: 64,
    borderRadius: 32,
    backgroundColor: "transparent",
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabGlassWrap: {
    ...StyleSheet.absoluteFill,
    borderRadius: 32,
    overflow: "hidden",
  },
});
