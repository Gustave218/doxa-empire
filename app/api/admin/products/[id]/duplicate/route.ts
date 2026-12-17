import { adminApi, insertProduct, isUuid, normalizeProduct, refreshCatalog } from "@/lib/server/admin";
import { one } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import type { ProductRow } from "@/lib/server/catalog";

// Copy of a product, hidden until you edit and publish it.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return fail("Produit introuvable.", 404);
  const p = await one<ProductRow>("SELECT * FROM products WHERE id = $1", [id]);
  if (!p) return fail("Produit introuvable.", 404);
  const r = await normalizeProduct({ ...p, name: `${p.name} (copie)`, slug: `${p.slug}-copie`, active: false });
  if (r.error) return fail(r.error, 422);
  const newId = await insertProduct(r.value!);
  refreshCatalog();
  return json({ id: newId });
}
