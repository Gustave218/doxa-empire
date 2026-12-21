"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type ProductType } from "@/lib/catalog";
import { api, useUi } from "../ui";
import { Ic } from "../icons";
import { usd } from "../lib";

export type ListItem = {
  id: string; slug: string; type: ProductType; name: string; category: string | null; active: boolean; position: number;
  priceUsd: number; wasUsd: number | null; image: string | null; stock: number | null; sizes: number; missing: string | null; sold: number;
  wholesale: boolean; minQty: number;
};

const TYPES: { key: "all" | ProductType; label: string }[] = [
  { key: "all", label: "Tous" }, { key: "physical", label: "Boutique" }, { key: "video", label: "Cours vidéo" }, { key: "ebook", label: "Ebooks" },
];
export const TYPE_LABEL: Record<ProductType, string> = { physical: "Boutique", video: "Cours vidéo", ebook: "Ebook" };
const href = (p: ListItem) => (p.type === "physical" ? `/shop/${p.slug}` : p.type === "ebook" ? `/ebooks/${p.slug}` : `/coaching#${p.slug}`);

export function ProductsTable({ items, rate }: { items: ListItem[]; rate: number }) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [type, setType] = useState<"all" | ProductType>("all");
  const [status, setStatus] = useState<"all" | "on" | "off">("all");
  const [qText, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, Partial<ListItem>>>({});

  const list = useMemo(() => {
    const needle = qText.trim().toLowerCase();
    return items
      .map((i) => ({ ...i, ...local[i.id] }))
      .filter((i) => type === "all" || i.type === type)
      .filter((i) => status === "all" || (status === "on" ? i.active : !i.active))
      .filter((i) => !needle || i.name.toLowerCase().includes(needle) || (i.category ?? "").toLowerCase().includes(needle) || i.slug.includes(needle));
  }, [items, local, type, status, qText]);

  const count = (t: "all" | ProductType) => items.filter((i) => t === "all" || i.type === t).length;

  async function toggle(p: ListItem) {
    setBusy(p.id);
    try {
      await api(`/api/admin/products/${p.id}`, "PATCH", { active: !p.active });
      setLocal((l) => ({ ...l, [p.id]: { ...l[p.id], active: !p.active } }));
      toast(!p.active ? `« ${p.name} » est en ligne` : `« ${p.name} » est masqué du site`);
      router.refresh();
    } catch (e) { toast((e as Error).message, true); }
    setBusy(null);
  }
  async function duplicate(p: ListItem) {
    setBusy(p.id);
    try {
      const r = await api<{ id: string }>(`/api/admin/products/${p.id}/duplicate`, "POST");
      toast("Copie créée (masquée). Modifiez-la puis mettez-la en ligne.");
      router.push(`/admin/produits/${r.id}`);
    } catch (e) { toast((e as Error).message, true); setBusy(null); }
  }
  async function remove(p: ListItem) {
    const ok = await confirm({ title: `Supprimer « ${p.name} » ?`, text: "Le produit et ses fichiers seront supprimés définitivement. Pour le retirer temporairement, masquez-le plutôt.", ok: "Supprimer", danger: true });
    if (!ok) return;
    setBusy(p.id);
    try {
      await api(`/api/admin/products/${p.id}`, "DELETE");
      toast("Produit supprimé");
      router.refresh();
    } catch (e) { toast((e as Error).message, true); }
    setBusy(null);
  }

  return (
    <>
      <div className="ad-tabs" role="tablist">
        {TYPES.map((t) => (
          <button key={t.key} role="tab" aria-selected={type === t.key} className={`ad-tab ${type === t.key ? "on" : ""}`} onClick={() => setType(t.key)}>
            {t.label}<small>{count(t.key)}</small>
          </button>
        ))}
      </div>
      <div className="ad-toolbar">
        <label className="ad-search">
          <Ic.search size={17} />
          <input className="ad-input" type="search" placeholder="Rechercher un produit…" value={qText} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
        </label>
        <select className="ad-select" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Statut">
          <option value="all">Tous les statuts</option><option value="on">En ligne</option><option value="off">Masqués</option>
        </select>
      </div>

      <div className="ad-card">
        {list.length ? (
          <ul className="ad-list">
            {list.map((p) => (
              <li key={p.id} style={{ opacity: busy === p.id ? 0.55 : 1, flexWrap: "wrap" }}>
                <Link href={`/admin/produits/${p.id}`} style={{ display: "flex", gap: 12, alignItems: "center", flex: "1 1 260px", minWidth: 0 }}>
                  {p.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img className="ad-thumb" src={p.image} alt="" />
                    : <span className="ad-thumb ad-thumb-ph">{p.type === "ebook" ? <Ic.book /> : p.type === "video" ? <Ic.video /> : <Ic.image />}</span>}
                  <span className="grow">
                    <span className="t">{p.name}</span>
                    <span className="s">
                      {TYPE_LABEL[p.type]}{p.category ? ` · ${p.category}` : ""} · <strong style={{ color: "var(--tx)" }}>{usd(p.priceUsd)}</strong>
                      {p.wasUsd ? <> · <s>{usd(p.wasUsd)}</s></> : null}
                    </span>
                    <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                      <span className={`ad-badge ${p.active ? "on" : "off"}`}>{p.active ? "En ligne" : "Masqué"}</span>
                      {p.stock !== null && <span className={`ad-badge ${p.stock === 0 ? "low" : p.stock <= 3 ? "pending" : "plain"}`}>{p.stock === 0 ? "Épuisé" : `${p.stock} en stock`}{p.sizes ? ` · ${p.sizes} tailles` : ""}</span>}
                      {p.wholesale && <span className="ad-badge plain">En gros · min. {p.minQty}</span>}
                      {p.missing && <span className="ad-badge low">{p.missing}</span>}
                      {p.sold > 0 && <span className="ad-badge plain">{p.sold} vendu{p.sold > 1 ? "s" : ""}</span>}
                    </span>
                  </span>
                </Link>
                <span style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>
                  <label className="ad-switch" title={p.active ? "Masquer du site" : "Mettre en ligne"}>
                    <input type="checkbox" checked={p.active} onChange={() => toggle(p)} disabled={busy === p.id} aria-label={`En ligne : ${p.name}`} />
                    <span className="track" />
                  </label>
                  <Link className="ad-icon-btn" href={`/admin/produits/${p.id}`} aria-label="Modifier" title="Modifier"><Ic.edit size={16} /></Link>
                  {p.active && <a className="ad-icon-btn" href={href(p)} target="_blank" rel="noreferrer" aria-label="Voir sur le site" title="Voir sur le site"><Ic.ext size={16} /></a>}
                  <button className="ad-icon-btn" onClick={() => duplicate(p)} disabled={busy === p.id} aria-label="Dupliquer" title="Dupliquer"><Ic.copy size={16} /></button>
                  <button className="ad-icon-btn" onClick={() => remove(p)} disabled={busy === p.id} aria-label="Supprimer" title="Supprimer" style={{ color: "var(--bad)" }}><Ic.trash size={16} /></button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ad-empty">
            <p>{items.length ? "Aucun produit ne correspond à votre recherche." : "Aucun produit pour le moment."}</p>
            <Link href="/admin/produits/nouveau" className="ad-btn ad-btn-accent" style={{ marginTop: 12 }}><Ic.plus size={16} /> Ajouter un produit</Link>
          </div>
        )}
      </div>
    </>
  );
}
