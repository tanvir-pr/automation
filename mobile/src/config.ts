import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra || {}) as { apiUrl?: string };

export const API_BASE =
  (extra.apiUrl || process.env.EXPO_PUBLIC_API_URL || "https://dokan-auto-api.vercel.app").replace(
    /\/$/,
    "",
  );
