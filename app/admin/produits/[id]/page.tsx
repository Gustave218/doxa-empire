import { notFound } from "next/navigation";
import { adminPage, isUuid, ordersWith, productCategories as categories } from "@/lib/server/admin";
import { one } from "@/lib/server/db";
import { readSettings, type ProductRow } from "@/lib/server/catalog";
import { PageHead } from "../../PageHead";
import { ProductForm } from "../ProductForm";
import { rowToForm } from "../form-data";

export const dynamic = "force-dynamic";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const row = await one<ProductRow>("SELECT * FROM products WHERE id = $1", [id]);
  if (!row) notFound();
  const [settings, cats, n] = await Promise.all([readSettings(), categories(), ordersWith(row.slug)]);
  return (
    <>
      <PageHead title={row.name} back={{ href: "/admin/produits", label: "Produits" }}
        sub={n ? `Présent dans ${n} commande${n > 1 ? "s" : ""} · modifié le ${new Date(row.updated_at).toLocaleDateString("fr-FR")}` : `Modifié le ${new Date(row.updated_at).toLocaleDateString("fr-FR")}`} />
      <ProductForm key={row.id + row.updated_at} id={row.id} initial={rowToForm(row)} rate={settings.usdKesRate} categories={cats} />
    </>
  );
}
