"use client";

import { useState } from "react";
import { bySlug, money } from "@/lib/catalog";
import { useCart } from "@/components/CartProvider";
import { PayButtons, lineFor } from "@/components/Pay";
import { BagIcon, CheckIcon } from "@/components/Icons";

export function EbookBuy({ slug }: { slug: string }) {
  const p = bySlug(slug)!;
  const { currency, add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <div className="ebook-buy">
      <p className="pdp-price">{money(p.price[currency], currency)}</p>
      <PayButtons order={{ lines: [lineFor(slug, 1, currency)!], currency, total: p.price[currency] }} title={`${p.name} (ebook)`} />
      <p className="manual-pay-note">L’ebook vous est envoyé sur WhatsApp dès que le paiement est confirmé.</p>
      <button className={`btn btn-outline btn-block ${added ? "added" : ""}`} onClick={() => { add({ slug, qty: 1 }); setAdded(true); setTimeout(() => setAdded(false), 1400); }}>
        {added ? <><CheckIcon size={16} /> Ajouté au panier</> : <><BagIcon size={16} /> Ajouter au panier</>}
      </button>
    </div>
  );
}
