"use client";

// Payment is MANUAL for now: card and mobile money gateways are not connected
// yet. Both buttons open a popup that says so and offers a green "Payer
// manuellement" button. It opens WhatsApp with the order already written
// (items, prices, total, links, reference) so the customer just presses send.
// The order is also saved on the server (POST /api/orders, prices re-checked
// there) so it appears in the admin dashboard and in "Mes commandes".
// When a gateway is connected, replace the popup body with the real payment.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { money, productHref, type Currency, type Product } from "@/lib/catalog";
import { newOrderId } from "@/lib/orders";
import { waLink } from "@/lib/contact";
import { useCatalog } from "./CatalogProvider";
import { CardMarks, MobileMarks, CloseIcon, CheckIcon, CardIcon, PhoneIcon } from "./Icons";

export type Method = "card" | "mobile";

/** One order line. slug/size/colour/bundle are what the server uses; name/unit are for display. */
export type PayLine = { name: string; qty: number; unit: number; url?: string; slug?: string; size?: string; colour?: string; bundle?: boolean };
export type PayOrder = {
  lines: PayLine[];
  currency: Currency;
  total: number;
  /** number = delivery cost included in total, null = to be confirmed, undefined = no delivery line */
  delivery?: number | null;
  customer?: { name?: string; phone?: string; email?: string; address?: string; notes?: string };
};

export const productUrl = productHref;

/** One order line for a catalogue product (name with size/colour, unit price, link). */
export function lineFor(p: Product | undefined, qty: number, currency: Currency, opts: { size?: string; colour?: string } = {}): PayLine | null {
  if (!p) return null;
  const extras = [opts.size && `Taille ${opts.size}`, opts.colour].filter(Boolean).join(", ");
  const kind = p.type === "ebook" ? " (ebook)" : p.type === "video" ? " (cours vidéo)" : "";
  return { slug: p.slug, size: opts.size, colour: opts.colour, name: `${p.name}${kind}${extras ? ` · ${extras}` : ""}`, qty, unit: p.price[currency], url: productHref(p) };
}

export function orderMessage(o: PayOrder, ref: string, origin: string) {
  const m = (v: number) => money(v, o.currency);
  const out = ["Bonjour Doxa Empire, je souhaite acheter :", ""];
  o.lines.forEach((l, i) => {
    out.push(`${i + 1}. ${l.name}${l.qty > 1 ? ` × ${l.qty}` : ""}`);
    out.push(`   Prix : ${m(l.unit)}${l.qty > 1 ? ` · Sous-total : ${m(l.unit * l.qty)}` : ""}`);
    if (l.url) out.push(`   ${origin}${l.url}`);
  });
  out.push("");
  if (o.delivery === null) out.push("Livraison : à confirmer");
  else if (typeof o.delivery === "number") out.push(`Livraison : ${o.delivery === 0 ? "offerte" : m(o.delivery)}`);
  out.push(`Total : ${m(o.total)}${o.delivery === null ? " (hors livraison)" : ""}`);
  out.push("", `Référence : ${ref}`);
  const c = o.customer;
  if (c?.name) out.push(`Nom : ${c.name}`);
  if (c?.phone) out.push(`Téléphone : ${c.phone}`);
  if (c?.email) out.push(`Email : ${c.email}`);
  if (c?.address) out.push(`Adresse de livraison : ${c.address}`);
  if (c?.notes) out.push(`Instructions : ${c.notes}`);
  return out.join("\n");
}

export function PayButtons({ order, title, disabled, onBeforeOpen, onOrdered }: {
  order: PayOrder | (() => PayOrder);
  title: string;
  disabled?: boolean;
  onBeforeOpen?: () => boolean;
  onOrdered?: (ref: string) => void;
}) {
  const [open, setOpen] = useState<{ method: Method; order: PayOrder } | null>(null);
  const start = (method: Method) => {
    if (onBeforeOpen && !onBeforeOpen()) return;
    setOpen({ method, order: typeof order === "function" ? order() : order });
  };
  return (
    <>
      <div className="pay-buttons">
        <button type="button" className="pay-btn" onClick={() => start("card")} disabled={disabled}>
          <span className="pay-btn-label"><CardIcon size={20} /> Payer par carte</span>
          <CardMarks height={20} />
        </button>
        <button type="button" className="pay-btn" onClick={() => start("mobile")} disabled={disabled}>
          <span className="pay-btn-label"><PhoneIcon size={20} /> Mobile money</span>
          <MobileMarks height={20} />
        </button>
      </div>
      {open && <ManualPayModal method={open.method} order={open.order} title={title} onClose={() => setOpen(null)} onOrdered={onOrdered} />}
    </>
  );
}

