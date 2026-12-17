import { adminApi, csv } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import type { OrderItem } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const day = (d: string) => new Date(d).toISOString().slice(0, 16).replace("T", " ");

// CSV exports for Excel / Google Sheets.
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { error } = await adminApi();
  if (error) return error;
  const { kind } = await params;
  let rows: (string | number | null)[][];
  if (kind === "commandes") {
    const data = await q<{ id: string; created_at: string; status: OrderStatus; currency: string; total: string; total_usd: string; delivery: string | null; items: OrderItem[]; customer: Record<string, string>; email: string | null }>(
      `SELECT o.*, u.email FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC`);
    rows = [["Référence", "Date", "Statut", "Client", "Téléphone", "Email", "Compte", "Articles", "Devise", "Livraison", "Total", "Total USD", "Adresse"],
      ...data.map((o) => [o.id, day(o.created_at), STATUS_LABEL[o.status], o.customer?.name ?? "", o.customer?.phone ?? "", o.customer?.email ?? "", o.email,
        o.items.map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} x${i.qty}`).join(" | "), o.currency, o.delivery, Number(o.total), Number(o.total_usd), o.customer?.address ?? ""])];
  } else if (kind === "clients") {
    const data = await q<{ name: string; email: string; phone: string | null; created_at: string; orders: number; spent: string }>(
      `SELECT u.name, u.email, u.phone, u.created_at,
              count(o.id)::int AS orders, COALESCE(sum(o.total_usd) FILTER (WHERE o.status IN ('paid','shipped','delivered')), 0)::text AS spent
         FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC`);
    rows = [["Nom", "Email", "Téléphone", "Inscrit le", "Commandes", "Dépensé (USD)"],
      ...data.map((u) => [u.name, u.email, u.phone, day(u.created_at), u.orders, Number(u.spent)])];
  } else if (kind === "demandes") {
    const data = await q<{ id: string; status: string; created_at: string; data: Record<string, string | string[]> }>("SELECT * FROM enquiries ORDER BY created_at DESC");
    rows = [["N°", "Date", "Statut", "Nom", "Nationalité", "WhatsApp", "Email", "École", "Arrivée", "Services", "Message"],
      ...data.map((e) => [e.id, day(e.created_at), e.status, String(e.data.name ?? ""), String(e.data.nationality ?? ""), String(e.data.whatsapp ?? ""), String(e.data.email ?? ""),
        String(e.data.school ?? ""), String(e.data.arrival ?? ""), Array.isArray(e.data.services) ? e.data.services.join(", ") : "", String(e.data.message ?? "")])];
  } else return new Response("Not found", { status: 404 });
  return new Response(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="doxa-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
