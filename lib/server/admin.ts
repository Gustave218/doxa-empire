import "server-only";
import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { getUser, type SessionUser } from "./auth";
import { one, q } from "./db";
import { fail } from "./http";
import { CATALOG_TAG, type ProductRow } from "./catalog";
import { filePath } from "./files";

/** For admin pages: sends visitors to the login page and non-admins home. */
export async function adminPage(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect("/connexion?next=/admin");
  if (!u.isAdmin) redirect("/compte?admin=0");
  return u;
}

/** For admin API routes: the admin, or a ready-made 401/403 response. */
export async function adminApi(): Promise<{ admin: SessionUser; error?: undefined } | { admin?: undefined; error: Response }> {
  const u = await getUser();
  if (!u) return { error: fail("Connexion requise.", 401) };
  if (!u.isAdmin) return { error: fail("Accès réservé aux administrateurs.", 403) };
  return { admin: u };
}

export const refreshCatalog = () => revalidateTag(CATALOG_TAG);

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "") || "produit";
}

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = base;
  for (let i = 2; i < 200; i++) {
    const hit = await one("SELECT 1 FROM products WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid)", [slug, exceptId ?? null]);
    if (!hit) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// ---------- product validation ----------
type Raw = Record<string, unknown>;
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const sOrNull = (v: unknown, max: number) => s(v, max) || null;
const list = (v: unknown, max: number, len: number) =>
  Array.isArray(v) ? v.map((x) => s(x, len)).filter(Boolean).slice(0, max) : [];
const int = (v: unknown, min = 0, max = 1_000_000) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
};
const money = (v: unknown) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) / 100 : NaN;
};
const isUrl = (u: string) => /^\/(?!\/)[^\s]*$/.test(u) || /^https:\/\/[^\s]+$/.test(u);
const isHttps = (u: string) => { try { return new URL(u).protocol === "https:"; } catch { return false; } };
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);

export type ProductValues = Omit<ProductRow, "id" | "created_at" | "updated_at">;

export async function normalizeProduct(b: Raw, exceptId?: string): Promise<{ value: ProductValues; error?: undefined } | { error: string; value?: undefined }> {
  const type = b.type;
  if (type !== "physical" && type !== "ebook" && type !== "video") return { error: "Type de produit inconnu." };
  const name = s(b.name, 140);
  if (!name) return { error: "Le nom est obligatoire." };
  const price = money(b.price_usd);
  if (price === null || Number.isNaN(price)) return { error: "Indiquez un prix valide en USD." };
  const was = money(b.was_usd);
  if (Number.isNaN(was)) return { error: "Ancien prix invalide." };
  if (was !== null && was <= price) return { error: "L’ancien prix doit être plus élevé que le prix actuel (sinon laissez le vide)." };

  const images = list(b.images, 10, 400);
  if (images.some((u) => !isUrl(u))) return { error: "Une des images a une adresse invalide." };
  const thumb = sOrNull(b.thumb, 400);
  if (thumb && !isUrl(thumb)) return { error: "Adresse de l’image de couverture invalide." };

  const v: ProductValues = {
    slug: await uniqueSlug(slugify(s(b.slug, 80) || name), exceptId),
    type, name,
    category: null, short: s(b.short, 240), description: s(b.description, 6000),
    details: list(b.details, 20, 220), price_usd: String(price), was_usd: was === null ? null : String(was),
    images: [], colours: [], sizes: [], stock: null, badge: sOrNull(b.badge, 30),
    pages: null, cover: null, file_path: null, minutes: null, level: null, chapters: [], thumb: null,
    video_url: null, video_path: null, preview_url: null, preview_path: null,
    wholesale: false, min_qty: 1,
    active: b.active !== false, position: Number.isInteger(Number(b.position)) ? Math.max(0, Math.min(9999, Number(b.position))) : 0,
  };

  if (type === "physical") {
    v.category = sOrNull(b.category, 60);
    v.images = images;
    v.colours = list(b.colours, 12, 40);
    const sizes = Array.isArray(b.sizes) ? b.sizes : [];
    const seen = new Set<string>();
    for (const row of sizes.slice(0, 30)) {
      const size = s((row as Raw)?.size, 20);
      if (!size) continue;
      const stock = int((row as Raw)?.stock ?? 0, 0, 100000);
      if (stock === null || Number.isNaN(stock)) return { error: `Stock invalide pour la taille ${size}.` };
      if (seen.has(size.toLowerCase())) return { error: `La taille ${size} est en double.` };
      seen.add(size.toLowerCase());
      v.sizes.push({ size, stock });
    }
    if (!v.sizes.length) {
      const stock = int(b.stock, 0, 100000);
      if (Number.isNaN(stock)) return { error: "Stock invalide." };
      v.stock = stock;
    }
    if (!v.images.length) return { error: "Ajoutez au moins une photo du produit." };
    if (b.wholesale === true) {
      const minQty = int(b.min_qty, 2, 100000);
      if (minQty === null || Number.isNaN(minQty)) return { error: "Vente en gros : indiquez la quantité minimum (au moins 2)." };
      v.wholesale = true;
      v.min_qty = minQty;
    }
  } else {
    v.thumb = thumb;
    v.chapters = list(b.chapters, 80, 200);
  }

  if (type === "ebook") {
    const pages = int(b.pages, 1, 5000);
    if (Number.isNaN(pages)) return { error: "Nombre de pages invalide." };
    v.pages = pages;
    const c = (b.cover ?? {}) as Raw;
    v.cover = hex(c.bg) && hex(c.fg) && hex(c.accent) ? { bg: hex(c.bg)!, fg: hex(c.fg)!, accent: hex(c.accent)! } : null;
    const file = sOrNull(b.file_path, 120);
    if (file && !filePath("private", file)) return { error: "Fichier PDF invalide." };
    v.file_path = file;
  }

  if (type === "video") {
    const minutes = int(b.minutes, 1, 100000);
    if (Number.isNaN(minutes)) return { error: "Durée invalide (en minutes)." };
    v.minutes = minutes;
    v.level = sOrNull(b.level, 40);
    v.video_url = sOrNull(b.video_url, 500);
    if (v.video_url && !isHttps(v.video_url)) return { error: "Le lien de la vidéo complète doit commencer par https://" };
    v.video_path = sOrNull(b.video_path, 120);
    if (v.video_path && !filePath("private", v.video_path)) return { error: "Fichier vidéo invalide." };
    if (v.video_url && v.video_path) v.video_path = null; // the link wins
    v.preview_url = sOrNull(b.preview_url, 500);
    if (v.preview_url && !isHttps(v.preview_url)) return { error: "Le lien de l’extrait doit commencer par https://" };
    v.preview_path = sOrNull(b.preview_path, 200);
    if (v.preview_path && !/^\/media\/[a-z0-9][a-z0-9._-]*$/i.test(v.preview_path)) return { error: "Fichier d’extrait invalide." };
    if (v.preview_url && v.preview_path) v.preview_path = null;
  }
  return { value: v };
}

