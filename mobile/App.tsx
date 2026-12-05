import { Component, type ErrorInfo, type ReactNode, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { LogBox, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/auth";
import { LanguageProvider } from "./src/i18n";
import { RootNavigation } from "./src/navigation";
import { ThemeProvider, colors, useTheme } from "./src/theme";

LogBox.ignoreLogs(["SafeAreaView has been deprecated"]);

class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { error: error?.message || String(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App crash", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.crash}>
          <Text style={styles.crashTitle}>App error</Text>
          <Text style={styles.crashBody}>{this.state.error}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

function BootBanner() {
  useEffect(() => {
    console.log("[Dokan] App mounted");
  }, []);
  return null;
}

function ThemedAppShell() {
  const { colors: c } = useTheme();
  return (
    <>
      <StatusBar style={c.statusBar === "light" ? "light" : "dark"} />
      <BootBanner />
      <View style={[styles.root, { backgroundColor: c.canvas }]}>
        <RootNavigation />
      </View>
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <ThemedAppShell />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  crash: {
    flex: 1,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    padding: 24,
  },
  crashTitle: { fontSize: 20, fontWeight: "700", color: "#991B1B", marginBottom: 8 },
  crashBody: { color: "#7F1D1D", fontSize: 14 },
});
