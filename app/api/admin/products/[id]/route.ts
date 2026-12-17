import { adminApi, isUuid, normalizeProduct, ordersWith, refreshCatalog, updateProduct } from "@/lib/server/admin";
import { one, q } from "@/lib/server/db";
import { removeIfUnused } from "@/lib/server/files";
import { body, fail, json } from "@/lib/server/http";
import type { ProductRow } from "@/lib/server/catalog";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return fail("Produit introuvable.", 404);
  const before = await one<ProductRow>("SELECT * FROM products WHERE id = $1", [id]);
  if (!before) return fail("Produit introuvable.", 404);
  const r = await normalizeProduct(await body(req), id);
  if (r.error) return fail(r.error, 422);
  if (before.slug !== r.value!.slug && (await ordersWith(before.slug)) > 0) {
    r.value!.slug = before.slug; // keep links of existing orders working
  }
  await updateProduct(id, r.value!);
  refreshCatalog();
  return json({ id, slug: r.value!.slug });
}

/** Quick changes from the list: show/hide, display order, stock. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return fail("Produit introuvable.", 404);
  const b = await body(req);
  if (typeof b.active === "boolean") await q("UPDATE products SET active = $2, updated_at = now() WHERE id = $1", [id, b.active]);
  if (Number.isInteger(b.position)) await q("UPDATE products SET position = $2, updated_at = now() WHERE id = $1", [id, Math.max(0, Math.min(9999, b.position))]);
  refreshCatalog();
  return json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return fail("Produit introuvable.", 404);
  const p = await one<ProductRow>("SELECT * FROM products WHERE id = $1", [id]);
  if (!p) return fail("Produit introuvable.", 404);
  const n = await ordersWith(p.slug);
  if (n > 0) {
    return fail(`Ce produit figure dans ${n} commande${n > 1 ? "s" : ""}. Masquez-le plutôt : il disparaît du site mais reste accessible à ceux qui l’ont acheté.`, 409);
  }
  await q("DELETE FROM products WHERE id = $1", [id]);
  await removeIfUnused([...p.images, p.thumb, p.file_path, p.video_path, p.preview_path], async (ref) =>
    !!(await one(
      `SELECT 1 FROM products WHERE $1 = ANY(images) OR thumb = $1 OR file_path = $1 OR video_path = $1 OR preview_path = $1 LIMIT 1`, [ref])));
  refreshCatalog();
  return json({ ok: true });
}
