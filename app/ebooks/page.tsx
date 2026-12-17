import type { Metadata } from "next";
import { getCatalog } from "@/lib/server/catalog";
import { EbookCard, EbookCover } from "@/components/Learn";

export const metadata: Metadata = {
  title: "Ebooks",
  description: "Des ebooks courts et pratiques pour lancer, tarifer, promouvoir et approvisionner votre entreprise.",
};

export default async function EbooksPage() {
  const { ebooks } = await getCatalog();
  const [a, b, c] = ebooks;
  return (
    <>
      <section className="ebook-hero">
        <div className="wrap ebook-hero-grid">
          <div>
            <p className="eyebrow">Doxa Académie · Bibliothèque</p>
            <h1 className="serif display-xl">Lisez le ce soir.<br /><em>Appliquez le demain.</em></h1>
            <p className="lede">Des guides courts et sans blabla. En PDF et ePub, envoyés dès que votre paiement est confirmé.</p>
          </div>
          {a && (
            <div className="cover-stack" aria-hidden>
              {b && <div className="s1"><EbookCover p={b} size="lg" /></div>}
              {c && <div className="s2"><EbookCover p={c} size="lg" /></div>}
              <div className="s3"><EbookCover p={a} size="lg" /></div>
            </div>
          )}
        </div>
      </section>
      <section className="wrap section">
        <div className="ebook-grid">
          {ebooks.map((e) => <EbookCard key={e.slug} p={e} />)}
        </div>
      </section>
    </>
  );
}
