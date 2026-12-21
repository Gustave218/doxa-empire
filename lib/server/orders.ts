import "server-only";
import { one, q, tx } from "./db";
import { readSettings, toProduct, type ProductRow } from "./catalog";
import { maxQtyOf, minQtyOf, round2, toKes, type Currency } from "@/lib/catalog";

export type OrderItem = { slug: string; name: string; type: string; qty: number; unit: number; unit_usd: number; size?: string; colour?: string; includes?: string[] };
export type OrderRow = {
  id: string; user_id: string | null; status: string; currency: Currency; subtotal: string; delivery: string | null; total: string;
  total_usd: string; items: OrderItem[]; customer: Record<string, string>; admin_note: string | null; stock_taken: boolean;
  created_at: string; updated_at: string; paid_at: string | null;
};
export const PAID_STATUSES = ["paid", "shipped", "delivered"];

type LineIn = { slug?: unknown; qty?: unknown; size?: unknown; colour?: unknown; bundle?: unknown };
const s = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : undefined) || undefined;

/** Builds an order from what the browser sent, with prices taken from the database. */
export async function priceOrder(linesIn: LineIn[], currency: Currency, withDelivery: boolean) {
  const settings = await readSettings();
  const rows = await q<ProductRow>("SELECT * FROM products WHERE active");
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const inCur = (usd: number) => (currency === "KES" ? toKes(usd, settings.usdKesRate) : round2(usd));
  const items: OrderItem[] = [];

  for (const l of linesIn.slice(0, 30)) {
    if (l.bundle) {
      const videos = rows.filter((r) => r.type === "video");
      if (videos.length < 2) continue;
      const fullUsd = videos.reduce((n, v) => n + Number(v.price_usd), 0);
      const fullCur = videos.reduce((n, v) => n + inCur(Number(v.price_usd)), 0);
      items.push({
        slug: "bundle", type: "bundle", name: `Pack coaching accès complet (${videos.length} cours)`, qty: 1,
        unit: Math.round(fullCur * (1 - settings.bundleDiscount)), unit_usd: round2(fullUsd * (1 - settings.bundleDiscount)),
        includes: videos.map((v) => v.slug),
      });
      continue;
    }
    const row = typeof l.slug === "string" ? bySlug.get(l.slug) : undefined;
    if (!row) continue;
    const p = toProduct(row, settings.usdKesRate);
    const digital = row.type !== "physical";
    const qty = digital ? 1 : Math.max(minQtyOf(p), Math.min(maxQtyOf(p), Math.floor(Number(l.qty) || 1)));
    const size = !digital && p.sizes?.length ? s(l.size, 20) : undefined;
    if (size && !p.sizes!.some((x) => x.size === size)) continue;
    items.push({
      slug: row.slug, type: row.type, name: row.name, qty, size, colour: !digital ? s(l.colour, 40) : undefined,
      unit: p.price[currency], unit_usd: Number(row.price_usd),
    });
  }

  const subtotal = items.reduce((n, i) => n + i.unit * i.qty, 0);
  const subtotalUsd = items.reduce((n, i) => n + i.unit_usd * i.qty, 0);
  const physical = items.some((i) => i.type === "physical");
  let delivery: number | null = null;
  let deliveryUsd = 0;
  if (physical && withDelivery) {
    const free = subtotalUsd >= settings.freeDeliveryFromUsd;
    deliveryUsd = free ? 0 : settings.deliveryUsd;
    delivery = free ? 0 : inCur(settings.deliveryUsd);
  }
  return { items, subtotal, delivery: physical ? delivery : 0, total: subtotal + (delivery ?? 0), totalUsd: round2(subtotalUsd + deliveryUsd) };
}

/** Slugs of courses and ebooks the user has paid for. */
export async function libraryOf(userId: string) {
  const rows = await q<{ items: OrderItem[] }>(
    "SELECT items FROM orders WHERE user_id = $1 AND status = ANY($2::text[])", [userId, PAID_STATUSES]);
  const out = new Set<string>();
  for (const r of rows) for (const i of r.items) {
    if (i.type === "ebook" || i.type === "video") out.add(i.slug);
    for (const inc of i.includes ?? []) out.add(inc);
  }
  return out;
}

/** Changes an order's status; takes stock out once when it is first paid, puts it back if cancelled. */
export async function setOrderStatus(id: string, status: string) {
  return tx(async (c) => {
    const r = await c.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE", [id]);
    const o = r.rows[0] as OrderRow | undefined;
    if (!o) return null;
    const paid = PAID_STATUSES.includes(status);
    const moveStock = async (sign: 1 | -1) => {
      for (const i of o.items) {
        if (i.type !== "physical") continue;
        if (i.size) {
          await c.query(
            `UPDATE products SET sizes = (
               SELECT jsonb_agg(CASE WHEN e->>'size' = $2 THEN jsonb_set(e, '{stock}', to_jsonb(GREATEST(0, (e->>'stock')::int + $3))) ELSE e END)
               FROM jsonb_array_elements(sizes) e), updated_at = now()
             WHERE slug = $1 AND jsonb_array_length(sizes) > 0`, [i.slug, i.size, sign * i.qty]);
        } else {
          await c.query("UPDATE products SET stock = GREATEST(0, stock + $2), updated_at = now() WHERE slug = $1 AND stock IS NOT NULL", [i.slug, sign * i.qty]);
        }
      }
    };
    let stockTaken = o.stock_taken;
    if (paid && !stockTaken) { await moveStock(-1); stockTaken = true; }
    if (status === "cancelled" && stockTaken) { await moveStock(1); stockTaken = false; }
    const u = await c.query(
      `UPDATE orders SET status = $2, stock_taken = $3, updated_at = now(),
              paid_at = CASE WHEN $4 AND paid_at IS NULL THEN now() ELSE paid_at END
        WHERE id = $1 RETURNING *`, [id, status, stockTaken, paid]);
    return u.rows[0] as OrderRow;
  });
}

export const getOrder = (id: string) => one<OrderRow>("SELECT * FROM orders WHERE id = $1", [id]);
