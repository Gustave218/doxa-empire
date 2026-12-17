import Link from "next/link";
import { adminPage } from "@/lib/server/admin";
import { one, q } from "@/lib/server/db";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { money, type Currency } from "@/lib/catalog";
import { Ic } from "./icons";
import { PageHead } from "./PageHead";
import { fmtDate, usd } from "./lib";

export const dynamic = "force-dynamic";

const TZ = "Africa/Nairobi";
const compact = (n: number) => (n >= 10000 ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k` : n.toLocaleString("fr-FR"));
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

export default async function Overview() {
  const admin = await adminPage();
  const [k, days, recent, users, best, low] = await Promise.all([
    one<{ users: number; users7: number; pending: number; paid: number; revenue: string; month: string; prevMonth: string; live: number; hidden: number; enq: number }>(
      `SELECT (SELECT count(*) FROM users)::int AS users,
              (SELECT count(*) FROM users WHERE created_at > now() - interval '7 days')::int AS users7,
              (SELECT count(*) FROM orders WHERE status = 'pending')::int AS pending,
              (SELECT count(*) FROM orders WHERE status IN ('paid','shipped','delivered'))::int AS paid,
              (SELECT COALESCE(sum(total_usd), 0) FROM orders WHERE status IN ('paid','shipped','delivered'))::text AS revenue,
              (SELECT COALESCE(sum(total_usd), 0) FROM orders WHERE status IN ('paid','shipped','delivered')
                  AND date_trunc('month', paid_at AT TIME ZONE '${TZ}') = date_trunc('month', now() AT TIME ZONE '${TZ}'))::text AS month,
              (SELECT COALESCE(sum(total_usd), 0) FROM orders WHERE status IN ('paid','shipped','delivered')
                  AND date_trunc('month', paid_at AT TIME ZONE '${TZ}') = date_trunc('month', (now() AT TIME ZONE '${TZ}') - interval '1 month'))::text AS "prevMonth",
              (SELECT count(*) FROM products WHERE active)::int AS live,
              (SELECT count(*) FROM products WHERE NOT active)::int AS hidden,
              (SELECT count(*) FROM enquiries WHERE status = 'new')::int AS enq`),
    q<{ day: string; usd: string; n: number }>(
      `SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(sum(o.total_usd), 0)::text AS usd, count(o.id)::int AS n
         FROM generate_series((now() AT TIME ZONE '${TZ}')::date - 13, (now() AT TIME ZONE '${TZ}')::date, interval '1 day') d
         LEFT JOIN orders o ON o.status IN ('paid','shipped','delivered') AND (o.paid_at AT TIME ZONE '${TZ}')::date = d::date
        GROUP BY d ORDER BY d`),
    q<{ id: string; status: OrderStatus; currency: Currency; total: string; created_at: string; customer: { name?: string }; n: number }>(
      `SELECT id, status, currency, total, created_at, customer, jsonb_array_length(items)::int AS n FROM orders ORDER BY created_at DESC LIMIT 6`),
    q<{ id: string; name: string; email: string; created_at: string }>("SELECT id, name, email, created_at FROM users ORDER BY created_at DESC LIMIT 5"),
    q<{ slug: string; name: string; qty: number; usd: string }>(
      `SELECT i->>'slug' AS slug, max(i->>'name') AS name, sum((i->>'qty')::int)::int AS qty, sum((i->>'unit_usd')::numeric * (i->>'qty')::int)::text AS usd
         FROM orders o, jsonb_array_elements(o.items) i
        WHERE o.status IN ('paid','shipped','delivered') GROUP BY 1 ORDER BY qty DESC, usd DESC LIMIT 5`),
    q<{ id: string; name: string; left: number; images: string[] }>(
      `SELECT id, name, images, left_ AS left FROM (
         SELECT id, name, images, CASE WHEN jsonb_array_length(sizes) > 0
                  THEN (SELECT sum((e->>'stock')::int) FROM jsonb_array_elements(sizes) e) ELSE stock END AS left_
           FROM products WHERE type = 'physical' AND active) t
        WHERE left_ IS NOT NULL AND left_ <= 3 ORDER BY left_ LIMIT 6`),
  ]);
  const s = k!;
  const values = days.map((d) => Number(d.usd));
  const max = Math.max(...values, 0);
  const top = max > 0 ? Math.ceil(max / (max >= 100 ? 50 : 10)) * (max >= 100 ? 50 : 10) : 10;
  const total14 = values.reduce((a, b) => a + b, 0);
  const month = Number(s.month), prev = Number(s.prevMonth);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TZ }).format(new Date()));

  return (
    <>
      <PageHead title={`${hour >= 5 && hour < 18 ? "Bonjour" : "Bonsoir"}${admin.name ? `, ${admin.name.split(" ")[0]}` : ""}`} sub="Voici ce qui se passe sur Doxa Empire.">
        <Link href="/admin/produits/nouveau" className="ad-btn ad-btn-accent"><Ic.plus size={16} /> Ajouter un produit</Link>
      </PageHead>

      <div className="ad-kpis">
        <Link href="/admin/clients" className="ad-kpi">
          <span className="ad-kpi-label">Clients inscrits</span>
          <span className="ad-kpi-value">{compact(s.users)}</span>
          <span className={`ad-kpi-sub ${s.users7 ? "up" : ""}`}>{s.users7 ? `+${s.users7} cette semaine` : "Aucun nouveau cette semaine"}</span>
        </Link>
        <Link href="/admin/commandes?statut=pending" className={`ad-kpi ${s.pending ? "alert" : ""}`}>
          <span className="ad-kpi-label">Commandes à confirmer</span>
          <span className="ad-kpi-value">{s.pending}</span>
          <span className="ad-kpi-sub">{s.pending ? "Paiement WhatsApp à vérifier" : "Tout est à jour"}</span>
        </Link>
        <div className="ad-kpi">
          <span className="ad-kpi-label">Ventes ce mois</span>
          <span className="ad-kpi-value">{usd(month)}</span>
          <span className={`ad-kpi-sub ${month > prev ? "up" : ""}`}>{prev ? `${usd(prev)} le mois dernier` : `${s.paid} commande${s.paid > 1 ? "s" : ""} payée${s.paid > 1 ? "s" : ""} au total`}</span>
        </div>
        <Link href="/admin/produits" className="ad-kpi">
          <span className="ad-kpi-label">Produits en ligne</span>
          <span className="ad-kpi-value">{s.live}</span>
          <span className="ad-kpi-sub">{s.hidden ? `${s.hidden} masqué${s.hidden > 1 ? "s" : ""}` : "Aucun produit masqué"}</span>
        </Link>
      </div>

      <div className="ad-cols ad-cols-2">
        <section className="ad-card">
          <div className="ad-card-head">
            <h2>Ventes confirmées · 14 jours</h2>
            <span className="ad-small ad-muted">{usd(total14)} · total {usd(s.revenue)}</span>
          </div>
          <div className="ad-chart" aria-hidden>
            <div className="ad-chart-y"><span>{usd(top)}</span><span>{usd(top / 2)}</span><span>$0</span></div>
            <div className="ad-chart-plot">
              {days.map((d) => {
                const v = Number(d.usd);
                return (
                  <div key={d.day} className={`ad-bar ${v ? "" : "zero"}`} tabIndex={0}
                    data-tip={`${usd(v)}\n${dayLabel(d.day)} · ${d.n} cmd`}>
                    <span style={{ height: `${(v / top) * 100}%` }} />
                  </div>
                );
              })}
            </div>
            <div className="ad-chart-x"><span>{dayLabel(days[0].day)}</span><span>{dayLabel(days[7].day)}</span><span>{dayLabel(days[13].day)}</span></div>
          </div>
          <table className="sr-only">
            <caption>Ventes confirmées par jour (USD)</caption>
            <thead><tr><th>Jour</th><th>Ventes</th><th>Commandes</th></tr></thead>
            <tbody>{days.map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td>{usd(d.usd)}</td><td>{d.n}</td></tr>)}</tbody>
          </table>
          <p className="ad-hint" style={{ marginTop: 10 }}>Une vente compte ici quand vous passez la commande en « Payée ».</p>
        </section>

        <section className="ad-card">
          <div className="ad-card-head"><h2>Dernières commandes</h2><Link href="/admin/commandes">Tout voir</Link></div>
          {recent.length ? (
            <ul className="ad-list">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/commandes/${o.id}`} className="grow">
                    <span className="t">{o.customer?.name || "Client"} · {o.id}</span>
                    <span className="s">{fmtDate(o.created_at, true)} · {o.n} article{o.n > 1 ? "s" : ""}</span>
                  </Link>
                  <span className="r">
                    <strong>{money(Number(o.total), o.currency)}</strong><br />
                    <span className={`ad-badge ${o.status}`}>{STATUS_LABEL[o.status]}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="ad-empty">Pas encore de commande. Elles apparaîtront ici dès qu’un client cliquera sur « Payer manuellement ».</p>}
        </section>

        <section className="ad-card">
          <div className="ad-card-head"><h2>Meilleures ventes</h2><span className="ad-small ad-muted">commandes payées</span></div>
          {best.length ? (
            <ul className="ad-list">
              {best.map((b, i) => (
                <li key={b.slug}>
                  <span className="ad-badge plain">{i + 1}</span>
                  <span className="grow"><span className="t">{b.name}</span><span className="s">{b.qty} vendu{b.qty > 1 ? "s" : ""}</span></span>
                  <span className="r"><strong>{usd(b.usd)}</strong></span>
                </li>
              ))}
            </ul>
          ) : <p className="ad-empty">Les produits les plus vendus s’afficheront après vos premières ventes confirmées.</p>}
        </section>

        <section className="ad-card">
          <div className="ad-card-head"><h2>À surveiller</h2></div>
          <ul className="ad-list">
            {s.enq > 0 && (
              <li><Ic.plane /><Link href="/admin/demandes" className="grow"><span className="t">{s.enq} nouvelle{s.enq > 1 ? "s" : ""} demande{s.enq > 1 ? "s" : ""} voyage</span><span className="s">Étudiants et visiteurs à recontacter</span></Link></li>
            )}
            {low.map((p) => (
              <li key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] ? <img className="ad-thumb" src={p.images[0]} alt="" style={{ width: 40, height: 40 }} /> : <Ic.box />}
                <Link href={`/admin/produits/${p.id}`} className="grow"><span className="t">{p.name}</span><span className="s">Stock faible</span></Link>
                <span className={`ad-badge ${p.left === 0 ? "low" : "pending"}`}>{p.left === 0 ? "Épuisé" : `${p.left} restant${p.left > 1 ? "s" : ""}`}</span>
              </li>
            ))}
            {!low.length && !s.enq && <li className="ad-muted">Rien d’urgent : stock correct et aucune demande en attente.</li>}
          </ul>
          <hr className="ad-sep" />
          <p className="ad-small ad-muted" style={{ marginBottom: 8 }}>Nouveaux clients</p>
          <ul className="ad-list">
            {users.map((u) => (
              <li key={u.id}><span className="grow"><span className="t">{u.name || u.email}</span><span className="s">{u.email}</span></span><span className="r ad-small ad-muted">{fmtDate(u.created_at)}</span></li>
            ))}
            {!users.length && <li className="ad-muted">Aucun compte client pour le moment.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}
