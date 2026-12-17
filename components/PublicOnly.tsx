"use client";

import { usePathname } from "next/navigation";

/** Hides the shop header, footer, cart and WhatsApp button inside the admin dashboard. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path === "/admin" || path.startsWith("/admin/") ? null : <>{children}</>;
}
