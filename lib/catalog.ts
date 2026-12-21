// Catalogue types and pure helpers, shared by server and client code.
// The products themselves live in the database (table `products`); prices are
// entered and shown in USD.

export type Currency = "KES" | "USD";
export type ProductType = "physical" | "ebook" | "video";
export type Category = string;
export type Price = Record<Currency, number>;

export type Product = {
  id?: string;
  slug: string;
  type: ProductType;
  name: string;
  price: Price;
  was?: Price;
  short: string;
  description: string;
  details?: string[];
  category?: Category;
  images?: string[];
  colours?: string[];
  sizes?: { size: string; stock: number }[];
  /** physical product without sizes: units in stock (undefined = not tracked) */
  stock?: number;
  /** sold wholesale ("en gros"): at least `minQty` units per order */
  wholesale?: boolean;
  minQty?: number;
  badge?: string;
  rating?: number;
  reviews?: number;
  // ebooks
  cover?: { bg: string; fg: string; accent: string };
  pages?: number;
  hasFile?: boolean;
  // videos
  minutes?: number;
  level?: string;
  chapters?: string[];
  thumb?: string;
  /** public free extract (link or uploaded file) */
  preview?: string;
  hasVideo?: boolean;
};

/** Public site settings (subset of the `settings` table). */
export type SiteSettings = {
  usdKesRate: number;
  deliveryUsd: number;
  freeDeliveryFromUsd: number;
  whatsapp: string;
  bundleDiscount: number;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  usdKesRate: 130,
  deliveryUsd: 3,
  freeDeliveryFromUsd: 80,
  whatsapp: "254707898058",
  bundleDiscount: 0.4,
};

/** USD -> KES, rounded the way a shop shows prices (to 10, or to 50 from 1 000 KES). */
export function toKes(usd: number, rate: number) {
  const kes = usd * rate;
  const step = kes >= 1000 ? 50 : 10;
  return Math.max(0, Math.round(kes / step) * step);
}

export const priceFromUsd = (usd: number, rate: number): Price => ({ USD: round2(usd), KES: toKes(usd, rate) });
export const round2 = (v: number) => Math.round(v * 100) / 100;

export const deliveryPrice = (s: SiteSettings): Price => priceFromUsd(s.deliveryUsd, s.usdKesRate);
export const freeDeliveryFrom = (s: SiteSettings): Price => priceFromUsd(s.freeDeliveryFromUsd, s.usdKesRate);

export const totalStock = (p: Product) =>
  p.sizes?.length ? p.sizes.reduce((n, s) => n + s.stock, 0) : p.stock ?? Infinity;

/** Quantity limits for one cart line: wholesale products start at their minimum. */
export const minQtyOf = (p?: Pick<Product, "wholesale" | "minQty">) => (p?.wholesale && p.minQty && p.minQty > 1 ? p.minQty : 1);
export const maxQtyOf = (p?: Pick<Product, "wholesale">) => (p?.wholesale ? 100000 : 10);

export const productHref = (p: Pick<Product, "slug" | "type">) =>
  p.type === "physical" ? `/shop/${p.slug}` : p.type === "ebook" ? `/ebooks/${p.slug}` : `/coaching#${p.slug}`;

export function money(v: number, currency: Currency) {
  return currency === "KES"
    ? `KES ${v.toLocaleString("en-KE")}`
    : `$${v.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
}
export const formatPrice = (price: Price, currency: Currency) => money(price[currency], currency);

/** Helpers over a product list (server: getCatalog(); client: useCatalog()). */
export function catalogView(products: Product[]) {
  const map = new Map(products.map((p) => [p.slug, p]));
  return {
    products,
    shopProducts: products.filter((p) => p.type === "physical"),
    videos: products.filter((p) => p.type === "video"),
    ebooks: products.filter((p) => p.type === "ebook"),
    bySlug: (slug: string) => map.get(slug),
  };
}
