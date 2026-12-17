import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/server/catalog";

const BASE = process.env.SITE_URL || "https://doxa-empire.vercel.app"; // set SITE_URL when the domain is known

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { shopProducts, ebooks } = await getCatalog();
  const fixed = ["", "/shop", "/coaching", "/ebooks", "/travel", "/about", "/contact"];
  return [...fixed.map((p) => ({ url: BASE + p })), ...shopProducts.map((p) => ({ url: `${BASE}/shop/${p.slug}` })), ...ebooks.map((p) => ({ url: `${BASE}/ebooks/${p.slug}` }))];
}
