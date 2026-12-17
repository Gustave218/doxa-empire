// Order references. Orders themselves are stored on the server (table `orders`).
export const newOrderId = () => {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => (b % 36).toString(36)).join("");
  return ("DX" + Date.now().toString(36).slice(-4) + rand).toUpperCase();
};

export type OrderStatus = "pending" | "paid" | "shipped" | "delivered" | "cancelled";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "En attente de paiement",
  paid: "Payée",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};
