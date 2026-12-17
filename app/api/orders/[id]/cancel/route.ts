import { getUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { getOrder, setOrderStatus } from "@/lib/server/orders";

// A customer cancels their own order, only while the payment is not confirmed yet.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await getUser();
  if (!u) return fail("Connectez vous pour gérer vos commandes.", 401);
  const { id } = await params;
  const o = await getOrder(id);
  if (!o || o.user_id !== u.id) return fail("Commande introuvable.", 404);
  if (o.status !== "pending") {
    return fail("Cette commande est déjà payée : contactez-nous sur WhatsApp pour l’annuler.", 409);
  }
  await setOrderStatus(id, "cancelled");
  const stamp = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Nairobi" });
  await q("UPDATE orders SET admin_note = $2 || COALESCE(E'\\n' || admin_note, '') WHERE id = $1", [id, `Annulée par le client le ${stamp}.`]);
  return json({ ok: true });
}
