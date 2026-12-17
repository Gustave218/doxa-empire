// First data for a new database. Safe to run again: it only fills what is empty.
//  - settings: default values for any missing key
//  - admins:   ADMIN_EMAIL (default gustave@guzones.com) if there is no admin yet
//  - products: the starting catalogue (db/seed-products.json) if there are no products yet
// Usage: DATABASE_URL=... [ADMIN_EMAIL=you@example.com] node scripts/seed.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set."); process.exit(1); }

export const DEFAULT_SETTINGS = {
  usd_kes_rate: 130,            // 1 USD = 130 KES (prices are entered in USD)
  delivery_usd: 3,              // delivery fee for physical products
  free_delivery_from_usd: 80,   // free delivery from this order subtotal
  whatsapp: "254707898058",     // number that receives orders (international format, no +)
  bundle_discount: 0.4,         // coaching "all courses" pack: 40% off
};

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await client.query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING", [key, JSON.stringify(value)]);
  }

  const admins = Number((await client.query("SELECT count(*) FROM admins")).rows[0].count);
  if (!admins) {
    const email = (process.env.ADMIN_EMAIL || "gustave@guzones.com").trim().toLowerCase();
    await client.query("INSERT INTO admins (email, added_by) VALUES ($1, 'seed')", [email]);
    console.log("admin added:", email);
  }

  const count = Number((await client.query("SELECT count(*) FROM products")).rows[0].count);
  if (!count) {
    const products = JSON.parse(fs.readFileSync(path.join(root, "db", "seed-products.json"), "utf8"));
    for (const p of products) {
      await client.query(
        `INSERT INTO products (slug, type, name, category, short, description, details, price_usd, was_usd, images, colours,
           sizes, stock, badge, pages, cover, minutes, level, chapters, thumb, position)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
        [p.slug, p.type, p.name, p.category, p.short, p.description, p.details, p.price_usd, p.was_usd, p.images, p.colours,
          JSON.stringify(p.sizes), p.stock, p.badge, p.pages, p.cover ? JSON.stringify(p.cover) : null, p.minutes, p.level,
          p.chapters, p.thumb, p.position],
      );
    }
    console.log(products.length, "products added");
  }
  console.log("Seed done.");
} finally {
  await client.end();
}
