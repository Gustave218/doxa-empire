import { getUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import type { OrderRow } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getUser();
  if (!u) return fail("Non connecté.", 401);
  const rows = await q<OrderRow>("SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100", [u.id]);
  return json({
    orders: rows.map((o) => ({
      id: o.id, status: o.status, currency: o.currency, total: Number(o.total), delivery: o.delivery === null ? null : Number(o.delivery),
      created_at: o.created_at, items: o.items.map((i) => ({ slug: i.slug, name: i.name, type: i.type, qty: i.qty, unit: i.unit, size: i.size, colour: i.colour })),
    })),
  });
}
