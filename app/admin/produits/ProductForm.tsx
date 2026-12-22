"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { priceFromUsd, type Product, type ProductType } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import { EbookCover } from "@/components/Learn";
import { api, upload, useUi } from "../ui";
import { Ic } from "../icons";
import { bytes, usd } from "../lib";
import { formToPayload, type FormState } from "./form-data";

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);

const TYPE_INFO: Record<ProductType, { title: string; text: string; icon: (p: { size?: number }) => React.ReactNode; path: string }> = {
  physical: { title: "Article boutique", text: "Robe, sandales, babouches… avec photos, tailles et stock.", icon: Ic.bag, path: "/shop/" },
  video: { title: "Cours vidéo", text: "Formation avec extrait gratuit et vidéo complète réservée aux acheteurs.", icon: Ic.video, path: "/coaching#" },
  ebook: { title: "Ebook / PDF", text: "Guide en PDF, téléchargeable après confirmation du paiement.", icon: Ic.book, path: "/ebooks/" },
};
const SIZE_PRESETS: { label: string; sizes: string[] }[] = [
  { label: "XS → XL", sizes: ["XS", "S", "M", "L", "XL"] },
  { label: "S → XXL", sizes: ["S", "M", "L", "XL", "XXL"] },
  { label: "Pointures 36 → 42", sizes: ["36", "37", "38", "39", "40", "41", "42"] },
  { label: "Pointures 40 → 45", sizes: ["40", "41", "42", "43", "44", "45"] },
  { label: "Taille unique", sizes: ["Unique"] },
];
const PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#f0f0f3"/><g fill="none" stroke="#b9b9c0" stroke-width="6" stroke-linejoin="round"><rect x="95" y="150" width="110" height="90" rx="10"/><circle cx="125" cy="180" r="10"/><path d="m100 235 40-35 25 20 20-15 20 30"/></g><text x="150" y="285" font-family="sans-serif" font-size="18" fill="#8e8e96" text-anchor="middle">Ajoutez une photo</text></svg>')}`;
const COLOUR_PRESETS = ["Noir", "Blanc", "Ivoire", "Beige", "Marron", "Rouge", "Rose", "Bleu", "Vert", "Jaune", "Multicolore"];
const BADGES = ["Nouveau", "Best-seller", "Fait main", "Édition limitée", "Promo"];
const LEVELS = ["Débutant", "Intermédiaire", "Avancé", "Tous niveaux"];

