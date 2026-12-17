"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useUi } from "../ui";
import { Ic } from "../icons";
import { waTo } from "../lib";

export function ClientActions({ id, name, phone, isAdmin }: { id: string; name: string; phone: string | null; isAdmin: boolean }) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<{ link: string; emailed: boolean } | null>(null);

  async function makeReset() {
    setBusy(true);
    try { setReset(await api<{ link: string; emailed: boolean }>(`/api/admin/users/${id}`, "POST", { action: "reset" })); }
    catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  async function makeAdmin() {
    if (!(await confirm({ title: `Donner l’accès admin à ${name || "ce client"} ?`, text: "Il pourra gérer les produits, les commandes, les clients et les paramètres.", ok: "Donner l’accès" }))) return;
    setBusy(true);
    try { await api(`/api/admin/users/${id}`, "POST", { action: "make-admin" }); toast("Accès admin donné"); router.refresh(); }
    catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  const wa = phone ? waTo(phone, `Bonjour ${name.split(" ")[0] || ""}, ici Doxa Empire.`) : null;
  const waReset = reset && phone ? waTo(phone, `Bonjour ${name.split(" ")[0] || ""}, voici votre lien pour choisir un nouveau mot de passe sur Doxa Empire (valable 1 heure) : ${reset.link}`) : null;

  return (
    <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginLeft: "auto" }}>
      {wa && <a className="ad-icon-btn" href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><Ic.chat size={16} /></a>}
      <button className="ad-btn ad-btn-sm" onClick={makeReset} disabled={busy}><Ic.key size={15} /> Mot de passe</button>
      {!isAdmin && <button className="ad-btn ad-btn-sm" onClick={makeAdmin} disabled={busy}><Ic.shield size={15} /> Rendre admin</button>}
      {reset && (
        <div className="ad-scrim" onClick={() => setReset(null)}>
          <div className="ad-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Lien pour un nouveau mot de passe</h3>
            <p>{reset.emailed ? "Le lien a aussi été envoyé par email au client. " : ""}Valable 1 heure. Envoyez-le au client : il pourra choisir un nouveau mot de passe.</p>
            <div className="ad-copy">
              <input className="ad-input" readOnly value={reset.link} onFocus={(e) => e.target.select()} aria-label="Lien" />
              <button className="ad-btn" onClick={() => navigator.clipboard?.writeText(reset.link).then(() => toast("Lien copié"), () => toast("Copie impossible : sélectionnez le lien", true))}><Ic.copy size={15} /></button>
            </div>
            <div className="ad-dialog-actions">
              {waReset && <a className="ad-btn ad-btn-wa" href={waReset} target="_blank" rel="noreferrer"><Ic.chat size={16} /> Envoyer sur WhatsApp</a>}
              <button className="ad-btn" onClick={() => setReset(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
