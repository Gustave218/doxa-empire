import { adminApi } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  const { status } = await body(req);
  if (!/^\d+$/.test(id) || !["new", "contacted", "closed"].includes(status)) return fail("Requête invalide.");
  await q("UPDATE enquiries SET status = $2 WHERE id = $1", [id, status]);
  return json({ ok: true });
}
