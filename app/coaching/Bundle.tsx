"use client";

import { useCart } from "@/components/CartProvider";
import { PayButtons } from "@/components/Pay";
import { money } from "@/lib/catalog";
import { useCatalog } from "@/components/CatalogProvider";
import { CheckIcon } from "@/components/Icons";

export function Bundle() {
  const { currency } = useCart();
  const { videos, settings } = useCatalog();
  if (videos.length < 2) return null;
  const full = videos.reduce((n, v) => n + v.price[currency], 0);
  const price = Math.round(full * (1 - settings.bundleDiscount));
  const pct = Math.round(settings.bundleDiscount * 100);
  return (
    <section className="bundle" id="bundle">
      <div className="wrap bundle-grid">
        <div>
          <p className="eyebrow gold">Pack accès complet</p>
          <h2 className="serif h2">Tous les cours. Un seul prix. <em>{pct} % d’économie.</em></h2>
          <ul className="ticks">
            {videos.map((v) => <li key={v.slug}><CheckIcon size={16} /> {v.name}</li>)}
            <li><CheckIcon size={16} /> Communauté WhatsApp privée</li>
            <li><CheckIcon size={16} /> Questions réponses en direct chaque mois</li>
          </ul>
        </div>
        <div className="bundle-card">
          <p className="muted-light small"><s>{money(full, currency)}</s></p>
          <p className="bundle-price serif">{money(price, currency)}</p>
          <p className="muted-light small">Un seul paiement · accès à vie</p>
          <PayButtons
            order={{ lines: [{ name: `Pack coaching accès complet (${videos.length} cours)`, qty: 1, unit: price, url: "/coaching#bundle", bundle: true }], currency, total: price }}
            title="Pack coaching accès complet"
          />
        </div>
      </div>
    </section>
  );
}
