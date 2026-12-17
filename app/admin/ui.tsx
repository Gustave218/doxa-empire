"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Ic } from "./icons";

// ---------- API ----------
export async function api<T = Record<string, unknown>>(url: string, method = "GET", data?: unknown): Promise<T> {
  const r = await fetch(url, {
    method, credentials: "same-origin",
    headers: data !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  let j: Record<string, unknown> = {};
  try { j = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw new Error(typeof j.error === "string" ? j.error : r.status === 401 ? "Session expirée : reconnectez vous." : "Une erreur est survenue. Réessayez.");
  return j as T;
}

/** Uploads one file as the raw body, with progress (0..1). */
export function upload(kind: "image" | "pdf" | "video" | "preview", file: File, onProgress?: (p: number) => void) {
  return new Promise<{ url?: string; name?: string; size?: number }>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", `/api/admin/upload?kind=${kind}`);
    x.setRequestHeader("x-file-name", encodeURIComponent(file.name));
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => {
      let j: Record<string, unknown> = {};
      try { j = JSON.parse(x.responseText); } catch { /* empty */ }
      if (x.status >= 200 && x.status < 300) resolve(j as { url?: string; name?: string });
      else reject(new Error(typeof j.error === "string" ? j.error : x.status === 413 ? "Fichier trop lourd pour le serveur." : "Échec de l’envoi."));
    };
    x.onerror = () => reject(new Error("Connexion interrompue pendant l’envoi."));
    x.send(file);
  });
}

// ---------- toasts & confirm ----------
type Toast = { id: number; text: string; err?: boolean };
type ConfirmOpts = { title: string; text?: string; ok?: string; danger?: boolean };
const UiCtx = createContext<{ toast: (t: string, err?: boolean) => void; confirm: (o: ConfirmOpts) => Promise<boolean> }>({
  toast: () => {}, confirm: async () => false,
});
export const useUi = () => useContext(UiCtx);

function UiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const n = useRef(0);
  const toast = useCallback((text: string, err?: boolean) => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, text, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), err ? 6000 : 3200);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };
  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="ad-toasts" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`ad-toast ${t.err ? "err" : ""}`}>{t.text}</div>)}
      </div>
      {dlg && (
        <div className="ad-scrim" onClick={() => close(false)}>
          <div className="ad-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ad-dlg-t" onClick={(e) => e.stopPropagation()}>
            <h3 id="ad-dlg-t">{dlg.title}</h3>
            {dlg.text && <p>{dlg.text}</p>}
            <div className="ad-dialog-actions">
              <button className="ad-btn" onClick={() => close(false)} autoFocus>Annuler</button>
              <button className={`ad-btn ${dlg.danger ? "ad-btn-danger" : "ad-btn-primary"}`} onClick={() => close(true)}>{dlg.ok ?? "Confirmer"}</button>
            </div>
          </div>
        </div>
      )}
    </UiCtx.Provider>
  );
}

// ---------- shell ----------
const NAV = [
  { href: "/admin", label: "Vue d’ensemble", icon: Ic.home, exact: true },
  { href: "/admin/produits", label: "Produits", icon: Ic.box },
  { href: "/admin/commandes", label: "Commandes", icon: Ic.cart, count: "pending" as const },
  { href: "/admin/clients", label: "Clients", icon: Ic.users },
  { href: "/admin/demandes", label: "Demandes voyage", icon: Ic.plane, count: "enquiries" as const },
  { href: "/admin/admins", label: "Administrateurs", icon: Ic.shield },
  { href: "/admin/parametres", label: "Paramètres", icon: Ic.gear },
];

export function AdminShell({ email, name, counts, children }: { email: string; name: string; counts: { pending: number; enquiries: number }; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    router.push("/");
    router.refresh();
  }
  return (
    <UiProvider>
      <div className="ad">
        <aside className="ad-side">
          <div className="ad-top">
            <Link href="/admin" className="ad-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/doxa-empire-logo.webp" alt="" />
              <span>Doxa Empire<small>Tableau de bord</small></span>
            </Link>
            <Link href="/" className="ad-site">Voir le site ↗</Link>
          </div>
          <nav className="ad-nav" aria-label="Admin">
            {NAV.map((n) => {
              const on = n.exact ? path === n.href : path.startsWith(n.href);
              const c = n.count ? counts[n.count] : 0;
              return (
                <Link key={n.href} href={n.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
                  <n.icon size={18} /> {n.label}
                  {c > 0 && <span className="ad-count" aria-label={`${c} à traiter`}>{c}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="ad-me">
            <strong>{name || "Administrateur"}</strong>
            {email}
            <div className="ad-me-links"><Link href="/">Voir le site</Link><button onClick={logout}>Déconnexion</button></div>
          </div>
        </aside>
        <div className="ad-main">{children}</div>
      </div>
    </UiProvider>
  );
}
