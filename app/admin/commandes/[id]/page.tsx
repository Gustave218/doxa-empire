import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPage } from "@/lib/server/admin";
import { one } from "@/lib/server/db";
import { getOrder } from "@/lib/server/orders";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { money, productHref } from "@/lib/catalog";
import { PageHead } from "../../PageHead";
import { fmtDate, waTo } from "../../lib";
import { Ic } from "../../icons";
import { OrderActions } from "./OrderActions";

export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!/^DX[0-9A-Z]{4,16}$/.test(id)) notFound();
  const o = await getOrder(id);
  if (!o) notFound();
  const status = o.status as OrderStatus;
  const account = o.user_id ? await one<{ email: string; name: string }>("SELECT email, name FROM users WHERE id = $1", [o.user_id]) : null;
  const c = o.customer ?? {};
  const physical = o.items.some((i) => i.type === "physical");
  const digital = o.items.some((i) => i.type !== "physical" || i.includes?.length);
  const first = (c.name || "").split(" ")[0];
  const wa = (text: string) => waTo(c.phone, text);
  const total = money(Number(o.total), o.currency);
  const msgHello = `Bonjour ${first}, ici Doxa Empire au sujet de votre commande ${o.id} (${total}).`;
  const msgFor: Record<OrderStatus, string> = {
    pending: msgHello,
    paid: `Bonjour ${first}, ici Doxa Empire. Nous avons bien reçu votre paiement pour la commande ${o.id}. Merci !${digital ? " Vos cours / ebooks sont disponibles dans « Mes commandes » sur le site." : ""}${physical ? " Nous préparons votre commande et vous contactons pour la livraison." : ""}`,
    shipped: `Bonjour ${first}, votre commande Doxa Empire ${o.id} est en route. Nous vous appelons pour la remise.`,
    delivered: `Bonjour ${first}, votre commande Doxa Empire ${o.id} est livrée. Merci pour votre confiance !`,
    cancelled: `Bonjour ${first}, votre commande Doxa Empire ${o.id} a été annulée. N’hésitez pas à nous écrire pour toute question.`,
  };
  return (
    <>
      <PageHead title={`Commande ${o.id}`} back={{ href: "/admin/commandes", label: "Commandes" }}
        sub={<>Passée le {fmtDate(o.created_at, true)} · <span className={`ad-badge ${status}`}>{STATUS_LABEL[status]}</span>{(o.admin_note ?? "").startsWith("Annulée par le client") ? " · annulée par le client" : ""}</>} />
      <div className="ad-cols ad-cols-main">
        <div>
          <section className="ad-card">
            <div className="ad-card-head"><h2>Articles</h2></div>
            <ul className="ad-list">
              {o.items.map((i, n) => (
                <li key={n}>
                  <span className="grow">
                    <Link className="t" href={productHref({ slug: i.slug, type: i.type as "physical" })} target="_blank">{i.name}</Link>
                    <span className="s">
                      {i.type === "physical" ? "Article" : i.type === "video" ? "Cours vidéo" : i.type === "ebook" ? "Ebook" : "Pack"}
                      {i.size ? ` · Taille ${i.size}` : ""}{i.colour ? ` · ${i.colour}` : ""}{i.includes?.length ? ` · ${i.includes.length} cours inclus` : ""}
                    </span>
                  </span>
                  <span className="r">{i.qty} × {money(i.unit, o.currency)}<br /><strong>{money(i.unit * i.qty, o.currency)}</strong></span>
                </li>
              ))}
            </ul>
            <hr className="ad-sep" />
            <div className="ad-total-row"><span>Sous-total</span><span>{money(Number(o.subtotal), o.currency)}</span></div>
            {physical && <div className="ad-total-row"><span>Livraison</span><span>{o.delivery === null ? "À confirmer avec le client" : Number(o.delivery) === 0 ? "Offerte" : money(Number(o.delivery), o.currency)}</span></div>}
            <div className="ad-total-row big"><span>Total</span><span>{money(Number(o.total), o.currency)}</span></div>
            {o.currency !== "USD" && <p className="ad-hint" style={{ textAlign: "right" }}>≈ ${Number(o.total_usd).toFixed(2)} USD</p>}
          </section>

          <section className="ad-card">
            <div className="ad-card-head"><h2>Client</h2></div>
            <dl className="ad-dl">
              <dt>Nom</dt><dd>{c.name || "—"}</dd>
              <dt>Téléphone</dt><dd>{c.phone || "—"}</dd>
              <dt>Email</dt><dd>{c.email ? <a className="ad-link" href={`mailto:${c.email}`}>{c.email}</a> : "—"}</dd>
              {physical && <><dt>Adresse</dt><dd>{c.address || "—"}</dd></>}
              {c.notes && <><dt>Instructions</dt><dd>{c.notes}</dd></>}
              <dt>Compte</dt><dd>{account ? `${account.email}` : "Commande sans compte"}</dd>
            </dl>
            <div className="ad-steps" style={{ marginTop: 14 }}>
              {wa(msgHello) && <a className="ad-btn ad-btn-wa" href={wa(msgHello)!} target="_blank" rel="noreferrer"><Ic.chat size={16} /> Écrire sur WhatsApp</a>}
              {c.phone && <a className="ad-btn" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>Appeler</a>}
            </div>
          </section>
        </div>
        <aside>
          <OrderActions status={status} note={o.admin_note ?? ""} accountEmail={account?.email ?? ""} customerEmail={c.email ?? ""} waNow={wa(msgFor[status])}
            ctx={{ id: o.id, total, customer: c.name ?? "", physical, digital }} />
          <section className="ad-card">
            <div className="ad-card-head"><h2>Historique</h2></div>
            <dl className="ad-dl">
              <dt>Créée</dt><dd>{fmtDate(o.created_at, true)}</dd>
              {o.paid_at && <><dt>Payée</dt><dd>{fmtDate(o.paid_at, true)}</dd></>}
              <dt>Mise à jour</dt><dd>{fmtDate(o.updated_at, true)}</dd>
              {physical && <><dt>Stock</dt><dd>{o.stock_taken ? "Retiré du stock" : "Pas encore retiré"}</dd></>}
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
