import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** Web-safe token storage (AsyncStorage can be flaky in Expo web). */
export async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === "web" && typeof localStorage !== "undefined") {
    return localStorage.getItem(key);
  }
  return AsyncStorage.getItem(key);
}

export async function storageSet(key: string, value: string | null): Promise<void> {
  if (Platform.OS === "web" && typeof localStorage !== "undefined") {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    return;
  }
  if (value) await AsyncStorage.setItem(key, value);
  else await AsyncStorage.removeItem(key);
}
