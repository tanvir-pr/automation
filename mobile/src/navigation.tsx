import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { useAuth } from "./auth";
import { useI18n } from "./i18n";
import { fonts, glassStyle, shadow, type, useTheme } from "./theme";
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
  const { colors: c } = useTheme();
  return (
    <View style={[styles.tabGlassWrap, shadow.float]}>
      <BlurView
        intensity={64}
        tint={c.tabBlur}
        experimentalBlurMethod="dimezisBlurView"
        style={[
          StyleSheet.absoluteFill,
          glassStyle,
          { borderRadius: 32, backgroundColor: c.panel },
        ]}
      />
    </View>
  );
}

function MainTabs() {
  const { mobileAllowed } = useAuth();
  const { t } = useI18n();
  const { colors: c } = useTheme();

  return (
    <Tabs.Navigator
      detachInactiveScreens={Platform.OS !== "web"}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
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
          backgroundColor: c.canvas,
          ...(Platform.OS === "web" ? ({ display: "flex" } as object) : null),
        },
        lazy: true,
        ...(Platform.OS === "web" ? { tabBarHideOnKeyboard: true } : null),
      })}
    >
      <Tabs.Screen
        name="Home"
        component={DashboardScreen}
        options={{ title: t("tab.home"), tabBarLabel: t("tab.home") }}
      />
      <Tabs.Screen name="POS" component={PosScreen} options={{ tabBarLabel: t("tab.pos") }} />
      <Tabs.Screen
        name="Products"
        component={ProductsScreen}
        options={{ tabBarLabel: t("tab.products") }}
      />
      <Tabs.Screen
        name="More"
        component={MoreScreen}
        options={{
          tabBarLabel: t("tab.more"),
          tabBarBadge: mobileAllowed === false ? "!" : undefined,
        }}
      />
    </Tabs.Navigator>
  );
}

function AuthenticatedApp() {
  const { t } = useI18n();
  const { colors: c, themeId } = useTheme();

  return (
    <AppStack.Navigator
      key={themeId}
      screenOptions={{
        headerStyle: { backgroundColor: c.canvas },
        headerTintColor: c.ink,
        headerTitleStyle: { fontWeight: "700", fontFamily: fonts.ui, color: c.ink },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.canvas },
      }}
    >
      <AppStack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <AppStack.Screen name="Sales" component={SalesScreen} options={{ title: t("nav.sales") }} />
      <AppStack.Screen
        name="Quotations"
        component={QuotationsScreen}
        options={{ title: t("nav.quotations") }}
      />
      <AppStack.Screen name="Returns" component={ReturnsScreen} options={{ title: t("nav.returns") }} />
      <AppStack.Screen name="Labels" component={LabelsScreen} options={{ title: t("nav.labels") }} />
      <AppStack.Screen name="Costs" component={CostsScreen} options={{ title: t("nav.costs") }} />
      <AppStack.Screen name="Coupons" component={CouponsScreen} options={{ title: t("nav.coupons") }} />
      <AppStack.Screen name="Shifts" component={ShiftsScreen} options={{ title: t("nav.shifts") }} />
      <AppStack.Screen
        name="Purchases"
        component={PurchasesScreen}
        options={{ title: t("nav.purchases") }}
      />
      <AppStack.Screen
        name="Suppliers"
        component={SuppliersScreen}
        options={{ title: t("nav.suppliers") }}
      />
      <AppStack.Screen name="Stock" component={StockScreen} options={{ title: t("nav.stock") }} />
      <AppStack.Screen
        name="Customers"
        component={CustomersScreen}
        options={{ title: t("nav.customers") }}
      />
      <AppStack.Screen name="Money" component={MoneyScreen} options={{ title: t("nav.money") }} />
      <AppStack.Screen
        name="Commissions"
        component={CommissionsScreen}
        options={{ title: t("nav.commissions") }}
      />
      <AppStack.Screen name="Insights" component={InsightsScreen} options={{ title: t("nav.insights") }} />
      <AppStack.Screen name="Logistics" component={LogisticsScreen} options={{ title: t("nav.logistics") }} />
      <AppStack.Screen name="Ops" component={OpsScreen} options={{ title: t("nav.ops") }} />
      <AppStack.Screen
        name="Automation"
        component={AutomationScreen}
        options={{ title: t("nav.automation") }}
      />
      <AppStack.Screen name="Chat" component={ChatScreen} options={{ title: t("nav.chat") }} />
      <AppStack.Screen name="Billing" component={BillingScreen} options={{ title: t("nav.billing") }} />
      <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: t("nav.settings") }} />
    </AppStack.Navigator>
  );
}

export function RootNavigation() {
  const { user, loading } = useAuth();
  const { colors: c, themeId } = useTheme();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: c.canvas,
        }}
      >
        <ActivityIndicator color={c.accent} />
        <Text style={[type.footnote, { marginTop: 8, color: c.muted }]}>Loading…</Text>
      </View>
    );
  }

  const navTheme = {
    ...DefaultTheme,
    dark: themeId === "dark" || themeId === "midnight" || themeId === "graphite",
    colors: {
      ...DefaultTheme.colors,
      primary: c.accent,
      background: c.canvas,
      card: c.panelSolid,
      text: c.ink,
      border: c.border,
      notification: c.danger,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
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
