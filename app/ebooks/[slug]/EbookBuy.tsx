"use client";

import { useState } from "react";
import { money } from "@/lib/catalog";
import { useCatalog } from "@/components/CatalogProvider";
import { useCart } from "@/components/CartProvider";
import { PayButtons, lineFor } from "@/components/Pay";
import { useLibrary } from "@/components/useLibrary";
import { BagIcon, CheckIcon } from "@/components/Icons";

export function EbookBuy({ slug }: { slug: string }) {
  const { bySlug } = useCatalog();
  const p = bySlug(slug)!;
  const { currency, add } = useCart();
  const [added, setAdded] = useState(false);
  const owned = useLibrary().owns(slug);
  if (owned) {
    return <a className="btn btn-block" href={`/api/files/ebook/${slug}`}><CheckIcon size={16} /> Télécharger votre exemplaire</a>;
  }
  return (
    <div className="ebook-buy">
      <p className="pdp-price">{money(p.price[currency], currency)}</p>
      <PayButtons order={{ lines: [lineFor(p, 1, currency)!], currency, total: p.price[currency] }} title={`${p.name} (ebook)`} />
      <p className="manual-pay-note">L’ebook vous est envoyé sur WhatsApp dès que le paiement est confirmé.</p>
      <button className={`btn btn-outline btn-block ${added ? "added" : ""}`} onClick={() => { add({ slug, qty: 1 }); setAdded(true); setTimeout(() => setAdded(false), 1400); }}>
        {added ? <><CheckIcon size={16} /> Ajouté au panier</> : <><BagIcon size={16} /> Ajouter au panier</>}
      </button>
    </div>
  );
}
