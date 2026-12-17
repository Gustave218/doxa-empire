"use client";

import type { OrderStatus } from "@/lib/orders";
import { Ic } from "../icons";
import { useOrderStatus, type OrderCtx } from "./useOrderStatus";

/** Buttons right in the orders list: confirm payment, cancel, shipped, delivered. */
export function QuickActions({ o, status }: { o: OrderCtx; status: OrderStatus }) {
  const { change, busy } = useOrderStatus();
  if (status === "delivered" || status === "cancelled" || (status === "paid" && !o.physical)) return null;
  return (
    <div className="ad-quick">
      {status === "pending" && (
        <>
          <button className="ad-btn ad-btn-sm ad-btn-ok" disabled={busy} onClick={() => change(o, "paid")}><Ic.check size={15} /> Confirmer le paiement</button>
          <button className="ad-btn ad-btn-sm ad-btn-danger" disabled={busy} onClick={() => change(o, "cancelled")}>Annuler</button>
        </>
      )}
      {status === "paid" && (
        <>
          <button className="ad-btn ad-btn-sm" disabled={busy} onClick={() => change(o, "shipped")}><Ic.truck size={15} /> Marquer expédiée</button>
          <button className="ad-btn ad-btn-sm ad-btn-ok" disabled={busy} onClick={() => change(o, "delivered")}><Ic.check size={15} /> Marquer livrée</button>
        </>
      )}
      {status === "shipped" && (
        <button className="ad-btn ad-btn-sm ad-btn-ok" disabled={busy} onClick={() => change(o, "delivered")}><Ic.check size={15} /> Marquer livrée</button>
      )}
    </div>
  );
}
