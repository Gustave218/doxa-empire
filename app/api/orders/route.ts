import { clientIp, getUser, limited } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { body, fail, json, str } from "@/lib/server/http";
import { priceOrder } from "@/lib/server/orders";

// Called when a customer presses "Payer manuellement" (the order is then sent on WhatsApp).
export async function POST(req: Request) {
  if (limited(`order:${await clientIp()}`, 30, 60 * 60 * 1000)) return fail("Trop de commandes. Réessayez plus tard.", 429);
  const b = await body(req);
  const id = str(b.id, 20).toUpperCase();
  if (!/^DX[0-9A-Z]{6,12}$/.test(id)) return fail("Référence invalide.");
  const currency = b.currency === "KES" ? "KES" : "USD";
  const lines = Array.isArray(b.lines) ? b.lines : [];
  const priced = await priceOrder(lines, currency, !!b.withDelivery);
  if (!priced.items.length) return fail("Commande vide.");
  const c = b.customer && typeof b.customer === "object" ? b.customer : {};
  const customer = {
    name: str(c.name, 120), phone: str(c.phone, 40), email: str(c.email, 200), address: str(c.address, 400), notes: str(c.notes, 400),
  };
  const user = await getUser();
  await q(
    `INSERT INTO orders (id, user_id, currency, subtotal, delivery, total, total_usd, items, customer)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING`,
    [id, user?.id ?? null, currency, priced.subtotal, priced.delivery, priced.total, priced.totalUsd,
      JSON.stringify(priced.items), JSON.stringify({ ...customer, email: customer.email || user?.email || "", name: customer.name || user?.name || "" })]);
  return json({ ok: true, id, total: priced.total });
}
