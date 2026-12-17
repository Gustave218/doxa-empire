"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useCatalog } from "@/components/CatalogProvider";
import { useLibrary } from "@/components/useLibrary";
import { money, productHref, type Currency } from "@/lib/catalog";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { waLink } from "@/lib/contact";
import { PlayIcon, BookIcon, BagIcon, CheckIcon, ChatIcon } from "@/components/Icons";

type Item = { slug: string; name: string; type: string; qty: number; unit: number; size?: string; colour?: string; includes?: string[] };
type Order = {
  id: string; status: OrderStatus; currency: Currency; subtotal: number; total: number; delivery: number | null;
  created_at: string; paid_at: string | null; updated_at: string; cancelledByCustomer: boolean; items: Item[];
};

const date = (d: string, time = false) =>
  new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "Africa/Nairobi" });

/** The steps of an order, and how far it has gone. */
function stepsOf(o: Order) {
  const physical = o.items.some((i) => i.type === "physical");
  const steps = physical
    ? ["Commande envoyée", "Paiement confirmé", "Expédiée", "Livrée"]
    : ["Commande envoyée", "Paiement confirmé", "Accès débloqué"];
  const reached = { pending: 0, paid: physical ? 1 : 2, shipped: 2, delivered: physical ? 3 : 2, cancelled: -1 }[o.status];
  return { steps, reached, physical };
}

