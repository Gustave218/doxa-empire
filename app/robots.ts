import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/compte", "/commandes", "/connexion", "/checkout", "/cart"] },
    sitemap: (process.env.SITE_URL || "https://doxa-empire.vercel.app") + "/sitemap.xml",
  };
}
