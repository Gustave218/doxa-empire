// Order history kept in the browser until a real order backend is connected.
// Stored per signed in user (or "invite" when not signed in).
// Payment is manual for now: an order is sent to Doxa Empire on WhatsApp and
// stays "En attente de paiement" until the team confirms the payment.

export type Order = { id: string; date: string; title: string; amount: string; slugs: string[]; status: string; paid?: boolean };

const KEY = "doxa-orders";
let owner = "invite";
export const setOrderOwner = (id: string | null | undefined) => { owner = id || "invite"; };

export const PENDING = "En attente de paiement";

function readAll(): Record<string, Order[]> {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

export function getOrders(): Order[] {
  return readAll()[owner] ?? [];
}

export const newOrderId = () => "DX" + Date.now().toString(36).toUpperCase().slice(-6);

export function saveOrder(o: { id: string; title: string; amount: string; slugs: string[] }) {
  const all = readAll();
  const list = (all[owner] ?? []).filter((x) => x.id !== o.id);
  list.unshift({ id: o.id, date: new Date().toISOString(), title: o.title, amount: o.amount, slugs: o.slugs, status: PENDING });
  all[owner] = list;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
}
