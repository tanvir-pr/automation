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

const USER_CACHE_KEY = "dokan_user_cache";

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
    division?: string;
    district?: string;
    upazila?: string;
    union_name?: string;
    business_type?: string;
  }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function readCachedUser(): User | null {
  if (typeof window === "undefined") return null;
  if (!getToken()) return null;
  try {
    const raw = sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: User | null) {
  if (typeof window === "undefined") return;
  try {
    if (user) sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_CACHE_KEY);
  } catch {
    /* ignore quota */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const router = useRouter();

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      writeCachedUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
      writeCachedUser(me);
    } catch {
      setToken(null);
      setUser(null);
      writeCachedUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedUser();
    if (cached) {
      setUser(cached);
      setLoading(false);
    }
    setHydrated(true);
    void refresh();
  }, [refresh]);

  const afterAuth = useCallback(
    async (accessToken: string) => {
      setToken(accessToken);
      const me = await api.me();
      setUser(me);
      writeCachedUser(me);
      setLoading(false);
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
    writeCachedUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ user, loading: loading || !hydrated, login, signupShop, logout, refresh }),
    [user, loading, hydrated, login, signupShop, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
