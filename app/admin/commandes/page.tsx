import Link from "next/link";
import { adminPage } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { money, type Currency } from "@/lib/catalog";
import type { OrderItem } from "@/lib/server/orders";
import { Ic } from "../icons";
import { PageHead } from "../PageHead";
import { fmtDate } from "../lib";
import { QuickActions } from "./QuickActions";

export const dynamic = "force-dynamic";
const PER = 30;
const TABS: { key: string; label: string }[] = [
  { key: "", label: "Toutes" }, { key: "pending", label: "À confirmer" }, { key: "paid", label: "Payées" },
  { key: "shipped", label: "Expédiées" }, { key: "delivered", label: "Livrées" }, { key: "cancelled", label: "Annulées" },
];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string; page?: string }> }) {
  await adminPage();
  const sp = await searchParams;
  const status = TABS.some((t) => t.key === sp.statut) ? sp.statut ?? "" : "";
  const needle = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = `WHERE ($1 = '' OR status = $1) AND ($2 = '' OR id ILIKE '%' || $2 || '%' OR customer->>'name' ILIKE '%' || $2 || '%'
                 OR customer->>'phone' ILIKE '%' || $2 || '%' OR customer->>'email' ILIKE '%' || $2 || '%')`;
  const [rows, counts] = await Promise.all([
    q<{ id: string; status: OrderStatus; currency: Currency; total: string; delivery: string | null; created_at: string; items: OrderItem[]; customer: Record<string, string>; total_rows: number }>(
      `SELECT *, count(*) OVER ()::int AS total_rows FROM orders ${where} ORDER BY created_at DESC LIMIT ${PER} OFFSET $3`, [status, needle, (page - 1) * PER]),
    q<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM orders GROUP BY status"),
  ]);
  const count = (k: string) => (k ? counts.find((c) => c.status === k)?.n ?? 0 : counts.reduce((a, c) => a + c.n, 0));
  const total = rows[0]?.total_rows ?? 0;
  const link = (o: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const v = { statut: status, q: needle, page: 1, ...o };
    if (v.statut) p.set("statut", String(v.statut));
    if (v.q) p.set("q", String(v.q));
    if (Number(v.page) > 1) p.set("page", String(v.page));
    return `/admin/commandes${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <PageHead title="Commandes" sub="Les clients paient sur WhatsApp. Quand l’argent est reçu, touchez « Confirmer le paiement » : le stock se met à jour, les cours / ebooks se débloquent et le client voit le nouveau statut dans « Mes commandes ».">
        <a download href="/api/admin/export/commandes" className="ad-btn"><Ic.download size={16} /> Export Excel (CSV)</a>
      </PageHead>
      <nav className="ad-tabs" aria-label="Statut">
        {TABS.map((t) => (
          <Link key={t.key} href={link({ statut: t.key })} className={`ad-tab ${status === t.key ? "on" : ""}`}>{t.label}<small>{count(t.key)}</small></Link>
        ))}
      </nav>
      <form className="ad-toolbar" action="/admin/commandes">
        {status && <input type="hidden" name="statut" value={status} />}
        <label className="ad-search"><Ic.search size={17} /><input className="ad-input" type="search" name="q" defaultValue={needle} placeholder="Référence, nom, téléphone, email…" aria-label="Rechercher" /></label>
        <button className="ad-btn">Rechercher</button>
      </form>
      <div className="ad-card">
        {rows.length ? (
          <ul className="ad-list">
            {rows.map((o) => (
              <li key={o.id} style={{ flexWrap: "wrap" }}>
                <Link href={`/admin/commandes/${o.id}`} className="grow">
                  <span className="t">{o.customer?.name || "Client"} <span className="ad-muted" style={{ fontWeight: 500 }}>· {o.id}</span></span>
                  <span className="s">{o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ")}</span>
                  <span className="s">{fmtDate(o.created_at, true)}{o.customer?.phone ? ` · ${o.customer.phone}` : ""}</span>
                </Link>
                <span className="r">
                  <strong>{money(Number(o.total), o.currency)}</strong>{o.delivery === null && o.items.some((i) => i.type === "physical") ? <span className="ad-small ad-muted"> + livr.</span> : null}<br />
                  <span className={`ad-badge ${o.status}`}>{STATUS_LABEL[o.status]}</span>
                </span>
                <QuickActions status={o.status} o={{
                  id: o.id, total: money(Number(o.total), o.currency), customer: o.customer?.name ?? "",
                  physical: o.items.some((i) => i.type === "physical"), digital: o.items.some((i) => i.type !== "physical"),
                }} />
              </li>
            ))}
          </ul>
        ) : <p className="ad-empty">{needle || status ? "Aucune commande ne correspond." : "Aucune commande pour le moment."}</p>}
        {total > PER && (
          <div className="ad-pager">
            <span>{(page - 1) * PER + 1}–{Math.min(page * PER, total)} sur {total}</span>
            <span style={{ display: "flex", gap: 6 }}>
              {page > 1 && <Link className="ad-btn ad-btn-sm" href={link({ page: page - 1 })}>Précédent</Link>}
              {page * PER < total && <Link className="ad-btn ad-btn-sm" href={link({ page: page + 1 })}>Suivant</Link>}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
