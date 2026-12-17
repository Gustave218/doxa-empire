"use client";

// Accounts are handled by the site's own server (app/api/auth/*): a secure
// httpOnly session cookie, passwords hashed with bcrypt. The root layout passes
// the signed-in user, so pages know who is logged in from the first paint.

import { createContext, useContext, useState } from "react";

export type User = { id: string; email: string; name: string; phone?: string | null; isAdmin?: boolean };

type Ctx = {
  configured: boolean;
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<string | null>;
  recover: (email: string) => Promise<string | null>;
  resetPassword: (token: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  update: (data: { name?: string; phone?: string }) => Promise<string | null>;
};

const AuthCtx = createContext<Ctx | null>(null);
export const useAuth = () => useContext(AuthCtx)!;

const OFFLINE = "Connexion impossible. Vérifiez votre connexion internet et réessayez.";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function api(path: string, method: string, data?: unknown): Promise<{ ok: boolean; j: any } | null> {
  try {
    const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: data ? JSON.stringify(data) : undefined, credentials: "same-origin" });
    return { ok: r.ok, j: await r.json().catch(() => ({})) };
  } catch { return null; }
}

export function AuthProvider({ initialUser, children }: { initialUser: User | null; children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(initialUser);

  const withUser = async (path: string, data: unknown, method = "POST") => {
    const res = await api(path, method, data);
    if (!res) return OFFLINE;
    if (!res.ok) return (res.j?.error as string) || "Une erreur est survenue. Réessayez.";
    if (res.j?.user) setUser(res.j.user);
    return null;
  };

  const value: Ctx = {
    configured: true,
    ready: true,
    user,
    signIn: (email, password) => withUser("/api/auth/login", { email, password }),
    signUp: (name, email, password) => withUser("/api/auth/signup", { name, email, password }),
    recover: async (email) => {
      const res = await api("/api/auth/forgot", "POST", { email });
      if (!res) return OFFLINE;
      return res.ok ? null : (res.j?.error as string) || "Une erreur est survenue. Réessayez.";
    },
    resetPassword: (token, password) => withUser("/api/auth/reset", { token, password }),
    signOut: async () => { await api("/api/auth/logout", "POST"); setUser(null); },
    update: (data) => withUser("/api/auth/me", data, "PUT"),
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
