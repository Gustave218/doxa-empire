import { adminApi, insertProduct, normalizeProduct, refreshCatalog } from "@/lib/server/admin";
import { body, fail, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const { error } = await adminApi();
  if (error) return error;
  const r = await normalizeProduct(await body(req));
  if (r.error) return fail(r.error, 422);
  const id = await insertProduct(r.value!);
  refreshCatalog();
  return json({ id, slug: r.value!.slug });
}