function OrderCard({ o, whatsapp, onCancelled }: { o: Order; whatsapp: string; onCancelled: () => void }) {
  const { steps, reached, physical } = stepsOf(o);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = money(o.total, o.currency);
  const payMsg = `Bonjour Doxa Empire, je souhaite payer ma commande ${o.id} (${total}) :\n${o.items.map((i) => `- ${i.name}${i.size ? ` · Taille ${i.size}` : ""}${i.qty > 1 ? ` × ${i.qty}` : ""}`).join("\n")}`;
  const helpMsg = `Bonjour Doxa Empire, j’ai une question sur ma commande ${o.id}.`;

  async function cancel() {
    setBusy(true); setError("");
    try {
      const r = await fetch(`/api/orders/${o.id}/cancel`, { method: "POST", credentials: "same-origin" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Annulation impossible. Réessayez.");
      onCancelled();
    } catch (e) { setError((e as Error).message); }
    setBusy(false); setAsking(false);
  }

  const note: Record<OrderStatus, string> = {
    pending: "Nous attendons votre paiement sur WhatsApp. Dès qu’il est confirmé, votre commande passe à l’étape suivante.",
    paid: physical ? `Paiement confirmé le ${date(o.paid_at ?? o.updated_at)}. Nous préparons votre commande.` : "Paiement confirmé : vos cours et ebooks sont disponibles ci-dessus.",
    shipped: "Votre commande est en route. Nous vous contactons pour la remise.",
    delivered: physical ? "Commande livrée. Merci pour votre achat !" : "Paiement confirmé : vos cours et ebooks sont disponibles ci-dessus.",
    cancelled: o.cancelledByCustomer ? "Vous avez annulé cette commande." : "Cette commande a été annulée.",
  };

  return (
    <li className={`order-card ${o.status}`}>
      <div className="row-between order-head">
        <div>
          <strong>Commande {o.id}</strong>
          <p className="small muted">{date(o.created_at, true)}</p>
        </div>
        <div className="order-head-right">
          <span className="order-amount">{total}</span>
          <span className={`order-status ${o.status}`}>{STATUS_LABEL[o.status]}</span>
        </div>
      </div>

      {o.status !== "cancelled" ? (
        <ol className="track" aria-label="Suivi de la commande">
          {steps.map((s, i) => (
            <li key={s} className={i < reached ? "done" : i === reached ? "now" : ""} aria-current={i === reached ? "step" : undefined}>
              <span className="dot">{i <= reached ? <CheckIcon size={12} /> : null}</span>
              <span className="lbl">{s}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <p className={`order-note ${o.status}`}>{note[o.status]}</p>

      <ul className="order-items">
        {o.items.map((i, n) => (
          <li key={n}>
            <span>
              {i.type === "bundle" ? i.name : <Link href={productHref({ slug: i.slug, type: i.type as "physical" })}>{i.name}</Link>}
              <span className="muted">{i.size ? ` · Taille ${i.size}` : ""}{i.colour ? ` · ${i.colour}` : ""}{i.qty > 1 ? ` × ${i.qty}` : ""}</span>
            </span>
            <span className="price-cell">{money(i.unit * i.qty, o.currency)}</span>
          </li>
        ))}
        {physical && (
          <li className="muted"><span>Livraison</span><span className="price-cell">{o.delivery === null ? "à confirmer" : o.delivery === 0 ? "offerte" : money(o.delivery, o.currency)}</span></li>
        )}
      </ul>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="order-actions">
        {o.status === "pending" && !asking && (
          <>
            <a className="btn btn-sm wa-pay-btn" href={waLink(payMsg, whatsapp)} target="_blank" rel="noreferrer"><ChatIcon size={15} /> Payer sur WhatsApp</a>
            <button className="btn btn-sm btn-outline" onClick={() => setAsking(true)}>Annuler la commande</button>
          </>
        )}
        {asking && (
          <div className="cancel-ask" role="alertdialog" aria-label="Confirmer l’annulation">
            <p className="small">Annuler la commande {o.id} ? Si vous avez déjà envoyé le paiement, écrivez-nous plutôt sur WhatsApp.</p>
            <div className="row-actions">
              <button className="btn btn-sm btn-danger" onClick={cancel} disabled={busy}>{busy ? "Annulation…" : "Oui, annuler"}</button>
              <button className="btn btn-sm btn-outline" onClick={() => setAsking(false)} disabled={busy}>Non, garder</button>
            </div>
          </div>
        )}
        {o.status !== "pending" && (
          <a className="link small" href={waLink(helpMsg, whatsapp)} target="_blank" rel="noreferrer"><ChatIcon size={14} /> Une question ? Écrivez-nous</a>
        )}
      </div>
    </li>
  );
}

export default function CommandesPage() {
  const { user } = useAuth();
  const { bySlug, settings } = useCatalog();
  const lib = useLibrary();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetch("/api/orders/mine", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json()).then((j) => { setOrders(j.orders ?? []); setFailed(false); })
      .catch(() => { setFailed(true); setOrders((o) => o ?? []); });
  }, []);

  useEffect(() => {
    if (!user) { router.replace("/connexion?next=/commandes"); return; }
    load();
    // the status may change while the page is open (payment confirmed, shipped…)
    const onFocus = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [user, router, load]);

  if (!user || !orders) return <div className="wrap section-sm" />;

  const owned = Array.from(lib.slugs).map((s) => bySlug(s)).filter((p) => p && p.type !== "physical");
  const pendingDigital = orders.some((o) => o.status === "pending" && o.items.some((i) => i.type !== "physical"));

  return (
    <div className="wrap section-sm orders">
      <h1 className="serif h1">Mes commandes et abonnements</h1>

      <section>
        <h2 className="serif h3">Mes cours et ebooks</h2>
        {owned.length ? (
          <ul className="owned">
            {owned.map((p) => p && (
              <li key={p.slug}>
                <span className="owned-ico">{p.type === "video" ? <PlayIcon size={18} /> : <BookIcon size={18} />}</span>
                <span className="owned-name"><strong>{p.name}</strong><small>{p.type === "video" ? "Cours vidéo · accès à vie" : "Ebook · PDF"}</small></span>
                {p.type === "video"
                  ? <Link href={`/coaching#${p.slug}`} className="btn btn-sm">Regarder</Link>
                  : <a href={`/api/files/ebook/${p.slug}`} className="btn btn-sm">Télécharger</a>}
              </li>
            ))}
          </ul>
        ) : pendingDigital ? (
          <p className="muted">Vos cours et ebooks apparaîtront ici dès que votre paiement sera confirmé.</p>
        ) : (
          <p className="muted">Aucun cours ni ebook pour le moment. <Link href="/coaching" className="link">Voir les cours</Link> ou <Link href="/ebooks" className="link">les ebooks</Link>.</p>
        )}
      </section>

      <section>
        <h2 className="serif h3">Suivi de mes commandes</h2>
        {failed && <p className="error">Impossible de charger vos commandes. Réessayez plus tard.</p>}
        {orders.length ? (
          <ul className="order-list">
            {orders.map((o) => <OrderCard key={o.id} o={o} whatsapp={settings.whatsapp} onCancelled={load} />)}
          </ul>
        ) : !failed && (
          <div className="empty"><BagIcon size={40} /><p className="muted">Vous n’avez pas encore passé de commande.</p><Link href="/shop" className="btn">Aller à la boutique</Link></div>
        )}
      </section>
    </div>
  );
}