const WhatsAppGlyph = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z"/></svg>
);

function ManualPayModal({ method, order, title, onClose, onOrdered }: {
  method: Method; order: PayOrder; title: string; onClose: () => void; onOrdered?: (ref: string) => void;
}) {
  const [ref] = useState(newOrderId);
  const [sent, setSent] = useState(false);
  const [href, setHref] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const { settings } = useCatalog();
  const money_ = (v: number) => money(v, order.currency);

  useEffect(() => { setHref(waLink(orderMessage(order, ref, window.location.origin), settings.whatsapp)); }, [order, ref, settings.whatsapp]);

  const close = () => { onClose(); if (sent) onOrdered?.(ref); };

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>(".wa-pay-btn")?.focus();
    return () => { document.body.style.overflow = prev; };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const markSent = () => {
    if (!sent) {
      // keepalive: the request finishes even while WhatsApp takes over the screen.
      fetch("/api/orders", {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ref, title, currency: order.currency, withDelivery: order.delivery !== null && order.delivery !== undefined, customer: order.customer ?? {},
          lines: order.lines.map((l) => ({ slug: l.slug, qty: l.qty, size: l.size, colour: l.colour, bundle: l.bundle })),
        }),
      }).catch(() => {});
    }
    setSent(true);
  };

  const card = method === "card";
  // Rendered into <body> so it never nests inside a page form (e.g. checkout).
  return createPortal(
    <div className="modal-scrim" onClick={close}>
      <div className="modal manual-pay" role="dialog" aria-modal="true" aria-label="Payer manuellement" ref={box} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close} aria-label="Fermer"><CloseIcon size={20} /></button>

        {sent ? (
          <div className="modal-done">
            <span className="done-tick"><CheckIcon size={30} /></span>
            <h2 className="serif">Commande envoyée</h2>
            <p className="muted">Référence <strong>{ref}</strong> · {money_(order.total)}</p>
            <p className="muted small">Appuyez sur « Envoyer » dans WhatsApp. Nous vous répondons rapidement avec les détails du paiement
              {order.lines.some((l) => l.url?.startsWith("/shop/")) ? " et de la livraison" : ""}.</p>
            <a className="link small" href={href} target="_blank" rel="noopener noreferrer">WhatsApp ne s’est pas ouvert ? Réessayer</a>
            <button className="btn btn-block" onClick={close}>Terminé</button>
          </div>
        ) : (
          <>
            <div className="manual-pay-head">
              <span className="manual-pay-icon">{card ? <CardIcon size={22} /> : <PhoneIcon size={22} />}</span>
              <div>
                <p className="eyebrow">{card ? "Paiement par carte" : "Mobile money"}</p>
                <h2 className="serif modal-title">Bientôt disponible</h2>
              </div>
            </div>
            <p className="muted small manual-pay-text">
              {card
                ? "Le paiement par carte n’est pas encore disponible."
                : "Le paiement par mobile money (M-Pesa, Airtel Money, Orange Money) n’est pas encore disponible en ligne."}
              {" "}Payez manuellement : envoyez votre commande sur WhatsApp, nous vous confirmons le montant et comment payer.
            </p>

            <div className="manual-pay-summary">
              {order.lines.map((l, i) => (
                <div key={i} className="row-between">
                  <span>{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""}</span>
                  <span>{money_(l.unit * l.qty)}</span>
                </div>
              ))}
              {order.delivery !== undefined && (
                <div className="row-between muted">
                  <span>Livraison</span>
                  <span>{order.delivery === null ? "à confirmer" : order.delivery === 0 ? "offerte" : money_(order.delivery)}</span>
                </div>
              )}
              <div className="row-between manual-pay-total"><span>Total</span><span>{money_(order.total)}</span></div>
            </div>

            <a className="btn btn-block wa-pay-btn" href={href || undefined} target="_blank" rel="noopener noreferrer" onClick={markSent}>
              <WhatsAppGlyph /> Payer manuellement
            </a>
            <p className="manual-pay-note">WhatsApp s’ouvre avec votre commande déjà écrite.</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
