"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrderStatus } from "@/lib/orders";
import { api, useUi } from "../../ui";
import { Ic } from "../../icons";
import { useOrderStatus, type OrderCtx } from "../useOrderStatus";

const NEXT: Record<OrderStatus, { to: OrderStatus; label: string; primary?: boolean }[]> = {
  pending: [{ to: "paid", label: "Confirmer le paiement", primary: true }, { to: "cancelled", label: "Annuler la commande" }],
  paid: [{ to: "shipped", label: "Marquer expédiée", primary: true }, { to: "delivered", label: "Marquer livrée" }, { to: "pending", label: "Remettre en attente" }, { to: "cancelled", label: "Annuler" }],
  shipped: [{ to: "delivered", label: "Marquer livrée", primary: true }, { to: "paid", label: "Revenir à « Payée »" }, { to: "cancelled", label: "Annuler" }],
  delivered: [{ to: "shipped", label: "Revenir à « Expédiée »" }],
  cancelled: [{ to: "pending", label: "Réactiver (en attente)" }],
};

export function OrderActions({ ctx, status, note, accountEmail, customerEmail, waNow }: {
  ctx: OrderCtx; status: OrderStatus; note: string; accountEmail: string; customerEmail: string; waNow: string | null;
}) {
  const router = useRouter();
  const { toast } = useUi();
  const { change, busy: changing } = useOrderStatus();
  const [saving, setSaving] = useState(false);
  const busy = saving || changing;
  const setBusy = setSaving;
  const [text, setText] = useState(note);
  const [email, setEmail] = useState(accountEmail || customerEmail);
  const id = ctx.id;
  const digital = ctx.digital;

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
            <button key={n.to} className={`ad-btn ad-btn-block ${n.primary ? (n.to === "paid" || n.to === "delivered" ? "ad-btn-ok" : "ad-btn-accent") : n.to === "cancelled" ? "ad-btn-danger" : ""}`} disabled={busy} onClick={() => change(ctx, n.to)}>{n.to === "paid" && <Ic.check size={16} />}{n.label}</button>
          ))}
          {status !== "pending" && waNow && (
            <a className="ad-btn ad-btn-wa ad-btn-block" href={waNow} target="_blank" rel="noreferrer"><Ic.chat size={16} /> Prévenir le client sur WhatsApp</a>
          )}
          <p className="ad-hint">Le client voit ce statut dans « Mes commandes » sur le site.</p>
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
