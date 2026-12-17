// Formatting helpers shared by admin server pages and client components.
export const usd = (v: number | string) => {
  const n = Number(v);
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
export const fmtDate = (d: string | Date, time = false) =>
  new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "Africa/Nairobi" });
export const bytes = (n?: number) => (!n ? "" : n > 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} Go` : n > 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} Mo` : `${Math.ceil(n / 1024)} Ko`);
/** wa.me link for a customer phone (Kenyan 07… numbers get 254). */
export function waTo(phone: string | null | undefined, text: string) {
  let d = (phone || "").replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(d)) d = `254${d.slice(1)}`;
  if (d.length < 9) return null;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
