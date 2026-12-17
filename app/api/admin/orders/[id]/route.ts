import { adminApi } from "@/lib/server/admin";
import { one, q } from "@/lib/server/db";
import { body, fail, json, str } from "@/lib/server/http";
import { getOrder, setOrderStatus } from "@/lib/server/orders";
import { normEmail } from "@/lib/server/auth";

const STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];

// Change status (stock moves automatically), save the private note,
// or link the order to a customer account (so their course/ebook unlocks).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return fail("Commande introuvable.", 404);
  const b = await body(req);

  if (typeof b.admin_note === "string") await q("UPDATE orders SET admin_note = $2, updated_at = now() WHERE id = $1", [id, str(b.admin_note, 2000) || null]);

  if (typeof b.link_email === "string") {
    const email = normEmail(b.link_email);
    if (!email) await q("UPDATE orders SET user_id = NULL, updated_at = now() WHERE id = $1", [id]);
    else {
      const u = await one<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
      if (!u) return fail("Aucun compte avec cet email. Le client doit d’abord créer son compte.", 404);
      await q("UPDATE orders SET user_id = $2, updated_at = now() WHERE id = $1", [id, u.id]);
    }
  }

  if (typeof b.status === "string") {
    if (!STATUSES.includes(b.status)) return fail("Statut inconnu.");
    // Guest order paid: attach it to the account with the same email, if any.
    if (b.status !== "cancelled" && b.status !== "pending" && !order.user_id && order.customer?.email) {
      await q(`UPDATE orders SET user_id = u.id FROM users u WHERE orders.id = $1 AND u.email = lower($2)`, [id, String(order.customer.email)]);
    }
    await setOrderStatus(id, b.status);
  }
  return json({ order: await getOrder(id) });
}
