import Link from "next/link";
import { adminPage } from "@/lib/server/admin";
import { one, q } from "@/lib/server/db";
import { Ic } from "../icons";
import { PageHead } from "../PageHead";
import { fmtDate, usd } from "../lib";
import { ClientActions } from "./ClientActions";

export const dynamic = "force-dynamic";
const PER = 40;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await adminPage();
  const sp = await searchParams;
  const needle = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  const [k, rows] = await Promise.all([
    one<{ total: number; d7: number; d30: number; buyers: number }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS d7,
              count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS d30,
              (SELECT count(DISTINCT user_id) FROM orders WHERE user_id IS NOT NULL AND status IN ('paid','shipped','delivered'))::int AS buyers
         FROM users`),
    q<{ id: string; name: string; email: string; phone: string | null; created_at: string; orders: number; spent: string; is_admin: boolean; total_rows: number }>(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at,
              count(o.id)::int AS orders,
              COALESCE(sum(o.total_usd) FILTER (WHERE o.status IN ('paid','shipped','delivered')), 0)::text AS spent,
              EXISTS (SELECT 1 FROM admins a WHERE a.email = u.email) AS is_admin,
              count(*) OVER ()::int AS total_rows
         FROM users u LEFT JOIN orders o ON o.user_id = u.id
        WHERE ($1 = '' OR u.name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' OR u.phone ILIKE '%' || $1 || '%')
        GROUP BY u.id ORDER BY u.created_at DESC LIMIT ${PER} OFFSET $2`, [needle, (page - 1) * PER]),
  ]);
  const s = k!;
  const total = rows[0]?.total_rows ?? 0;
  const pageLink = (p: number) => `/admin/clients?${new URLSearchParams({ ...(needle ? { q: needle } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <>
      <PageHead title="Clients" sub="Toutes les personnes qui ont créé un compte sur le site.">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a download href="/api/admin/export/clients" className="ad-btn"><Ic.download size={16} /> Export Excel (CSV)</a>
      </PageHead>
      <div className="ad-kpis">
        <div className="ad-kpi"><span className="ad-kpi-label">Clients inscrits</span><span className="ad-kpi-value">{s.total.toLocaleString("fr-FR")}</span></div>
        <div className="ad-kpi"><span className="ad-kpi-label">Nouveaux (7 jours)</span><span className="ad-kpi-value">{s.d7}</span></div>
        <div className="ad-kpi"><span className="ad-kpi-label">Nouveaux (30 jours)</span><span className="ad-kpi-value">{s.d30}</span></div>
        <div className="ad-kpi"><span className="ad-kpi-label">Ont déjà acheté</span><span className="ad-kpi-value">{s.buyers}</span><span className="ad-kpi-sub">commande payée liée au compte</span></div>
      </div>
      <form className="ad-toolbar" action="/admin/clients">
        <label className="ad-search"><Ic.search size={17} /><input className="ad-input" type="search" name="q" defaultValue={needle} placeholder="Nom, email ou téléphone…" aria-label="Rechercher" /></label>
        <button className="ad-btn">Rechercher</button>
      </form>
      <div className="ad-card">
        {rows.length ? (
          <ul className="ad-list">
            {rows.map((u) => (
              <li key={u.id} style={{ flexWrap: "wrap" }}>
                <span className="grow" style={{ flex: "1 1 240px" }}>
                  <span className="t">{u.name || "Sans nom"} {u.is_admin && <span className="ad-badge type" style={{ marginLeft: 4 }}>Admin</span>}</span>
                  <span className="s">{u.email}{u.phone ? ` · ${u.phone}` : ""}</span>
                  <span className="s">Inscrit le {fmtDate(u.created_at)} · {u.orders} commande{u.orders > 1 ? "s" : ""}{Number(u.spent) ? ` · ${usd(u.spent)} dépensés` : ""}</span>
                </span>
                <ClientActions id={u.id} name={u.name} phone={u.phone} isAdmin={u.is_admin} />
              </li>
            ))}
          </ul>
        ) : <p className="ad-empty">{needle ? "Aucun client ne correspond." : "Aucun compte client pour le moment."}</p>}
        {total > PER && (
          <div className="ad-pager">
            <span>{(page - 1) * PER + 1}–{Math.min(page * PER, total)} sur {total}</span>
            <span style={{ display: "flex", gap: 6 }}>
              {page > 1 && <Link className="ad-btn ad-btn-sm" href={pageLink(page - 1)}>Précédent</Link>}
              {page * PER < total && <Link className="ad-btn ad-btn-sm" href={pageLink(page + 1)}>Suivant</Link>}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
