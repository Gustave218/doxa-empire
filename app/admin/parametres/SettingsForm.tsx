"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toKes } from "@/lib/catalog";
import { api, useUi } from "../ui";

type S = { usdKesRate: string; deliveryUsd: string; freeDeliveryFromUsd: string; bundleDiscountPct: string; whatsapp: string };

export function SettingsForm({ initial, mail }: { initial: S; mail: boolean }) {
  const router = useRouter();
  const { toast } = useUi();
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof S, v: string) => setS((x) => ({ ...x, [k]: v }));
  const num = (v: string) => v.replace(/[^\d.,]/g, "");
  const rate = Number(s.usdKesRate.replace(",", ".")) || 0;
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api("/api/admin/settings", "PUT", s); setSaved(s); toast("Paramètres enregistrés"); router.refresh(); }
    catch (err) { toast((err as Error).message, true); }
    setBusy(false);
  }

  return (
    <form onSubmit={save}>
      <div className="ad-cols ad-cols-2">
        <section className="ad-card">
          <p className="ad-section-title">Prix et devise</p>
          <p className="ad-section-sub">Les prix sont saisis en USD ; les visiteurs peuvent aussi voir les prix en shillings.</p>
          <div className="ad-field">
            <label className="ad-label" htmlFor="s-rate">Taux de change : 1 USD = … KES</label>
            <input id="s-rate" className="ad-input" inputMode="decimal" value={s.usdKesRate} onChange={(e) => set("usdKesRate", num(e.target.value))} />
            <span className="ad-hint">{rate ? `Exemple : un produit à $45 s’affiche ${toKes(45, rate).toLocaleString("fr-FR")} KES (arrondi).` : "Indiquez le taux."}</span>
          </div>
          <div className="ad-field">
            <label className="ad-label" htmlFor="s-bundle">Réduction du pack « tous les cours »</label>
            <div className="ad-prefix"><span>%</span><input id="s-bundle" className="ad-input" inputMode="numeric" value={s.bundleDiscountPct} onChange={(e) => set("bundleDiscountPct", e.target.value.replace(/\D/g, ""))} /></div>
            <span className="ad-hint">Remise appliquée quand on achète tous les cours vidéo ensemble (page Coaching).</span>
          </div>
        </section>
        <section className="ad-card">
          <p className="ad-section-title">Livraison</p>
          <p className="ad-section-sub">Pour les articles de la boutique (les cours et ebooks n’ont pas de livraison).</p>
          <div className="ad-field">
            <label className="ad-label" htmlFor="s-del">Frais de livraison</label>
            <div className="ad-prefix"><span>USD</span><input id="s-del" className="ad-input" inputMode="decimal" value={s.deliveryUsd} onChange={(e) => set("deliveryUsd", num(e.target.value))} /></div>
            <span className="ad-hint">{rate ? `≈ ${toKes(Number(s.deliveryUsd.replace(",", ".")) || 0, rate).toLocaleString("fr-FR")} KES` : ""}</span>
          </div>
          <div className="ad-field">
            <label className="ad-label" htmlFor="s-free">Livraison offerte à partir de</label>
            <div className="ad-prefix"><span>USD</span><input id="s-free" className="ad-input" inputMode="decimal" value={s.freeDeliveryFromUsd} onChange={(e) => set("freeDeliveryFromUsd", num(e.target.value))} /></div>
            <span className="ad-hint">0 = jamais offerte.</span>
          </div>
        </section>
        <section className="ad-card">
          <p className="ad-section-title">WhatsApp</p>
          <p className="ad-section-sub">Numéro qui reçoit les commandes « Payer manuellement » et les messages du bouton vert.</p>
          <div className="ad-field">
            <label className="ad-label" htmlFor="s-wa">Numéro WhatsApp</label>
            <input id="s-wa" className="ad-input" inputMode="tel" value={s.whatsapp} onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d+ ]/g, ""))} />
            <span className="ad-hint">Indicatif pays sans le +, ex. 254707898058.</span>
          </div>
          <a className="ad-link ad-small" href={`https://wa.me/${s.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">Tester le numéro ↗</a>
        </section>
        <section className="ad-card">
          <p className="ad-section-title">Emails</p>
          <p className="ad-section-sub">Utilisés pour « Mot de passe oublié ».</p>
          <p className="ad-small">{mail
            ? <span className="ad-badge on">Envoi d’emails actif</span>
            : <><span className="ad-badge pending">Non configuré</span> <span className="ad-muted">Ajoutez les réglages SMTP au fichier .env du serveur. En attendant, générez les liens depuis la page Clients et envoyez-les sur WhatsApp.</span></>}</p>
        </section>
      </div>
      <div className="ad-savebar">
        <span className="msg">{dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</span>
        <button type="button" className="ad-btn" onClick={() => setS(saved)} disabled={!dirty || busy}>Annuler</button>
        <button className="ad-btn ad-btn-accent" disabled={!dirty || busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
      </div>
    </form>
  );
}
