"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useCatalog } from "@/components/CatalogProvider";
import { useLibrary } from "@/components/useLibrary";
import { money, type Currency } from "@/lib/catalog";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { PlayIcon, BookIcon, BagIcon } from "@/components/Icons";

type Order = {
  id: string; status: OrderStatus; currency: Currency; total: number; delivery: number | null; created_at: string;
  items: { slug: string; name: string; type: string; qty: number; unit: number; size?: string; colour?: string }[];
};

export default function CommandesPage() {
  const { user } = useAuth();
  const { bySlug } = useCatalog();
  const lib = useLibrary();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) { router.replace("/connexion?next=/commandes"); return; }
    fetch("/api/orders/mine", { credentials: "same-origin" })
      .then((r) => r.json()).then((j) => setOrders(j.orders ?? []))
      .catch(() => { setFailed(true); setOrders([]); });
  }, [user, router]);

  if (!user || !orders) return <div className="wrap section-sm" />;

  const owned = Array.from(lib.slugs).map((s) => bySlug(s)).filter((p) => p && p.type !== "physical");
  const pendingDigital = orders.some((o) => o.status === "pending" && o.items.some((i) => i.type !== "physical"));
  const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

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
        <h2 className="serif h3">Historique des commandes</h2>
        {failed && <p className="error">Impossible de charger vos commandes. Réessayez plus tard.</p>}
        {orders.length ? (
          <ul className="order-list">
            {orders.map((o) => (
              <li key={o.id}>
                <div className="row-between"><strong>Commande {o.id}</strong><span className="order-amount">{money(o.total, o.currency)}</span></div>
                <p className="small muted">{date(o.created_at)} · {o.items.map((i) => `${i.name}${i.qty > 1 ? ` × ${i.qty}` : ""}`).join(", ")}</p>
                <span className={`order-status ${o.status !== "pending" && o.status !== "cancelled" ? "ok" : ""}`}>
                  {STATUS_LABEL[o.status] ?? o.status}{o.status === "pending" ? " · via WhatsApp" : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : !failed && (
          <div className="empty"><BagIcon size={40} /><p className="muted">Vous n’avez pas encore passé de commande.</p><Link href="/shop" className="btn">Aller à la boutique</Link></div>
        )}
      </section>
    </div>
  );
}