export function ProductForm({ id, initial, rate, categories }: { id?: string; initial: FormState; rate: number; categories: string[] }) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [f, setF] = useState<FormState>(initial);
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [error, setError] = useState("");
  const [savedJson, setSavedJson] = useState(JSON.stringify(initial));
  const dirty = JSON.stringify(f) !== savedJson;
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const busyUpload = (d: number) => setUploads((u) => Math.max(0, u + d));

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const price = Number(String(f.price_usd).replace(",", "."));
  const was = Number(String(f.was_usd).replace(",", "."));
  const priceOk = f.price_usd !== "" && Number.isFinite(price) && price >= 0;
  const off = priceOk && was > price ? Math.round((1 - price / was) * 100) : 0;
  const slug = f.slugTouched ? f.slug : slugify(f.name);
  // "Plus d'options": folded by default; the button says how many are filled
  const [more, setMore] = useState(false);
  const filledExtras = [
    f.was_usd, f.badge, f.short,
    f.type === "physical" && f.colours.length, f.type === "physical" && f.details.some((d) => d.trim()), f.type === "physical" && f.wholesale,
    f.type === "ebook" && f.pages, f.type !== "physical" && f.chapters.some((c) => c.trim()), f.type === "ebook" && f.coverMode === "drawn",
    f.type === "video" && f.minutes, f.type === "video" && f.level, f.type === "video" && (f.preview_url || f.preview_path),
    f.slugTouched && f.slug !== slugify(f.name), f.position !== "0" && f.position !== "",
  ].filter(Boolean).length;

  // ---------- type picker (new product) ----------
  if (!f.type) {
    return (
      <div className="ad-card">
        <p className="ad-section-title">Que voulez-vous ajouter ?</p>
        <p className="ad-section-sub">Le formulaire s’adapte : vous ne remplissez que ce qui s’affiche sur la page du produit.</p>
        <div className="ad-types">
          {(Object.keys(TYPE_INFO) as ProductType[]).map((t) => {
            const T = TYPE_INFO[t];
            return (
              <Link key={t} href={`/admin/produits/nouveau?type=${t}`} className="ad-type" replace>
                <span className="ic"><T.icon size={20} /></span>
                <span><strong>{T.title}</strong><span>{T.text}</span></span>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }
  const type = f.type;

  async function save() {
    setError("");
    if (uploads) { setError("Attendez la fin de l’envoi des fichiers."); return; }
    setSaving(true);
    try {
      const payload = { ...formToPayload(f), slug };
      const r = id
        ? await api<{ id: string; slug: string }>(`/api/admin/products/${id}`, "PUT", payload)
        : await api<{ id: string; slug: string }>("/api/admin/products", "POST", payload);
      const next = { ...f, slug: r.slug, slugTouched: true };
      setF(next);
      setSavedJson(JSON.stringify(next));
      if (!id) {
        toast(f.active ? "Produit ajouté et en ligne" : "Produit ajouté (masqué)");
        router.replace(`/admin/produits/${r.id}`);
      } else {
        toast("Modifications enregistrées");
      }
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  async function cancel() {
    if (dirty && !(await confirm({ title: "Quitter sans enregistrer ?", text: "Vos modifications seront perdues.", ok: "Quitter", danger: true }))) return;
    setSavedJson(JSON.stringify(f));
    router.push("/admin/produits");
  }

  // ---------- preview product ----------
  const preview: Product = {
    slug: slug || "apercu", type, name: f.name || "Nom du produit", short: f.short, description: f.description,
    price: priceFromUsd(priceOk ? price : 0, rate),
    was: off ? priceFromUsd(was, rate) : undefined,
    category: f.category || undefined, badge: f.badge || undefined,
    images: f.images.length ? f.images : [PLACEHOLDER],
    colours: f.colours, pages: Number(f.pages) || undefined, cover: f.coverMode === "drawn" ? f.cover : undefined,
    thumb: type === "video" || f.coverMode === "image" ? f.thumb || undefined : undefined,
    sizes: f.hasSizes && f.sizes.length ? f.sizes.map((s) => ({ size: s.size, stock: Number(s.stock) || 0 })) : undefined,
    stock: !f.hasSizes && f.stock !== "" ? Number(f.stock) : undefined,
    wholesale: type === "physical" && f.wholesale ? true : undefined,
    minQty: type === "physical" && f.wholesale ? Number(f.min_qty) || undefined : undefined,
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <div className="ad-cols ad-cols-main">
        <div>
          {/* Simple form for the client: only what's needed is shown; everything
              optional is folded under "Plus d'options" (same fields as before). */}

          {/* ---------- photos (shop) ---------- */}
          {type === "physical" && (
            <section className="ad-card">
              <p className="ad-section-title">Photos <em style={{ color: "var(--ac)", fontStyle: "normal" }}>*</em></p>
              <p className="ad-section-sub">La 1re photo est la principale.</p>
              <Gallery images={f.images} onChange={(v) => set("images", v)} busy={busyUpload} />
            </section>
          )}

          {/* ---------- essentials ---------- */}
          <section className="ad-card">
            <p className="ad-section-title">{TYPE_INFO[type].title}</p>
            <div className="ad-field">
              <label className="ad-label" htmlFor="f-name">Nom <em>*</em></label>
              <input id="f-name" className="ad-input" value={f.name} maxLength={140} onChange={(e) => set("name", e.target.value)}
                placeholder={type === "physical" ? "Ex. Robe wax longue" : type === "video" ? "Ex. Vendre sur TikTok en 30 jours" : "Ex. Le guide de l’import Chine → Kenya"} required />
            </div>
            <div className={type === "physical" ? "ad-grid2" : undefined}>
              <div className="ad-field">
                <label className="ad-label" htmlFor="f-price">Prix en dollars <em>*</em></label>
                <div className="ad-prefix"><span>USD</span>
                  <input id="f-price" className="ad-input" inputMode="decimal" value={f.price_usd} onChange={(e) => set("price_usd", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" aria-invalid={f.price_usd !== "" && !priceOk} />
                </div>
              </div>
              {type === "physical" && (
                <div className="ad-field">
                  <label className="ad-label" htmlFor="f-cat">Catégorie</label>
                  <input id="f-cat" className="ad-input" list="f-cats" value={f.category} maxLength={60} onChange={(e) => set("category", e.target.value)} placeholder="Robes, Sandales…" />
                  <datalist id="f-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
                </div>
              )}
            </div>
            <div className="ad-field">
              <label className="ad-label" htmlFor="f-desc">Description</label>
              <textarea id="f-desc" className="ad-textarea" value={f.description} maxLength={6000} onChange={(e) => set("description", e.target.value)}
                placeholder={type === "physical" ? "Matière, taille, occasion…" : "Pour qui, ce qu’il contient…"} />
            </div>
          </section>

          {/* ---------- stock (shop) ---------- */}
          {type === "physical" && (
            <section className="ad-card">
              <p className="ad-section-title">Stock</p>
              <label className="ad-switch" style={{ margin: "2px 0 14px" }}>
                <input type="checkbox" checked={f.hasSizes} onChange={(e) => set("hasSizes", e.target.checked)} />
                <span className="track" /> Ce produit existe en plusieurs tailles
              </label>
              {f.hasSizes ? (
                <SizesEditor sizes={f.sizes} onChange={(v) => set("sizes", v)} />
              ) : (
                <div className="ad-field" style={{ maxWidth: 240 }}>
                  <label className="ad-label" htmlFor="f-stock">Quantité en stock</label>
                  <input id="f-stock" className="ad-input" inputMode="numeric" value={f.stock} onChange={(e) => set("stock", e.target.value.replace(/\D/g, ""))} placeholder="Vide = illimité" />
                </div>
              )}
            </section>
          )}

          {/* ---------- ebook: file + cover ---------- */}
          {type === "ebook" && (
            <section className="ad-card">
              <p className="ad-section-title">Fichier PDF <em style={{ color: "var(--ac)", fontStyle: "normal" }}>*</em></p>
              <p className="ad-section-sub">Téléchargeable seulement après paiement confirmé.</p>
              <FileField kind="pdf" accept=".pdf,.epub,application/pdf" value={f.file_path} onChange={(v) => set("file_path", v)} busy={busyUpload}
                label="Choisir le PDF" hint="PDF ou ePub, jusqu’à 200 Mo" />
              <div className="ad-field" style={{ marginTop: 14 }}>
                <span className="ad-label">Couverture</span>
                {f.coverMode === "image" ? (
                  <SingleImage value={f.thumb} onChange={(v) => set("thumb", v)} busy={busyUpload} label="Choisir l’image de couverture" />
                ) : (
                  <p className="ad-hint">Couverture simple en couleurs (voir Plus d’options).</p>
                )}
              </div>
            </section>
          )}

          {/* ---------- video: full video + thumbnail ---------- */}
          {type === "video" && (
            <section className="ad-card">
              <p className="ad-section-title">Vidéo du cours <em style={{ color: "var(--ac)", fontStyle: "normal" }}>*</em></p>
              <p className="ad-section-sub">Visible seulement après paiement confirmé. Un lien YouTube <strong>non répertorié</strong> ou Vimeo est le plus simple.</p>
              <VideoSource mode={f.videoMode} setMode={(m) => set("videoMode", m)} url={f.video_url} setUrl={(v) => set("video_url", v)}
                file={f.video_path} setFile={(v) => set("video_path", v)} kind="video" busy={busyUpload} hint="MP4, jusqu’à 4 Go (gardez l’écran allumé pendant l’envoi)" />
              <div className="ad-field" style={{ marginTop: 14 }}>
                <span className="ad-label">Miniature</span>
                <SingleImage value={f.thumb} onChange={(v) => set("thumb", v)} busy={busyUpload} label="Choisir la miniature" wide />
              </div>
            </section>
          )}

          {/* ---------- online ---------- */}
          <section className="ad-card">
            <label className="ad-switch">
              <input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} />
              <span className="track" /> {f.active ? "En ligne : visible sur le site" : "Masqué : invisible sur le site"}
            </label>
          </section>

          {/* ---------- more options (folded) ---------- */}
          <button type="button" className="ad-btn ad-btn-block" style={{ margin: "14px 0", justifyContent: "space-between" }}
            aria-expanded={more} onClick={() => setMore((m) => !m)}>
            <span>Plus d’options <span className="ad-muted" style={{ fontWeight: 400 }}>(facultatif{filledExtras ? ` · ${filledExtras} rempli${filledExtras > 1 ? "s" : ""}` : ""})</span></span>
            {more ? <Ic.up size={16} /> : <Ic.down size={16} />}
          </button>

          {more && (
            <>
              <section className="ad-card">
                <p className="ad-section-title">Promotion et étiquette</p>
                <div className="ad-grid2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="f-was">Ancien prix <span className="opt">(barré)</span></label>
                    <div className="ad-prefix"><span>USD</span>
                      <input id="f-was" className="ad-input" inputMode="decimal" value={f.was_usd} onChange={(e) => set("was_usd", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="—" aria-invalid={!!f.was_usd && priceOk && !(was > price)} />
                    </div>
                    <span className="ad-hint">{off ? `Affiché « -${off}% »` : f.was_usd && priceOk ? "Doit être plus élevé que le prix" : "Pour une promotion"}</span>
                  </div>
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="f-badge">Étiquette</label>
                    <input id="f-badge" className="ad-input" list="f-badges" value={f.badge} maxLength={30} onChange={(e) => set("badge", e.target.value)} placeholder="Nouveau…" />
                    <datalist id="f-badges">{BADGES.map((c) => <option key={c} value={c} />)}</datalist>
                    <span className="ad-hint">Petit badge sur la photo.</span>
                  </div>
                </div>
                <div className="ad-field">
                  <label className="ad-label" htmlFor="f-short">Résumé en une phrase</label>
                  <input id="f-short" className="ad-input" value={f.short} maxLength={240} onChange={(e) => set("short", e.target.value)}
                    placeholder="Vide = début de la description" />
                </div>
              </section>

              {type === "physical" && (
                <>
                  <section className="ad-card">
                    <p className="ad-section-title">Détails</p>
                    <div className="ad-field">
                      <span className="ad-label">Couleurs</span>
                      <ChipInput values={f.colours} onChange={(v) => set("colours", v)} placeholder="Tapez une couleur puis Entrée" presets={COLOUR_PRESETS} max={12} />
                    </div>
                    <div className="ad-field">
                      <span className="ad-label">Points clés</span>
                      <ListEditor items={f.details} onChange={(v) => set("details", v)} max={20} placeholder="Ex. 100 % coton" addLabel="Ajouter un point" />
                    </div>
                  </section>
                  <section className="ad-card">
                    <p className="ad-section-title">Vente en gros</p>
                    <label className="ad-switch" style={{ margin: "2px 0 14px" }}>
                      <input type="checkbox" checked={f.wholesale} onChange={(e) => setF((s) => ({ ...s, wholesale: e.target.checked, min_qty: e.target.checked && !s.min_qty ? "10" : s.min_qty }))} />
                      <span className="track" /> Vendre ce produit en gros
                    </label>
                    {f.wholesale && (
                      <div className="ad-field" style={{ maxWidth: 240 }}>
                        <label className="ad-label" htmlFor="f-minqty">Quantité minimum <em>*</em></label>
                        <input id="f-minqty" className="ad-input" inputMode="numeric" value={f.min_qty} onChange={(e) => set("min_qty", e.target.value.replace(/\D/g, ""))} placeholder="Ex. 10" aria-invalid={f.min_qty !== "" && Number(f.min_qty) < 2} />
                        <span className="ad-hint">Au moins 2 articles par commande</span>
                      </div>
                    )}
                  </section>
                </>
              )}

              {type === "ebook" && (
                <section className="ad-card">
                  <p className="ad-section-title">Détails de l’ebook</p>
                  <div className="ad-field" style={{ maxWidth: 220 }}>
                    <label className="ad-label" htmlFor="f-pages">Nombre de pages</label>
                    <input id="f-pages" className="ad-input" inputMode="numeric" value={f.pages} onChange={(e) => set("pages", e.target.value.replace(/\D/g, ""))} placeholder="Ex. 84" />
                  </div>
                  <div className="ad-field">
                    <span className="ad-label">Chapitres</span>
                    <ListEditor items={f.chapters} onChange={(v) => set("chapters", v)} max={80} placeholder="Titre du chapitre" addLabel="Ajouter un chapitre" numbered />
                  </div>
                  <div className="ad-field">
                    <span className="ad-label">Pas d’image de couverture ?</span>
                    <div className="ad-seg" role="tablist">
                      <button type="button" className={f.coverMode === "image" ? "on" : ""} onClick={() => set("coverMode", "image")}>Image</button>
                      <button type="button" className={f.coverMode === "drawn" ? "on" : ""} onClick={() => set("coverMode", "drawn")}>Couverture simple (couleurs)</button>
                    </div>
                    {f.coverMode === "drawn" && (
                      <div className="ad-colors">
                        {(["bg", "fg", "accent"] as const).map((k) => (
                          <label key={k} className="ad-color">
                            <input type="color" value={f.cover[k]} onChange={(e) => set("cover", { ...f.cover, [k]: e.target.value })} />
                            {k === "bg" ? "Fond" : k === "fg" ? "Titre" : "Accent"}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {type === "video" && (
                <section className="ad-card">
                  <p className="ad-section-title">Détails du cours</p>
                  <div className="ad-grid2">
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="f-min">Durée totale (minutes)</label>
                      <input id="f-min" className="ad-input" inputMode="numeric" value={f.minutes} onChange={(e) => set("minutes", e.target.value.replace(/\D/g, ""))} placeholder="Ex. 48" />
                    </div>
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="f-level">Niveau</label>
                      <select id="f-level" className="ad-select" value={f.level} onChange={(e) => set("level", e.target.value)}>
                        <option value="">—</option>
                        {LEVELS.map((l) => <option key={l}>{l}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="ad-field">
                    <span className="ad-label">Leçons</span>
                    <ListEditor items={f.chapters} onChange={(v) => set("chapters", v)} max={80} placeholder="Titre de la leçon" addLabel="Ajouter une leçon" numbered />
                  </div>
                  <div className="ad-field">
                    <span className="ad-label">Extrait gratuit</span>
                    <p className="ad-hint" style={{ marginBottom: 8 }}>Visible par tous, pour donner envie d’acheter.</p>
                    <VideoSource mode={f.previewMode} setMode={(m) => set("previewMode", m)} url={f.preview_url} setUrl={(v) => set("preview_url", v)}
                      file={f.preview_path} setFile={(v) => set("preview_path", v)} kind="preview" busy={busyUpload} hint="MP4, jusqu’à 300 Mo" />
                  </div>
                </section>
              )}

              <section className="ad-card">
                <p className="ad-section-title">Page sur le site</p>
                <div className="ad-grid2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="f-slug">Adresse de la page</label>
                    <input id="f-slug" className="ad-input" value={slug} onChange={(e) => setF((s) => ({ ...s, slug: slugify(e.target.value), slugTouched: true }))} placeholder="creee-depuis-le-nom" />
                    <span className="ad-hint">{TYPE_INFO[type].path}{slug || "…"}</span>
                  </div>
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="f-pos">Ordre d’affichage</label>
                    <input id="f-pos" className="ad-input" inputMode="numeric" value={f.position} onChange={(e) => set("position", e.target.value.replace(/\D/g, ""))} />
                    <span className="ad-hint">0 = en premier.</span>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* ---------- live preview ---------- */}
        <aside className="ad-preview">
          <div className="ad-card">
            <div className="ad-card-head"><h2>Aperçu</h2>{id && f.active && <a className="ad-small" href={`${TYPE_INFO[type].path}${slug}`} target="_blank" rel="noreferrer" style={{ color: "var(--ac-ink)", fontWeight: 600 }}>Voir sur le site ↗</a>}</div>
            <div className="ad-preview-inner" aria-hidden>
              {type === "physical" && <ProductCard p={preview} />}
              {type === "ebook" && (
                <div style={{ textAlign: "center" }}>
                  <EbookCover p={preview} />
                  <p style={{ fontWeight: 700, marginTop: 12 }}>{preview.name}</p>
                  <p className="ad-price-line"><strong>{usd(preview.price.USD)}</strong>{preview.pages ? ` · ${preview.pages} pages` : ""}</p>
                </div>
              )}
              {type === "video" && (
                <div className="ad-vprev">
                  <div className="img" style={f.thumb ? { backgroundImage: `url("${encodeURI(f.thumb)}")` } : undefined}><span><Ic.right size={22} /></span></div>
                  <div className="b">
                    <h3>{preview.name}</h3>
                    <p className="ad-price-line">{f.minutes ? `${f.minutes} min · ` : ""}{f.level || ""}{f.chapters.filter(Boolean).length ? ` · ${f.chapters.filter(Boolean).length} leçons` : ""}</p>
                    <p className="ad-price-line"><strong>{usd(preview.price.USD)}</strong></p>
                  </div>
                </div>
              )}
            </div>
            <Checklist f={f} priceOk={priceOk} />
          </div>
        </aside>
      </div>

      <div className="ad-savebar">
        <span className={`msg ${error ? "err" : ""}`} role={error ? "alert" : undefined}>
          {error || (uploads ? "Envoi des fichiers en cours…" : dirty ? "Modifications non enregistrées" : id ? "Tout est enregistré" : "Remplissez puis enregistrez")}
        </span>
        <button type="button" className="ad-btn" onClick={cancel}>{dirty ? "Annuler" : "Retour"}</button>
        <button type="submit" className="ad-btn ad-btn-accent" disabled={saving || uploads > 0}>{saving ? "Enregistrement…" : id ? "Enregistrer" : "Ajouter le produit"}</button>
      </div>
    </form>
  );
}

// ---------- pieces ----------

function Checklist({ f, priceOk }: { f: FormState; priceOk: boolean }) {
  const items: [boolean, string][] = [[!!f.name.trim(), "Nom"], [priceOk, "Prix en USD"]];
  if (f.type === "physical") { items.push([f.images.length > 0, "Au moins 1 photo"]); if (f.hasSizes) items.push([f.sizes.some((s) => s.size.trim()), "Tailles"]); }
  if (f.type === "ebook") items.push([!!f.file_path, "Fichier PDF"], [f.coverMode === "drawn" || !!f.thumb, "Couverture"]);
  if (f.type === "video") items.push([!!(f.videoMode === "url" ? f.video_url : f.video_path), "Vidéo complète"], [!!f.thumb, "Miniature"]);
  return (
    <ul className="ad-list" style={{ marginTop: 14, fontSize: 13.5 }}>
      {items.map(([ok, label]) => (
        <li key={label} style={{ padding: "6px 0" }}>
          <span style={{ color: ok ? "var(--ok)" : "#b9b9c0", display: "inline-flex" }}>{ok ? "✓" : "○"}</span>
          <span className="grow" style={{ color: ok ? "var(--tx)" : "var(--tx2)" }}>{label}</span>
        </li>
      ))}
    </ul>
  );
}

function ListEditor({ items, onChange, max, placeholder, addLabel, numbered }: { items: string[]; onChange: (v: string[]) => void; max: number; placeholder: string; addLabel: string; numbered?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  useEffect(() => { if (focus !== null) { refs.current[focus]?.focus(); setFocus(null); } }, [focus, items.length]);
  const move = (i: number, d: number) => { const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <>
      <div className="ad-rows">
        {items.map((v, i) => (
          <div className="ad-row" key={i}>
            {numbered && <span className="n">{i + 1}</span>}
            <input ref={(el) => { refs.current[i] = el; }} className="ad-input" value={v} placeholder={placeholder} maxLength={200}
              onChange={(e) => { const a = [...items]; a[i] = e.target.value; onChange(a); }}
              onPaste={(e) => {
                const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
                if (lines.length > 1) { e.preventDefault(); const a = [...items]; a.splice(i, 1, ...lines); onChange(a.slice(0, max)); }
              }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (items.length < max) { const a = [...items]; a.splice(i + 1, 0, ""); onChange(a); setFocus(i + 1); } } }} />
            <button type="button" className="ad-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter"><Ic.up size={15} /></button>
            <button type="button" className="ad-icon-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Descendre"><Ic.down size={15} /></button>
            <button type="button" className="ad-icon-btn" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Retirer"><Ic.x size={15} /></button>
          </div>
        ))}
      </div>
      {items.length < max && (
        <button type="button" className="ad-btn ad-btn-sm" onClick={() => { onChange([...items, ""]); setFocus(items.length); }}><Ic.plus size={15} /> {addLabel}</button>
      )}
      <p className="ad-hint" style={{ marginTop: 6 }}>Astuce : collez une liste de plusieurs lignes, chaque ligne devient un élément.</p>
    </>
  );
}

function ChipInput({ values, onChange, placeholder, presets, max }: { values: string[]; onChange: (v: string[]) => void; placeholder: string; presets: string[]; max: number }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
    const next = [...values];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase()) && next.length < max) next.push(p.slice(0, 40));
    onChange(next); setText("");
  };
  return (
    <>
      <div className="ad-chips">
        {values.map((v) => (
          <span key={v} className="ad-chip">{v}<button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Retirer ${v}`}><Ic.x size={13} /></button></span>
        ))}
        <input value={text} placeholder={values.length ? "" : placeholder} onChange={(e) => setText(e.target.value)} aria-label="Ajouter une couleur"
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && text.trim()) { e.preventDefault(); add(text); }
            if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => text.trim() && add(text)} />
      </div>
      <div className="ad-presets">
        {presets.filter((p) => !values.includes(p)).slice(0, 8).map((p) => <button key={p} type="button" className="ad-preset" onClick={() => add(p)}>+ {p}</button>)}
      </div>
    </>
  );
}

function SizesEditor({ sizes, onChange }: { sizes: FormState["sizes"]; onChange: (v: FormState["sizes"]) => void }) {
  const [text, setText] = useState("");
  const addSizes = (list: string[]) => {
    const next = [...sizes];
    for (const s of list) if (s && !next.some((x) => x.size.toLowerCase() === s.toLowerCase())) next.push({ size: s, stock: "" });
    onChange(next);
  };
  const total = sizes.reduce((n, s) => n + (Number(s.stock) || 0), 0);
  return (
    <>
      {sizes.length > 0 && (
        <div className="ad-sizes">
          {sizes.map((s, i) => (
            <div key={i} className="ad-size">
              <label htmlFor={`sz-${i}`}>Taille {s.size} · stock</label>
              <input id={`sz-${i}`} className="ad-input" inputMode="numeric" value={s.stock} placeholder="0"
                onChange={(e) => { const a = [...sizes]; a[i] = { ...s, stock: e.target.value.replace(/\D/g, "") }; onChange(a); }} />
              <button type="button" className="ad-icon-btn" onClick={() => onChange(sizes.filter((_, j) => j !== i))} aria-label={`Retirer la taille ${s.size}`}><Ic.x size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="ad-row" style={{ maxWidth: 360 }}>
        <input className="ad-input" value={text} placeholder="Ajouter une taille (ex. M, 38)" maxLength={20} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSizes(text.split(",").map((t) => t.trim())); setText(""); } }} aria-label="Nouvelle taille" />
        <button type="button" className="ad-btn" onClick={() => { addSizes(text.split(",").map((t) => t.trim())); setText(""); }} disabled={!text.trim()}>Ajouter</button>
      </div>
      <div className="ad-presets" style={{ marginTop: 8 }}>
        {SIZE_PRESETS.map((p) => <button key={p.label} type="button" className="ad-preset" onClick={() => addSizes(p.sizes)}>+ {p.label}</button>)}
      </div>
      <p className="ad-hint" style={{ marginTop: 8 }}>{sizes.length ? `${total} pièce${total > 1 ? "s" : ""} au total. Une taille à 0 s’affiche barrée (épuisée).` : "Ajoutez les tailles disponibles, puis la quantité de chacune."}</p>
    </>
  );
}

function useDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); },
    },
  };
}

function Gallery({ images, onChange, busy }: { images: string[]; onChange: (v: string[]) => void; busy: (d: number) => void }) {
  const { toast } = useUi();
  const [pending, setPending] = useState<{ name: string; p: number }[]>([]);
  const latest = useRef(images);
  latest.current = images;
  async function addFiles(files: File[]) {
    const room = 10 - latest.current.length;
    if (room <= 0) { toast("10 photos maximum.", true); return; }
    for (const file of files.slice(0, room)) {
      busy(1);
      setPending((p) => [...p, { name: file.name, p: 0 }]);
      try {
        const r = await upload("image", file, (p) => setPending((list) => list.map((x) => (x.name === file.name ? { ...x, p } : x))));
        if (r.url) { latest.current = [...latest.current, r.url]; onChange(latest.current); }
      } catch (e) { toast(`${file.name} : ${(e as Error).message}`, true); }
      setPending((p) => p.filter((x) => x.name !== file.name));
      busy(-1);
    }
  }
  const drop = useDrop(addFiles);
  const move = (i: number, d: number) => { const a = [...images]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <>
      {(images.length > 0 || pending.length > 0) && (
        <div className="ad-gallery">
          {images.map((src, i) => (
            <div key={src} className="ad-gimg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} />
              {i === 0 && <span className="main">Principale</span>}
              <div className="tools">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Avancer"><Ic.left size={15} /></button>
                <button type="button" onClick={() => onChange(images.filter((x) => x !== src))} aria-label="Retirer la photo"><Ic.trash size={15} /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Reculer"><Ic.right size={15} /></button>
              </div>
            </div>
          ))}
          {pending.map((x) => (
            <div key={x.name} className="ad-gimg" style={{ display: "grid", placeItems: "center", padding: 10 }}>
              <div style={{ width: "100%" }}><p className="ad-small ad-muted" style={{ textAlign: "center" }}>Envoi…</p><div className="ad-progress"><span style={{ width: `${Math.round(x.p * 100)}%` }} /></div></div>
            </div>
          ))}
        </div>
      )}
      {images.length < 10 && (
        <label className={`ad-drop ${drop.over ? "over" : ""}`} {...drop.props}>
          <Ic.upload size={22} />
          <strong>Ajouter des photos</strong>
          <span>Depuis la galerie du téléphone ou l’appareil photo · JPG, PNG, WebP, HEIC</span>
          <input type="file" accept="image/*" multiple onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </label>
      )}
    </>
  );
}

function SingleImage({ value, onChange, busy, label, wide }: { value: string; onChange: (v: string) => void; busy: (d: number) => void; label: string; wide?: boolean }) {
  const { toast } = useUi();
  const [p, setP] = useState<number | null>(null);
  async function pick(files: File[]) {
    const file = files[0];
    if (!file) return;
    busy(1); setP(0);
    try { const r = await upload("image", file, setP); if (r.url) onChange(r.url); } catch (e) { toast((e as Error).message, true); }
    setP(null); busy(-1);
  }
  const drop = useDrop(pick);
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
      {value && (
        <div className="ad-gimg" style={{ width: wide ? 200 : 110, aspectRatio: wide ? "16 / 9" : "3 / 4", flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" />
          <div className="tools" style={{ justifyContent: "flex-end" }}><button type="button" onClick={() => onChange("")} aria-label="Retirer l’image"><Ic.trash size={15} /></button></div>
        </div>
      )}
      <label className={`ad-drop ${drop.over ? "over" : ""}`} style={{ flex: "1 1 200px" }} {...drop.props}>
        <Ic.image size={22} />
        <strong>{value ? "Remplacer l’image" : label}</strong>
        {p !== null ? <div className="ad-progress" style={{ width: "80%" }}><span style={{ width: `${Math.round(p * 100)}%` }} /></div> : <span>JPG, PNG ou WebP</span>}
        <input type="file" accept="image/*" onChange={(e) => { pick(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      </label>
    </div>
  );
}

function FileField({ kind, accept, value, onChange, busy, label, hint, publicUrl }: {
  kind: "pdf" | "video" | "preview"; accept: string; value: string; onChange: (v: string) => void; busy: (d: number) => void; label: string; hint: string; publicUrl?: boolean;
}) {
  const { toast } = useUi();
  const [p, setP] = useState<{ name: string; v: number; size: number } | null>(null);
  const [size, setSize] = useState<number | undefined>();
  async function pick(files: File[]) {
    const file = files[0];
    if (!file) return;
    busy(1); setP({ name: file.name, v: 0, size: file.size });
    try {
      const r = await upload(kind, file, (v) => setP((x) => (x ? { ...x, v } : x)));
      onChange((publicUrl ? r.url : r.name) ?? "");
      setSize(r.size);
      toast(`${file.name} envoyé`);
    } catch (e) { toast((e as Error).message, true); }
    setP(null); busy(-1);
  }
  const drop = useDrop(pick);
  const Icon = kind === "pdf" ? Ic.file : Ic.video;
  return (
    <>
      {value && !p && (
        <div className="ad-file">
          <span className="ic"><Icon size={18} /></span>
          <span className="grow"><strong>{value.split("/").pop()}</strong><span>{size ? `${bytes(size)} · ` : ""}{publicUrl ? "Public" : "Privé (acheteurs seulement)"}</span></span>
          <button type="button" className="ad-icon-btn" onClick={() => onChange("")} aria-label="Retirer le fichier"><Ic.trash size={15} /></button>
        </div>
      )}
      {p ? (
        <div className="ad-file">
          <span className="ic"><Ic.upload size={18} /></span>
          <span className="grow"><strong>{p.name}</strong><span>{Math.round(p.v * 100)} % de {bytes(p.size)}</span><div className="ad-progress"><span style={{ width: `${Math.round(p.v * 100)}%` }} /></div></span>
        </div>
      ) : (
        <label className={`ad-drop ${drop.over ? "over" : ""}`} {...drop.props}>
          <Icon size={22} />
          <strong>{value ? "Remplacer le fichier" : label}</strong>
          <span>{hint}</span>
          <input type="file" accept={accept} onChange={(e) => { pick(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </label>
      )}
    </>
  );
}

function VideoSource({ mode, setMode, url, setUrl, file, setFile, kind, busy, hint }: {
  mode: "url" | "file"; setMode: (m: "url" | "file") => void; url: string; setUrl: (v: string) => void; file: string; setFile: (v: string) => void;
  kind: "video" | "preview"; busy: (d: number) => void; hint: string;
}) {
  const valid = !url || /^https:\/\/\S+$/.test(url);
  return (
    <>
      <div className="ad-seg" role="tablist">
        <button type="button" className={mode === "url" ? "on" : ""} onClick={() => setMode("url")}>Lien (YouTube, Vimeo…)</button>
        <button type="button" className={mode === "file" ? "on" : ""} onClick={() => setMode("file")}>Envoyer un fichier</button>
      </div>
      {mode === "url" ? (
        <div className="ad-field">
          <input className="ad-input" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://youtu.be/…" aria-invalid={!valid} aria-label="Lien de la vidéo" />
          <span className="ad-hint">{valid ? "Sur YouTube, choisissez la visibilité « Non répertoriée » : la vidéo ne sera trouvable que via le site." : "Le lien doit commencer par https://"}</span>
        </div>
      ) : (
        <FileField kind={kind} accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" value={file} onChange={setFile} busy={busy}
          label="Choisir la vidéo" hint={hint} publicUrl={kind === "preview"} />
      )}
    </>
  );
}
