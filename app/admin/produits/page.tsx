import Link from "next/link";
import { adminPage } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { readSettings, type ProductRow } from "@/lib/server/catalog";
import { Ic } from "../icons";
import { PageHead } from "../PageHead";
import { ProductsTable, type ListItem } from "./ProductsTable";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  await adminPage();
  const [rows, settings, sold] = await Promise.all([
    q<ProductRow>("SELECT * FROM products ORDER BY type, position, created_at"),
    readSettings(),
    q<{ slug: string; qty: number }>(
      `SELECT i->>'slug' AS slug, sum((i->>'qty')::int)::int AS qty FROM orders o, jsonb_array_elements(o.items) i
        WHERE o.status IN ('paid','shipped','delivered') GROUP BY 1`),
  ]);
  const soldBy = new Map(sold.map((r) => [r.slug, r.qty]));
  const items: ListItem[] = rows.map((r) => ({
    id: r.id, slug: r.slug, type: r.type, name: r.name, category: r.category, active: r.active, position: r.position,
    priceUsd: Number(r.price_usd), wasUsd: r.was_usd === null ? null : Number(r.was_usd),
    image: r.type === "physical" ? r.images[0] ?? null : r.thumb,
    stock: r.type !== "physical" ? null : r.sizes.length ? r.sizes.reduce((n, s) => n + s.stock, 0) : r.stock,
    sizes: r.sizes.length,
    missing: r.type === "ebook" && !r.file_path ? "PDF manquant" : r.type === "video" && !r.video_url && !r.video_path ? "Vidéo manquante" : null,
    sold: soldBy.get(r.slug) ?? 0,
    wholesale: r.type === "physical" && !!r.wholesale, minQty: Number(r.min_qty) || 1,
  }));
  return (
    <>
      <PageHead title="Produits" sub={`${items.filter((i) => i.active).length} en ligne · ${items.length} au total · prix en USD`}>
        <Link href="/admin/produits/nouveau" className="ad-btn ad-btn-accent"><Ic.plus size={16} /> Ajouter</Link>
      </PageHead>
      <ProductsTable items={items} rate={settings.usdKesRate} />
    </>
  );
}
