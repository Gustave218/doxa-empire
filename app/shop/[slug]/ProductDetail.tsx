"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPrice, maxQtyOf, minQtyOf, money } from "@/lib/catalog";
import { useCatalog } from "@/components/CatalogProvider";
import { useCart } from "@/components/CartProvider";
import { BagIcon, CheckIcon, MinusIcon, PlusIcon, StarIcon, TruckIcon, ReturnIcon, ShieldIcon } from "@/components/Icons";
import { PayButtons, lineFor } from "@/components/Pay";

export function ProductDetail({ slug }: { slug: string }) {
  const { bySlug } = useCatalog();
  const p = bySlug(slug)!;
  const { add, currency } = useCart();
  const router = useRouter();
  const [img, setImg] = useState(0);
  const [size, setSize] = useState<string | undefined>();
  const [colour, setColour] = useState(p.colours?.[0]);
  // Wholesale products start at their minimum quantity.
  const minQ = minQtyOf(p);
  const [qty, setQty] = useState(minQ);
  const [err, setErr] = useState("");
  const [added, setAdded] = useState(false);
  // Stock of the chosen size, or of the product itself when it has no sizes (undefined = not tracked).
  const stockFor = p.wholesale
    ? (p.sizes?.length ? p.sizes.find((s) => s.size === size)?.stock ?? maxQtyOf(p) : p.stock ?? maxQtyOf(p))
    : p.sizes?.length ? p.sizes.find((s) => s.stock > 0 && s.size === size)?.stock ?? 10 : Math.min(p.stock ?? 10, 10);
  const soldOut = p.sizes?.length ? p.sizes.every((s) => s.stock < minQ) : p.stock !== undefined && p.stock < minQ;
  const setQtyIn = (n: number) => setQty(Math.max(minQ, Math.min(stockFor, Math.floor(n) || minQ)));

  function check() {
    if (p.sizes?.length && !size) { setErr("Veuillez choisir une taille."); document.getElementById("sizes")?.focus(); return false; }
    setErr(""); return true;
  }
  function addToBag() {
    if (!check()) return;
    if (qty < minQ) { setQty(minQ); return; }
    add({ slug, size, colour, qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  return (
    <section className="wrap pdp">
      <div className="gallery">
        <div className="gallery-thumbs">
          {p.images!.map((src, i) => (
            <button key={src} className={i === img ? "on" : ""} onClick={() => setImg(i)} aria-label={`Voir l'image ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" />
            </button>
          ))}
        </div>
        <div className="gallery-main">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.images![img]} alt={p.name} />
          {p.badge && <span className="tag">{p.badge}</span>}
        </div>
      </div>

      <div className="pdp-info">
        <p className="eyebrow">{p.category}</p>
        <h1 className="serif pdp-title">{p.name}</h1>
        {p.rating && (
          <p className="rating big">
            {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} size={15} className={n <= Math.round(p.rating!) ? "" : "dim"} />)}
            <span>{p.rating.toFixed(1)}</span><span className="muted">· {p.reviews} avis</span>
          </p>
        )}
        <p className="pdp-price">
          {formatPrice(p.price, currency)}
          {p.was && <s>{formatPrice(p.was, currency)}</s>}
          {p.was && <span className="save">Économisez {money(p.was[currency] - p.price[currency], currency)}</span>}
        </p>
        {p.wholesale && (
          <p className="pdp-wholesale"><BagIcon size={16} /><span>Vente en gros · minimum <strong>{minQ}</strong> articles par commande</span></p>
        )}
        <p className="pdp-short">{p.short}</p>

        {p.colours && p.colours.length > 1 && (
          <div className="opt">
            <p className="opt-label">Couleur : <strong>{colour}</strong></p>
            <div className="opt-row">
              {p.colours.map((c) => <button key={c} className={`pill ${c === colour ? "on" : ""}`} onClick={() => setColour(c)} aria-pressed={c === colour}>{c}</button>)}
            </div>
          </div>
        )}

        {!!p.sizes?.length && (
          <div className="opt">
            <p className="opt-label">Taille{size && <> : <strong>{size}</strong></>}</p>
            <div className="opt-row" id="sizes" tabIndex={-1} role="radiogroup" aria-label="Taille" aria-invalid={!!err}>
              {p.sizes.map((s) => (
                <button key={s.size} role="radio" aria-checked={size === s.size} disabled={s.stock < minQ}
                  className={`size ${size === s.size ? "on" : ""}`} onClick={() => { setSize(s.size); setErr(""); setQty(minQ); }}>
                  {s.size}
                </button>
              ))}
            </div>
            {size && stockFor <= 3 && <p className="low">Plus que {stockFor} dans cette taille</p>}
            {err && <p className="error" role="alert">{err}</p>}
          </div>
        )}

        {!p.sizes?.length && p.stock !== undefined && p.stock > 0 && p.stock <= 3 && <p className="low">Plus que {p.stock} en stock</p>}

        <div className="buy-row">
          <div className="qty big" role="group" aria-label="Quantité">
            <button onClick={() => setQty((q) => Math.max(minQ, q - 1))} disabled={qty <= minQ} aria-label="Diminuer la quantité"><MinusIcon /></button>
            {p.wholesale
              ? <input type="number" inputMode="numeric" min={minQ} value={qty} aria-label="Quantité"
                  onChange={(e) => setQty(Number(e.target.value) || 0)} onBlur={() => setQtyIn(qty)} />
              : <span aria-live="polite">{qty}</span>}
            <button onClick={() => setQty((q) => Math.min(stockFor, q + 1))} disabled={qty >= stockFor} aria-label="Augmenter la quantité"><PlusIcon /></button>
          </div>
          <button className={`btn grow add-btn ${added ? "added" : ""}`} onClick={addToBag} disabled={soldOut}>
            {soldOut ? "Épuisé" : added ? <><CheckIcon size={18} /> Ajouté au panier</> : <><BagIcon size={18} /> Ajouter au panier · {money(p.price[currency] * qty, currency)}</>}
          </button>
        </div>

        <div className="express">
          <p className="opt-label">Paiement express</p>
          <PayButtons
            order={() => ({ lines: [lineFor(p, qty, currency, { size, colour })!], currency, total: p.price[currency] * qty, delivery: null })}
            title={`${p.name}${size ? ` · Taille ${size}` : ""} × ${qty}`}
            onBeforeOpen={check}
            disabled={soldOut}
          />
          <button className="link small" onClick={() => { if (check()) { add({ slug, size, colour, qty }); router.push("/checkout"); } }}>
            Ou ajouter au panier et passer à la caisse
          </button>
        </div>

        <ul className="assure">
          <li><TruckIcon size={20} /><span><strong>Livraison</strong> Nairobi le jour même avant 13 h · Reste du Kenya 2 à 4 jours</span></li>
          <li><ReturnIcon size={20} /><span><strong>Retours</strong> Échange gratuit sous 14 jours</span></li>
          <li><ShieldIcon size={20} /><span><strong>Paiement</strong> Commande et paiement via WhatsApp (carte et mobile money bientôt en ligne)</span></li>
        </ul>

        <details className="acc" open>
          <summary>Description</summary>
          <p>{p.description}</p>
        </details>
        <details className="acc">
          <summary>Détails et entretien</summary>
          <ul>{p.details?.map((d) => <li key={d}>{d}</li>)}</ul>
        </details>
        <details className="acc">
          <summary>Guide des tailles</summary>
          {p.category === "Robes"
            ? <p>XS 6 · S 8 · M 10 · L 12 · XL 14 (UK). Entre deux tailles ? Prenez la taille au dessus pour plus d’aisance.</p>
            : <p>Pointures EU. 37 = UK 4 · 38 = UK 5 · 39 = UK 6 · 40 = UK 6.5 · 41 = UK 7 · 42 = UK 8.</p>}
        </details>
      </div>
    </section>
  );
}
