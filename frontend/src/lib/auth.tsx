"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken } from "./api";
import type { User } from "./types";

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signupShop: (input: {
    shop_name: string;
    shop_slug?: string;
    owner_name: string;
    email: string;
    password: string;
    phone?: string;
    address?: string;
    business_type?: string;
  }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const afterAuth = useCallback(
    async (accessToken: string) => {
      setToken(accessToken);
      const me = await api.me();
      setUser(me);
      // Staff land on POS; managers/admins on dashboard
      router.replace(me.role === "staff" ? "/pos" : "/dashboard");
    },
    [router],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const tok = await api.login(email, password);
      await afterAuth(tok.access_token);
    },
    [afterAuth],
  );

  const signupShop = useCallback(
    async (input: {
      shop_name: string;
      shop_slug?: string;
      owner_name: string;
      email: string;
      password: string;
      phone?: string;
      address?: string;
      business_type?: string;
    }) => {
      const tok = await api.signupShop(input);
      try {
        sessionStorage.setItem("dokan_just_created", "1");
      } catch {
        /* ignore */
      }
      await afterAuth(tok.access_token);
    },
    [afterAuth],
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ user, loading, login, signupShop, logout, refresh }),
    [user, loading, login, signupShop, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
