import type { Metadata } from "next";
import "./admin.css";
import { adminPage } from "@/lib/server/admin";
import { one } from "@/lib/server/db";
import { AdminShell } from "./ui";

export const metadata: Metadata = { title: "Tableau de bord", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await adminPage();
  const c = await one<{ pending: number; enquiries: number }>(
    `SELECT (SELECT count(*) FROM orders WHERE status = 'pending')::int AS pending,
            (SELECT count(*) FROM enquiries WHERE status = 'new')::int AS enquiries`);
  return (
    <AdminShell email={admin.email} name={admin.name} counts={c ?? { pending: 0, enquiries: 0 }}>
      {children}
    </AdminShell>
  );
}
