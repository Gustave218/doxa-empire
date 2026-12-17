import { adminPage, productCategories as categories } from "@/lib/server/admin";
import { readSettings } from "@/lib/server/catalog";
import type { ProductType } from "@/lib/catalog";
import { PageHead } from "../../PageHead";
import { ProductForm } from "../ProductForm";
import { emptyForm } from "../form-data";

export const dynamic = "force-dynamic";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await adminPage();
  const t = (await searchParams).type;
  const type = t === "physical" || t === "ebook" || t === "video" ? (t as ProductType) : null;
  const [settings, cats] = await Promise.all([readSettings(), categories()]);
  return (
    <>
      <PageHead title="Nouveau produit" back={{ href: "/admin/produits", label: "Produits" }} />
      <ProductForm key={type ?? "pick"} initial={emptyForm(type)} rate={settings.usdKesRate} categories={cats} />
    </>
  );
}

