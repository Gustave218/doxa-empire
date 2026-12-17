import { adminApi, refreshCatalog } from "@/lib/server/admin";
import { tx } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";
import { readSettings } from "@/lib/server/catalog";

export async function PUT(req: Request) {
  const { error } = await adminApi();
  if (error) return error;
  const b = await body(req);
  const num = (v: unknown, min: number, max: number) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const rate = num(b.usdKesRate, 1, 10000);
  const delivery = num(b.deliveryUsd, 0, 1000);
  const free = num(b.freeDeliveryFromUsd, 0, 100000);
  const discount = num(b.bundleDiscountPct, 0, 90);
  const whatsapp = String(b.whatsapp ?? "").replace(/\D/g, "");
  if (rate === null) return fail("Taux de change invalide.");
  if (delivery === null) return fail("Frais de livraison invalides.");
  if (free === null) return fail("Seuil de livraison gratuite invalide (0 = jamais gratuite).");
  if (discount === null) return fail("Réduction du pack invalide (0 à 90 %).");
  if (whatsapp.length < 9 || whatsapp.length > 15) return fail("Numéro WhatsApp invalide : indicatif pays + numéro, ex. 254707898058.");
  const values: [string, unknown][] = [
    ["usd_kes_rate", rate], ["delivery_usd", delivery], ["free_delivery_from_usd", free],
    ["bundle_discount", Math.round(discount) / 100], ["whatsapp", whatsapp],
  ];
  await tx(async (c) => {
    for (const [k, v] of values) {
      await c.query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [k, JSON.stringify(v)]);
    }
  });
  refreshCatalog();
  return json({ settings: await readSettings() });
}
