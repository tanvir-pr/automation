import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { useAuth } from "./auth";
import { colors } from "./theme";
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

const RootStack = createNativeStackNavigator();
const AppStack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const TAB_ICONS: Record<string, [string, string]> = {
  Home: ["home-outline", "home"],
  POS: ["cart-outline", "cart"],
  Products: ["cube-outline", "cube"],
  More: ["grid-outline", "grid"],
};

function MainTabs() {
  const { mobileAllowed } = useAuth();
  return (
    <Tabs.Navigator
      detachInactiveScreens={Platform.OS !== "web"}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
        tabBarIcon: ({ color, size, focused }) => {
          const pair = TAB_ICONS[route.name] || ["ellipse-outline", "ellipse"];
          return (
            <Ionicons
              name={(focused ? pair[1] : pair[0]) as keyof typeof Ionicons.glyphMap}
              size={size}
              color={color}
            />
          );
        },
        tabBarStyle: {
          backgroundColor: colors.panel,
          borderTopColor: colors.border,
          height: Platform.OS === "web" ? 64 : undefined,
          paddingTop: 6,
          paddingBottom: Platform.OS === "web" ? 8 : undefined,
          elevation: 8,
          shadowColor: colors.ink,
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -2 },
        },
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
        options={{ title: "Home", tabBarLabel: "Home" }}
      />
      <Tabs.Screen name="POS" component={PosScreen} options={{ tabBarLabel: "Sell" }} />
      <Tabs.Screen name="Products" component={ProductsScreen} options={{ tabBarLabel: "Stock" }} />
      <Tabs.Screen
        name="More"
        component={MoreScreen}
        options={{
          tabBarLabel: "More",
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
        headerTitleStyle: { fontWeight: "800" },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <AppStack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <AppStack.Screen name="Sales" component={SalesScreen} options={{ title: "Sales" }} />
      <AppStack.Screen name="Returns" component={ReturnsScreen} options={{ title: "Returns" }} />
      <AppStack.Screen name="Shifts" component={ShiftsScreen} options={{ title: "Shifts" }} />
      <AppStack.Screen name="Purchases" component={PurchasesScreen} options={{ title: "Purchases" }} />
      <AppStack.Screen name="Suppliers" component={SuppliersScreen} options={{ title: "Suppliers" }} />
      <AppStack.Screen name="Stock" component={StockScreen} options={{ title: "Stock count" }} />
      <AppStack.Screen name="Customers" component={CustomersScreen} options={{ title: "Customers" }} />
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
        <Text style={{ marginTop: 8, color: colors.muted }}>Loading…</Text>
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
