import "server-only";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { catalogView, DEFAULT_SETTINGS, priceFromUsd, type Product, type SiteSettings } from "@/lib/catalog";

export const CATALOG_TAG = "catalog";

export type ProductRow = {
  id: string; slug: string; type: Product["type"]; name: string; category: string | null; short: string; description: string;
  details: string[]; price_usd: string; was_usd: string | null; images: string[]; colours: string[];
  sizes: { size: string; stock: number }[]; stock: number | null; badge: string | null; pages: number | null;
  cover: Product["cover"] | null; file_path: string | null; minutes: number | null; level: string | null; chapters: string[];
  thumb: string | null; video_url: string | null; video_path: string | null; preview_url: string | null; preview_path: string | null;
  wholesale: boolean; min_qty: number;
  active: boolean; position: number; created_at: string; updated_at: string;
};

const SETTING_KEYS: Record<keyof SiteSettings, string> = {
  usdKesRate: "usd_kes_rate", deliveryUsd: "delivery_usd", freeDeliveryFromUsd: "free_delivery_from_usd",
  whatsapp: "whatsapp", bundleDiscount: "bundle_discount",
};

export async function readSettings(): Promise<SiteSettings> {
  const rows = await q<{ key: string; value: unknown }>("SELECT key, value FROM settings");
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const s = { ...DEFAULT_SETTINGS };
  for (const [k, dbKey] of Object.entries(SETTING_KEYS) as [keyof SiteSettings, string][]) {
    const v = map.get(dbKey);
    if (v === undefined || v === null) continue;
    if (k === "whatsapp") s.whatsapp = String(v).replace(/\D/g, "") || DEFAULT_SETTINGS.whatsapp;
    else if (Number.isFinite(Number(v))) (s[k] as number) = Number(v);
  }
  return s;
}

/** Public product shape: private file paths and full video links are never sent to the browser. */
export function toProduct(r: ProductRow, rate: number): Product {
  const p: Product = {
    id: r.id, slug: r.slug, type: r.type, name: r.name, short: r.short, description: r.description,
    price: priceFromUsd(Number(r.price_usd), rate),
  };
  if (r.was_usd !== null && Number(r.was_usd) > Number(r.price_usd)) p.was = priceFromUsd(Number(r.was_usd), rate);
  if (r.details?.length) p.details = r.details;
  if (r.category) p.category = r.category;
  if (r.images?.length) p.images = r.images;
  if (r.colours?.length) p.colours = r.colours;
  if (r.sizes?.length) p.sizes = r.sizes;
  if (r.stock !== null && r.stock !== undefined) p.stock = r.stock;
  if (r.type === "physical" && r.wholesale) { p.wholesale = true; p.minQty = Math.max(1, Number(r.min_qty) || 1); }
  if (r.badge) p.badge = r.badge;
  if (r.pages) p.pages = r.pages;
  if (r.cover) p.cover = r.cover;
  if (r.file_path) p.hasFile = true;
  if (r.minutes) p.minutes = r.minutes;
  if (r.level) p.level = r.level;
  if (r.chapters?.length) p.chapters = r.chapters;
  if (r.thumb) p.thumb = r.thumb;
  if (r.preview_url || r.preview_path) p.preview = r.preview_url || r.preview_path || undefined;
  if (r.video_url || r.video_path) p.hasVideo = true;
  return p;
}

async function load() {
  try {
    const settings = await readSettings();
    const rows = await q<ProductRow>("SELECT * FROM products WHERE active ORDER BY type, position, created_at");
    return { settings, products: rows.map((r) => toProduct(r, settings.usdKesRate)) };
  } catch (e) {
    // Database unreachable: keep the site up (empty shop) and log loudly.
    console.error("[catalog] could not load products:", (e as Error).message);
    return { settings: DEFAULT_SETTINGS, products: [] as Product[] };
  }
}

const cached = unstable_cache(load, ["catalog-v1"], { tags: [CATALOG_TAG], revalidate: 300 });

/** Active products + public settings, cached (refreshed when the admin saves). */
export async function getCatalog() {
  const { settings, products } = await cached();
  return { settings, ...catalogView(products) };
}
