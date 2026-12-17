"use client";

import { useState } from "react";
import { api, useUi } from "../ui";
import { Ic } from "../icons";
import { fmtDate } from "../lib";

type A = { email: string; added_by: string | null; created_at: string; has_account: boolean };

export function AdminsManager({ me, initial }: { me: string; initial: A[] }) {
  const { toast, confirm } = useUi();
  const [list, setList] = useState(initial);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ admins: A[] }>("/api/admin/admins", "POST", { email });
      setList(r.admins); toast(`${email.trim().toLowerCase()} est maintenant admin`); setEmail("");
    } catch (err) { toast((err as Error).message, true); }
    setBusy(false);
  }
  async function remove(a: A) {
    if (!(await confirm({ title: `Retirer l’accès de ${a.email} ?`, text: "Cette personne ne pourra plus ouvrir le tableau de bord. Son compte client reste actif.", ok: "Retirer", danger: true }))) return;
    setBusy(true);
    try { const r = await api<{ admins: A[] }>(`/api/admin/admins?email=${encodeURIComponent(a.email)}`, "DELETE"); setList(r.admins); toast("Accès retiré"); }
    catch (err) { toast((err as Error).message, true); }
    setBusy(false);
  }

  return (
    <div className="ad-cols ad-cols-main">
      <section className="ad-card">
        <ul className="ad-list">
          {list.map((a) => (
            <li key={a.email}>
              <span className="ad-thumb ad-thumb-ph" style={{ width: 40, height: 40, borderRadius: "50%" }}><Ic.shield size={18} /></span>
              <span className="grow">
                <span className="t">{a.email}{a.email === me && <span className="ad-muted" style={{ fontWeight: 500 }}> · vous</span>}</span>
                <span className="s">{a.has_account ? "Compte actif" : "En attente : doit créer son compte avec cet email"} · ajouté le {fmtDate(a.created_at)}{a.added_by ? ` par ${a.added_by}` : ""}</span>
              </span>
              {a.email !== me && list.length > 1 && (
                <button className="ad-btn ad-btn-sm ad-btn-danger" onClick={() => remove(a)} disabled={busy}>Retirer</button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="ad-card">
        <div className="ad-card-head"><h2>Ajouter un administrateur</h2></div>
        <form onSubmit={add}>
          <div className="ad-field">
            <label className="ad-label" htmlFor="adm-email">Adresse email</label>
            <input id="adm-email" className="ad-input" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.com" required />
            <span className="ad-hint">S’il n’a pas encore de compte, il devient admin dès qu’il s’inscrit sur le site avec cette adresse.</span>
          </div>
          <button className="ad-btn ad-btn-primary ad-btn-block" disabled={busy || !email.includes("@")}><Ic.plus size={16} /> Ajouter</button>
        </form>
      </section>
    </div>
  );
}
