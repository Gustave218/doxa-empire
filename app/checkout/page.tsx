"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useCart } from "@/components/CartProvider";
import { CartLines } from "@/components/CartLines";
import { money } from "@/lib/catalog";
import { PayButtons, lineFor, type PayLine, type PayOrder } from "@/components/Pay";
import { CountrySelect } from "@/components/CountrySelect";
import { ChatIcon } from "@/components/Icons";
import { waLink } from "@/lib/contact";
import { useCatalog } from "@/components/CatalogProvider";

export default function CheckoutPage() {
  const { lines, subtotal, delivery, total, currency, hasPhysical, clear, ready } = useCart();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paid, setPaid] = useState<string | null>(null);
  const auth = useAuth();
  const { bySlug, settings } = useCatalog();
  const router = useRouter();
  const mustLogin = auth.configured && auth.ready && !auth.user;
  useEffect(() => { if (mustLogin && !paid) router.replace("/connexion?next=/checkout"); }, [mustLogin, paid, router]);

  function validate() {
    const form = document.getElementById("details") as HTMLFormElement;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const e: Record<string, string> = {};
    if (!d.name?.trim()) e.name = "Indiquez votre nom complet.";
    if (!/^\S+@\S+\.\S+$/.test(d.email || "")) e.email = "Indiquez un email valide.";
    if (!/^\+?[0-9 ]{9,16}$/.test(d.phone || "")) e.phone = "Indiquez un numéro de téléphone.";
    if (hasPhysical && !d.country) e.country = "Choisissez votre pays.";
    if (hasPhysical && !d.city?.trim()) e.city = "Indiquez votre ville.";
    if (hasPhysical && !d.street?.trim()) e.street = "Indiquez votre adresse.";
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(`k-${first}`)?.focus();
    return !first;
  }

  if (!ready || !auth.ready || (mustLogin && !paid)) return null;

  if (paid) {
    return (
      <div className="wrap section narrow center">
        <p className="eyebrow">Commande envoyée · {paid}</p>
        <h1 className="serif h1">Merci. Asante sana.</h1>
        <p className="lede">Votre commande a été envoyée sur WhatsApp. Nous vous répondons rapidement avec les détails du paiement et de la livraison.</p>
        <p className="muted small">Vous n’avez pas envoyé le message ? <a className="link" href={waLink(`Bonjour Doxa Empire, je reviens pour ma commande ${paid}.`, settings.whatsapp)} target="_blank" rel="noopener noreferrer">Écrivez-nous sur WhatsApp</a></p>
        <div className="cta-row center-row">
          <Link href="/commandes" className="btn btn-outline">Mes commandes</Link>
          <Link href="/shop" className="btn">Continuer mes achats</Link>
        </div>
      </div>
    );
  }

  if (!lines.length) {
    return (
      <div className="wrap section narrow center">
        <h1 className="serif h1">Rien à payer</h1>
        <p className="muted">Votre panier est vide.</p>
        <Link href="/shop" className="btn">Aller à la boutique</Link>
      </div>
    );
  }

  const err = (k: string) => errors[k] && <span className="error">{errors[k]}</span>;

  // Built when a payment button is pressed, so it includes what was typed in the form.
  const buildOrder = (): PayOrder => {
    const form = document.getElementById("details") as HTMLFormElement;
    const d = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const address = [d.street, d.city, d.country].map((x) => x?.trim()).filter(Boolean).join(", ");
    return {
      lines: lines.map((l) => lineFor(bySlug(l.slug), l.qty, currency, { size: l.size, colour: l.colour })).filter(Boolean) as PayLine[],
      currency, total, delivery: hasPhysical ? delivery : undefined,
      customer: { name: d.name?.trim(), phone: d.phone?.trim(), email: d.email?.trim(), address: hasPhysical ? address : undefined, notes: d.notes?.trim() },
    };
  };

  return (
    <div className="wrap section-sm">
      <div className="page-head">
        <h1 className="serif h1">Paiement</h1>
        <p className="muted small"><ChatIcon size={16} /> Paiement manuel via WhatsApp</p>
      </div>
      <div className="cart-layout">
        <form id="details" className="checkout-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend className="step"><span>1</span> Coordonnées</legend>
            <div className="field"><label htmlFor="k-name">Nom complet</label><input id="k-name" name="name" autoComplete="name" defaultValue={auth.user?.name} aria-invalid={!!errors.name} />{err("name")}</div>
            <div className="two">
              <div className="field"><label htmlFor="k-email">Email</label><input id="k-email" name="email" type="email" autoComplete="email" defaultValue={auth.user?.email} aria-invalid={!!errors.email} />{err("email")}</div>
              <div className="field"><label htmlFor="k-phone">Téléphone / WhatsApp</label><input id="k-phone" name="phone" type="tel" autoComplete="tel" defaultValue={auth.user?.phone ?? ""} placeholder="+254 7…" aria-invalid={!!errors.phone} />{err("phone")}</div>
            </div>
          </fieldset>

          {hasPhysical && (
            <fieldset>
              <legend className="step"><span>2</span> Livraison</legend>
              <div className="field"><label htmlFor="k-country">Pays</label><CountrySelect id="k-country" name="country" invalid={!!errors.country} />{err("country")}</div>
              <div className="field"><label htmlFor="k-city">Ville</label><input id="k-city" name="city" autoComplete="address-level2" placeholder="Nairobi, Kinshasa…" aria-invalid={!!errors.city} />{err("city")}</div>
              <div className="field"><label htmlFor="k-street">Adresse détaillée (quartier, rue, immeuble, appartement)</label><input id="k-street" name="street" autoComplete="street-address" aria-invalid={!!errors.street} />{err("street")}</div>
              <div className="field"><label htmlFor="k-notes">Instructions de livraison (facultatif)</label><input id="k-notes" name="notes" placeholder="Code du portail, point de repère…" /></div>
            </fieldset>
          )}

          <fieldset>
            <legend className="step"><span>{hasPhysical ? 3 : 2}</span> Paiement</legend>
            <p className="muted small">Choisissez comment payer {money(total, currency)}.</p>
            <PayButtons
              order={buildOrder}
              title={`Commande Doxa Empire · ${lines.length} ${lines.length === 1 ? "article" : "articles"}`}
              onBeforeOpen={validate}
              onOrdered={(ref) => { clear(); setPaid(ref); window.scrollTo(0, 0); }}
            />
          </fieldset>
        </form>

        <aside className="summary">
          <h2 className="serif h3">Dans votre panier</h2>
          <CartLines compact />
          <dl>
            <div><dt>Sous total</dt><dd>{money(subtotal, currency)}</dd></div>
            {hasPhysical && <div><dt>Livraison</dt><dd>{delivery === 0 ? "Offerte" : money(delivery, currency)}</dd></div>}
            <div className="grand"><dt>Total</dt><dd>{money(total, currency)}</dd></div>
          </dl>
          <Link href="/cart" className="link small">Modifier le panier</Link>
        </aside>
      </div>
    </div>
  );
}
