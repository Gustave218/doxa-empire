import { getUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import type { OrderRow } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

// The signed-in customer's orders, with what the status tracker needs.
export async function GET() {
  const u = await getUser();
  if (!u) return fail("Non connecté.", 401);
  const rows = await q<OrderRow>("SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100", [u.id]);
  return json({
    orders: rows.map((o) => ({
      id: o.id, status: o.status, currency: o.currency,
      subtotal: Number(o.subtotal), total: Number(o.total), delivery: o.delivery === null ? null : Number(o.delivery),
      created_at: o.created_at, paid_at: o.paid_at, updated_at: o.updated_at,
      cancelledByCustomer: o.status === "cancelled" && (o.admin_note ?? "").startsWith("Annulée par le client"),
      items: o.items.map((i) => ({ slug: i.slug, name: i.name, type: i.type, qty: i.qty, unit: i.unit, size: i.size, colour: i.colour, includes: i.includes })),
    })),
  });
}
