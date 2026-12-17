import { adminPage, listAdmins } from "@/lib/server/admin";
import { PageHead } from "../PageHead";
import { AdminsManager } from "./AdminsManager";

export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const me = await adminPage();
  const admins = await listAdmins();
  return (
    <>
      <PageHead title="Administrateurs" sub="Les personnes qui peuvent ouvrir ce tableau de bord." />
      <AdminsManager me={me.email} initial={admins} />
    </>
  );
}
