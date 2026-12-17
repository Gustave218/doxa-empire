"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrderStatus } from "@/lib/orders";
import { api, useUi } from "../ui";

export type OrderCtx = { id: string; total: string; customer: string; physical: boolean; digital: boolean };

/** Changes an order's status after a clear confirmation (payment, cancel, delivered…). */
export function useOrderStatus() {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [busy, setBusy] = useState(false);

  async function change(o: OrderCtx, to: OrderStatus) {
    const ask: Partial<Record<OrderStatus, Parameters<typeof confirm>[0]>> = {
      paid: {
        title: `Paiement de ${o.total} reçu ?`,
        text: `Confirmez seulement si vous avez bien reçu l’argent de ${o.customer || "ce client"} (M-Pesa, Airtel, virement…).${o.physical ? " Le stock sera mis à jour." : ""}${o.digital ? " Ses cours / ebooks seront débloqués dans son compte." : ""}`,
        ok: "Oui, paiement reçu",
      },
      cancelled: {
        title: `Annuler la commande ${o.id} ?`,
        text: "Le stock retiré est remis en vente et les cours / ebooks de cette commande ne sont plus accessibles. Le client voit « Annulée » dans son compte.",
        ok: "Annuler la commande", danger: true,
      },
      delivered: { title: "Marquer comme livrée ?", text: "Le client verra « Livrée » dans le suivi de sa commande.", ok: "Oui, livrée" },
    };
    if (ask[to] && !(await confirm(ask[to]!))) return false;
    setBusy(true);
    try {
      await api(`/api/admin/orders/${o.id}`, "PATCH", { status: to });
      toast(to === "paid" ? `Paiement confirmé · ${o.id}` : to === "cancelled" ? `Commande ${o.id} annulée` : to === "delivered" ? `Commande ${o.id} livrée` : "Statut mis à jour");
      router.refresh();
      return true;
    } catch (e) { toast((e as Error).message, true); return false; }
    finally { setBusy(false); }
  }
  return { change, busy };
}