const COLS: (keyof ProductValues)[] = [
  "slug", "type", "name", "category", "short", "description", "details", "price_usd", "was_usd", "images", "colours", "sizes",
  "stock", "badge", "pages", "cover", "file_path", "minutes", "level", "chapters", "thumb", "video_url", "video_path",
  "preview_url", "preview_path", "wholesale", "min_qty", "active", "position",
];
const param = (k: keyof ProductValues, v: ProductValues) =>
  k === "sizes" || k === "cover" ? (v[k] === null ? null : JSON.stringify(v[k])) : v[k];

export async function insertProduct(v: ProductValues) {
  const r = await one<{ id: string }>(
    `INSERT INTO products (${COLS.join(", ")}) VALUES (${COLS.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
    COLS.map((k) => param(k, v)));
  return r!.id;
}

export async function updateProduct(id: string, v: ProductValues) {
  const r = await one<{ id: string }>(
    `UPDATE products SET ${COLS.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1 RETURNING id`,
    [id, ...COLS.map((k) => param(k, v))]);
  return !!r;
}

/** Orders that contain a product (directly or through a bundle). */
export async function ordersWith(slug: string) {
  const r = await one<{ n: string }>(
    `SELECT count(*)::text AS n FROM orders o
      WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(o.items) i
                     WHERE i->>'slug' = $1 OR COALESCE(i->'includes', '[]'::jsonb) ? $1)`, [slug]);
  return Number(r?.n ?? 0);
}

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// ---------- CSV ----------
/** CSV for Excel / Google Sheets (BOM, ; safe quoting, no formula injection). */
export function csv(rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let t = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[",;\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export const countUsers = async () => Number((await one<{ n: string }>("SELECT count(*)::text AS n FROM users"))?.n ?? 0);
export const listAdmins = () => q<{ email: string; added_by: string | null; created_at: string; has_account: boolean }>(
  `SELECT a.email, a.added_by, a.created_at, EXISTS (SELECT 1 FROM users u WHERE u.email = a.email) AS has_account
     FROM admins a ORDER BY a.created_at`);

export async function productCategories() {
  const rows = await q<{ category: string }>("SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category <> '' ORDER BY 1");
  return Array.from(new Set([...rows.map((r) => r.category), "Robes", "Sandales", "Babouches", "Accessoires"]));
}
