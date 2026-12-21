import Link from "next/link";
import { getCatalog } from "@/lib/server/catalog";
import { ProductCard } from "@/components/ProductCard";
import { EbookCover } from "@/components/Learn";
import { ArrowIcon, PlayIcon, CapIcon, HomeIcon, SunIcon, StarIcon, CardMarks, MobileMarks, LockIcon } from "@/components/Icons";

const pexels = (id: number, w: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const HERO_DRESS_A = pexels(16136340, 900);
const HERO_DRESS_B = pexels(15957898, 700);

const SERVICES = [
  { href: "/shop", n: "01", t: "Shop", d: "Découvrez nos produits de qualité : robes élégantes, sandales en cuir et sandales maasaï faites main.", img: "/brand/doxa-empire-logo.webp", tone: "c-shop", cta: "Découvrir la sélection" },
  { href: "/coaching", n: "02", t: "Coaching", d: "Cours vidéo pour vendre en ligne, faire du marketing et importer.", img: "/thumbs/vendre.jpg", tone: "c-coach", cta: "Voir un extrait" },
  { href: "/ebooks", n: "03", t: "Ebooks", d: "Des guides courts et pratiques à lire ce soir et appliquer demain.", img: null, tone: "c-books", cta: "Parcourir la bibliothèque" },
  { href: "/travel", n: "04", t: "Voyage et installation", d: "Accueil à l'aéroport, logement et vacances à Nairobi pour étudiants et familles, et aide pour acheter un appartement au Kenya.", img: "/travel/plane.jpg", tone: "c-travel", cta: "Préparer votre arrivée" },
];

const QUOTES = [
  ["Grâce au cours Vendre en ligne, j’ai ouvert ma boutique et fait mes premières ventes en ligne en moins d’un mois.", "Grace M., Nairobi"],
  ["Ils m'ont accueilli à JKIA à 2 h du matin et ma chambre était prête. Je me suis senti chez moi dès le premier jour.", "Patrick K., étudiant venu de Goma"],
  ["Les sandales perlées sont encore plus belles en vrai. On me les complimente partout.", "Aisha O., Mombasa"],
];

export default async function Home() {
  const { shopProducts, ebooks } = await getCatalog();
  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1 className="serif display-xxl">Doxa Empire<br /><em>Mode, formation et voyage.</em></h1>
            <p className="lede">Des vêtements de qualité, des formations pour lancer et faire grandir votre business, et un accompagnement complet pour étudier, vivre ou voyager à Nairobi. Tout au même endroit.</p>
            <div className="cta-row">
              <Link href="/shop" className="btn">Voir la collection</Link>
              <Link href="#services" className="btn btn-outline">Nos services</Link>
            </div>
            <p className="hero-rating"><StarIcon /><StarIcon /><StarIcon /><StarIcon /><StarIcon /> <span>Plus de 2 400 clients satisfaits en Afrique de l’Est</span></p>
          </div>
          <div className="hero-art">
            {/* African print dresses: free Pexels photos (Kweku Ikon; Briant Stanley La Légende), served by the Pexels CDN. */}
            <div className="hero-img a">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_DRESS_A} alt="Femme souriante en robe en pagne africain coloré" style={{ objectPosition: "50% 18%" }} fetchPriority="high" />
            </div>
            <div className="hero-img b">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_DRESS_B} alt="Femme en robe en pagne africain coloré" style={{ objectPosition: "50% 18%" }} />
            </div>
            <div className="hero-float">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/samples/p2.webp" alt="" />
              <div><p className="serif">Babouche massaï</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Services overview ---------- */}
      <section className="wrap section" id="services">
        <div className="section-head">
          <div>
            <p className="eyebrow">Ce que nous faisons</p>
            <h2 className="serif h2">Quatre services. Une même exigence.</h2>
          </div>
          <p className="muted head-note">Choisissez une porte. Chacune mène plus loin.</p>
        </div>
        <div className="svc-cards">
          {SERVICES.map((s) => (
            <Link key={s.href} href={s.href} className={`svc-card ${s.tone ?? ""}`}>
              {s.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <span className="svc-card-media">
                  <img src={s.img} alt="" className="svc-card-img" />
                  {s.tone === "c-travel" && <img src="/travel/stay.jpg" alt="" className="stay-inset" />}
                </span>
              ) : (
                <span className="svc-card-art" aria-hidden>
                  {s.tone === "c-coach" && <PlayIcon size={56} />}
                  {s.tone === "c-books" && <span className="mini-covers">{ebooks.slice(0, 3).map((e) => <EbookCover key={e.slug} p={e} />)}</span>}
                  {s.tone === "c-travel" && <span className="travel-icons"><CapIcon size={34} /><HomeIcon size={34} /><SunIcon size={34} /></span>}
                </span>
              )}
              <span className="svc-card-body">
                <span className="serif svc-t">{s.t}</span>
                <span className="svc-d">{s.d}</span>
                <span className="svc-cta">{s.cta} <ArrowIcon size={16} /></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Shop teaser ---------- */}
      <section className="tint section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Shop</p>
              <h2 className="serif h2">Découvrez nos produits de qualité</h2>
            </div>
            <Link href="/shop" className="link-arrow">Visiter la boutique</Link>
          </div>
          <div className="prod-row" aria-label="Nos produits">
            {shopProducts.map((p) => <div key={p.slug} className="prod-slide"><ProductCard p={p} /></div>)}
          </div>
        </div>
      </section>

      {/* ---------- Coaching teaser ---------- */}
      <section className="dark-band section">
        <div className="wrap split">
          <div>
            <p className="eyebrow gold">Coaching</p>
            <h2 className="serif h2">Apprenez avec ceux qui <em>vendent chaque jour.</em></h2>
            <p className="lede light">De votre première vente en ligne à l’importation depuis le Bangladesh, chaque cours est pratique, local et pensé pour votre téléphone.</p>
            <Link href="/coaching" className="btn btn-gold">Voir tous les cours</Link>
          </div>
        </div>
      </section>

      {/* ---------- Ebooks + Travel ---------- */}
      <section className="wrap section duo">
        <Link href="/ebooks" className="duo-card books">
          <p className="eyebrow">Ebooks</p>
          <h2 className="serif h2">Une bibliothèque pour bâtisseurs</h2>
          <p className="muted">{ebooks.length} guides sur les prix, la vente sur WhatsApp, l’approvisionnement et la comptabilité. Envoyés dès la confirmation du paiement.</p>
          <div className="duo-covers">{ebooks.slice(0, 4).map((e) => <EbookCover key={e.slug} p={e} />)}</div>
          <span className="link-arrow">Voir les ebooks</span>
        </Link>
        <Link href="/travel" className="duo-card travel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/travel/plane.jpg" alt="" className="travel-bg" loading="lazy" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/travel/stay.jpg" alt="Appartement confortable" className="stay-inset big" loading="lazy" />
          <div className="boarding">
            <span><small>De</small><strong>FIH</strong><em>Kinshasa</em></span>
            <span className="boarding-mid" aria-hidden>✈</span>
            <span><small>À</small><strong>NBO</strong><em>Nairobi</em></span>
          </div>
          <p className="eyebrow gold">Voyage et installation</p>
          <h2 className="serif h2">Karibu Nairobi</h2>
          <p>Étudiants, familles qui s’installent et vacanciers à Nairobi. Accueil à l’aéroport, logement, carte SIM et banque.</p>
          <ul className="duo-tags"><li>Étudiants</li><li>Installation</li><li>Vacances</li><li>Accueil aéroport</li><li>Logement</li><li>Immobilier</li></ul>
          <span className="link-arrow light">Préparer votre arrivée</span>
        </Link>
      </section>

      {/* ---------- Testimonials ---------- */}
      <section className="tint section">
        <div className="wrap">
          <div className="section-head center"><p className="eyebrow">Témoignages</p><h2 className="serif h2">Notre communauté</h2></div>
          <div className="quotes">
            {QUOTES.map(([q, who]) => (
              <figure key={who} className="quote">
                <p className="stars"><StarIcon /><StarIcon /><StarIcon /><StarIcon /><StarIcon /></p>
                <blockquote className="serif">“{q}”</blockquote>
                <figcaption>{who}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Pay strip ---------- */}
      <section className="wrap section-sm">
        <div className="pay-strip">
          <div className="pay-strip-head">
            <span className="pay-strip-icon"><LockIcon size={16} /></span>
            <div>
              <p className="serif h3">Payez comme vous voulez</p>
              <p className="pay-strip-sub">Carte et mobile money bientôt en ligne. En attendant, commandez et payez facilement via WhatsApp.</p>
            </div>
          </div>
          <div className="pay-strip-groups">
            <div className="pay-group">
              <span className="pay-group-label">Carte bancaire</span>
              <CardMarks height={22} />
            </div>
            <div className="pay-group">
              <span className="pay-group-label">Mobile money</span>
              <MobileMarks height={22} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
