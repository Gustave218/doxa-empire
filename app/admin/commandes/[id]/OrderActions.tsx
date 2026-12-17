"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrderStatus } from "@/lib/orders";
import { api, useUi } from "../../ui";
import { Ic } from "../../icons";

const NEXT: Record<OrderStatus, { to: OrderStatus; label: string; primary?: boolean }[]> = {
  pending: [{ to: "paid", label: "Paiement reçu", primary: true }, { to: "cancelled", label: "Annuler la commande" }],
  paid: [{ to: "shipped", label: "Marquer expédiée", primary: true }, { to: "delivered", label: "Marquer livrée" }, { to: "pending", label: "Remettre en attente" }, { to: "cancelled", label: "Annuler" }],
  shipped: [{ to: "delivered", label: "Marquer livrée", primary: true }, { to: "paid", label: "Revenir à « Payée »" }, { to: "cancelled", label: "Annuler" }],
  delivered: [{ to: "shipped", label: "Revenir à « Expédiée »" }],
  cancelled: [{ to: "pending", label: "Réactiver (en attente)" }],
};

export function OrderActions({ id, status, note, accountEmail, customerEmail, digital, waPaid }: {
  id: string; status: OrderStatus; note: string; accountEmail: string; customerEmail: string; digital: boolean; waPaid: string | null;
}) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState(note);
  const [email, setEmail] = useState(accountEmail || customerEmail);

  async function change(to: OrderStatus) {
    if (to === "cancelled" && !(await confirm({ title: "Annuler cette commande ?", text: "Le stock retiré sera remis en vente et les contenus numériques ne seront plus accessibles.", ok: "Annuler la commande", danger: true }))) return;
    setBusy(true);
    try {
      await api(`/api/admin/orders/${id}`, "PATCH", { status: to });
      toast(to === "paid" ? "Paiement confirmé" : "Statut mis à jour");
      router.refresh();
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  async function saveNote() {
    setBusy(true);
    try { await api(`/api/admin/orders/${id}`, "PATCH", { admin_note: text }); toast("Note enregistrée"); router.refresh(); }
    catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  async function link() {
    setBusy(true);
    try { await api(`/api/admin/orders/${id}`, "PATCH", { link_email: email }); toast(email ? "Commande liée au compte" : "Lien retiré"); router.refresh(); }
    catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }

  return (
    <>
      <section className="ad-card">
        <div className="ad-card-head"><h2>Statut</h2></div>
        {status === "pending" && <p className="ad-hint" style={{ marginBottom: 12 }}>Vérifiez sur WhatsApp / M-Pesa que le client a payé, puis confirmez.{digital ? " Le cours ou l’ebook se débloque alors dans son compte." : ""}</p>}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {NEXT[status].map((n) => (
            <button key={n.to} className={`ad-btn ad-btn-block ${n.primary ? "ad-btn-accent" : n.to === "cancelled" ? "ad-btn-danger" : ""}`} disabled={busy} onClick={() => change(n.to)}>{n.label}</button>
          ))}
          {status !== "pending" && status !== "cancelled" && waPaid && (
            <a className="ad-btn ad-btn-wa ad-btn-block" href={waPaid} target="_blank" rel="noreferrer"><Ic.chat size={16} /> Prévenir le client</a>
          )}
        </div>
      </section>
      {digital && (
        <section className="ad-card">
          <div className="ad-card-head"><h2>Compte du client</h2></div>
          <p className="ad-hint" style={{ marginBottom: 10 }}>{accountEmail ? `Les contenus achetés sont dans le compte ${accountEmail}.` : "Pour débloquer le cours / l’ebook, liez la commande au compte du client (il doit avoir créé un compte avec cet email)."}</p>
          <div className="ad-row">
            <input className="ad-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email du compte" aria-label="Email du compte" />
            <button className="ad-btn" onClick={link} disabled={busy || email === accountEmail}>Lier</button>
          </div>
        </section>
      )}
      <section className="ad-card">
        <div className="ad-card-head"><h2>Note interne</h2></div>
        <textarea className="ad-textarea" style={{ minHeight: 90 }} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Ex. payé par M-Pesa, code QK12…, livraison jeudi" aria-label="Note interne" />
        <button className="ad-btn ad-btn-sm" style={{ marginTop: 8 }} onClick={saveNote} disabled={busy || text === note}>Enregistrer la note</button>
        <p className="ad-hint" style={{ marginTop: 6 }}>Visible seulement par les admins.</p>
      </section>
    </>
  );
}
