import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setToken, getToken, ApiError } from "./api";
import type { User } from "./types";

type AuthCtx = {
  user: User | null;
  loading: boolean;
  mobileAllowed: boolean | null;
  shopName: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileAllowed, setMobileAllowed] = useState<boolean | null>(null);
  const [shopName, setShopName] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const t = await getToken();
    if (!t) {
      setUser(null);
      setMobileAllowed(null);
      setShopName(null);
      return;
    }
    const me = await api.me();
    setUser(me);
    try {
      const ov = await api.billingOverview();
      setShopName(ov.shop_name);
      setMobileAllowed(ov.features_effective?.mobile ?? true);
    } catch {
      setMobileAllowed(true);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await refresh();
      } catch {
        await setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const tok = await api.login(email.trim(), password);
    if (!tok?.access_token) throw new ApiError(500, "No access token returned");
    await setToken(tok.access_token);

    const me = await api.me();
    setUser(me);
    setShopName(me.shop?.name || null);

    // Non-blocking: don't stall login on billing
    void api
      .billingOverview()
      .then((ov) => {
        setShopName(ov.shop_name);
        setMobileAllowed(ov.features_effective?.mobile ?? true);
      })
      .catch(() => setMobileAllowed(true));
  }, []);

  const logout = useCallback(async () => {
    await setToken(null);
    setUser(null);
    setMobileAllowed(null);
    setShopName(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, mobileAllowed, shopName, login, logout, refresh }),
    [user, loading, mobileAllowed, shopName, login, logout, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside provider");
  return v;
}

export { ApiError };
