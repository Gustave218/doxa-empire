// Product form state, shared by the server pages (initial values) and the client form.
import type { ProductType } from "@/lib/catalog";
import type { ProductRow } from "@/lib/server/catalog";

export type Cover = { bg: string; fg: string; accent: string };
export const DEFAULT_COVER: Cover = { bg: "#111111", fg: "#ffffff", accent: "#e4318c" };

export type FormState = {
  type: ProductType | null;
  name: string; slug: string; slugTouched: boolean; category: string; badge: string; short: string; description: string;
  details: string[]; price_usd: string; was_usd: string;
  images: string[]; colours: string[]; hasSizes: boolean; sizes: { size: string; stock: string }[]; stock: string;
  pages: string; coverMode: "image" | "drawn"; cover: Cover; thumb: string; file_path: string;
  minutes: string; level: string; chapters: string[];
  previewMode: "url" | "file"; preview_url: string; preview_path: string;
  videoMode: "url" | "file"; video_url: string; video_path: string;
  wholesale: boolean; min_qty: string;
  active: boolean; position: string;
};

export function emptyForm(type: ProductType | null): FormState {
  return {
    type, name: "", slug: "", slugTouched: false, category: "", badge: "", short: "", description: "",
    details: [], price_usd: "", was_usd: "",
    images: [], colours: [], hasSizes: false, sizes: [], stock: "",
    pages: "", coverMode: "image", cover: { ...DEFAULT_COVER }, thumb: "", file_path: "",
    minutes: "", level: "Débutant", chapters: [],
    previewMode: "url", preview_url: "", preview_path: "",
    videoMode: "url", video_url: "", video_path: "",
    wholesale: false, min_qty: "",
    active: true, position: "0",
  };
}

const n = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(Number(v)));

export function rowToForm(r: ProductRow): FormState {
  return {
    ...emptyForm(r.type),
    name: r.name, slug: r.slug, slugTouched: true, category: r.category ?? "", badge: r.badge ?? "",
    short: r.short, description: r.description, details: r.details ?? [],
    price_usd: n(r.price_usd), was_usd: n(r.was_usd),
    images: r.images ?? [], colours: r.colours ?? [],
    hasSizes: r.type === "physical" ? r.sizes.length > 0 || r.stock === null : true,
    sizes: (r.sizes ?? []).map((s) => ({ size: s.size, stock: String(s.stock) })), stock: n(r.stock),
    pages: n(r.pages), coverMode: r.thumb || !r.cover ? "image" : "drawn", cover: r.cover ?? { ...DEFAULT_COVER },
    thumb: r.thumb ?? "", file_path: r.file_path ?? "",
    minutes: n(r.minutes), level: r.level ?? "", chapters: r.chapters ?? [],
    previewMode: r.preview_path && !r.preview_url ? "file" : "url", preview_url: r.preview_url ?? "", preview_path: r.preview_path ?? "",
    videoMode: r.video_path && !r.video_url ? "file" : "url", video_url: r.video_url ?? "", video_path: r.video_path ?? "",
    wholesale: !!r.wholesale, min_qty: r.wholesale ? String(r.min_qty) : "",
    active: r.active, position: String(r.position),
  };
}

/** What the API expects. */
/** Empty "Résumé": use the start of the description (first sentence, max 240 characters). */
export function autoShort(description: string) {
  const text = description.replace(/\s+/g, " ").trim();
  if (!text) return "";
  const first = text.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? text;
  return first.length <= 240 ? first : first.slice(0, 237).replace(/\s+\S*$/, "") + "…";
}

export function formToPayload(f: FormState) {
  const clean = (a: string[]) => a.map((x) => x.trim()).filter(Boolean);
  return {
    type: f.type, name: f.name, slug: f.slug, category: f.category, badge: f.badge, short: f.short.trim() || autoShort(f.description), description: f.description,
    details: clean(f.details), price_usd: f.price_usd, was_usd: f.was_usd,
    images: f.images, colours: clean(f.colours),
    sizes: f.type === "physical" && f.hasSizes ? f.sizes.filter((s) => s.size.trim()).map((s) => ({ size: s.size.trim(), stock: s.stock === "" ? 0 : Number(s.stock) })) : [],
    stock: f.type === "physical" && !f.hasSizes ? f.stock : null,
    pages: f.pages, cover: f.coverMode === "drawn" ? f.cover : null, thumb: f.type !== "physical" && (f.type === "video" || f.coverMode === "image") ? f.thumb : "",
    file_path: f.file_path, minutes: f.minutes, level: f.level, chapters: clean(f.chapters),
    preview_url: f.previewMode === "url" ? f.preview_url : "", preview_path: f.previewMode === "file" ? f.preview_path : "",
    video_url: f.videoMode === "url" ? f.video_url : "", video_path: f.videoMode === "file" ? f.video_path : "",
    wholesale: f.type === "physical" && f.wholesale, min_qty: f.type === "physical" && f.wholesale ? f.min_qty : "",
    active: f.active, position: Number(f.position) || 0,
  };
}
