"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import { money, type Product } from "@/lib/catalog";
import { PayButtons, lineFor } from "./Pay";
import { useLibrary } from "./useLibrary";
import { embedUrl } from "@/lib/embed";
import { LockIcon, PlayIcon, CloseIcon, CheckIcon, BagIcon, BookIcon } from "./Icons";

const TONES = [
  ["#111111", "#2b2b2b"], ["#b0145f", "#e4318c"], ["#1f1f1f", "#3a3a3a"], ["#e4318c", "#ff5aa8"], ["#0d0d0d", "#b0145f"],
];

export function VideoCard({ p, index }: { p: Product; index: number }) {
  const { currency, add } = useCart();
  // Unlocked once the team marks the order as paid in the dashboard.
  const owned = useLibrary().owns(p.slug);
  const [watch, setWatch] = useState<"preview" | "full" | null>(null);
  const [a, b] = TONES[index % TONES.length];

  return (
    <article className="video-card" id={p.slug}>
      <div className={`video-thumb ${p.thumb ? "has-img" : ""}`} style={p.thumb ? undefined : { background: `linear-gradient(135deg, ${a}, ${b})` }}>
        {p.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.thumb} alt={p.name} className="video-thumb-img" loading="lazy" />
        ) : (
          <>
            <span className="video-num">0{index + 1}</span>
            <p className="video-thumb-title serif">{p.name}</p>
          </>
        )}
        <div className="video-thumb-meta"><span>{p.minutes} min</span><span>{p.chapters?.length} leçons</span><span>{p.level}</span></div>
        {owned ? (
          <button className="play-big" onClick={() => setWatch("full")} aria-label={`Lire ${p.name}`}><PlayIcon size={26} /></button>
        ) : (
          <div className="locked">
            <span className="lock-chip"><LockIcon size={14} /> Verrouillé</span>
            {p.preview && <button className="preview-btn" onClick={() => setWatch("preview")}><PlayIcon size={14} /> Voir l’extrait gratuit</button>}
          </div>
        )}
      </div>
      <div className="video-body">
        <h3 className="serif h3">{p.name}</h3>
        <p className="muted">{p.description}</p>
        <ol className="chapters">
          {p.chapters?.map((c, i) => (
            <li key={c}>
              <span className="ch-n">{String(i + 1).padStart(2, "0")}</span>{c}
              {owned ? <CheckIcon size={14} className="ch-ok" /> : <LockIcon size={14} className="ch-lock" />}
            </li>
          ))}
        </ol>
        {owned ? (
          <button className="btn btn-block" onClick={() => setWatch("full")}><PlayIcon size={16} /> Commencer</button>
        ) : (
          <>
            <div className="row-between price-row">
              <p className="price-lg">{money(p.price[currency], currency)}</p>
              <button className="link small add-link" onClick={() => add({ slug: p.slug, qty: 1 })}><BagIcon size={14} /> Ajouter au panier</button>
            </div>
            <PayButtons order={{ lines: [lineFor(p, 1, currency)!], currency, total: p.price[currency] }} title={p.name} />
          </>
        )}
      </div>
      {watch && <VideoModal title={p.name} slug={p.slug} previewSrc={watch === "preview" ? p.preview : undefined} onClose={() => setWatch(null)} />}
    </article>
  );
}

/** Plays the free extract (previewSrc) or, for buyers, the full course video. */
export function VideoModal({ title, slug, previewSrc, onClose }: { title: string; slug: string; previewSrc?: string; onClose: () => void }) {
  const [media, setMedia] = useState<{ kind: "iframe" | "video"; src: string } | null>(previewSrc ? embedUrl(previewSrc) : null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (previewSrc) return;
    fetch(`/api/files/video/${slug}?info=1`, { credentials: "same-origin" })
      .then(async (r) => { const j = await r.json(); if (r.ok) setMedia(j); else setError(j.error || "Vidéo indisponible."); })
      .catch(() => setError("Connexion impossible."));
  }, [slug, previewSrc]);
  return (
    <div className="modal-scrim dark" onClick={onClose}>
      <div className="video-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <p className="serif video-modal-title">{title}{previewSrc && <span className="lock-chip">Extrait</span>}</p>
          <button className="icon-btn light" onClick={onClose} aria-label="Fermer la vidéo"><CloseIcon /></button>
        </div>
        {media?.kind === "iframe" ? (
          <iframe className="video-frame" src={media.src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : media ? (
          <video src={media.src} controls autoPlay playsInline controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} />
        ) : (
          <p className="small muted-light">{error || "Chargement…"}</p>
        )}
      </div>
    </div>
  );
}

export function EbookCover({ p, size = "md" }: { p: Product; size?: "md" | "lg" }) {
  const c = p.cover ?? { bg: "#111111", fg: "#ffffff", accent: "#e4318c" };
  if (p.thumb) {
    return (
      <div className={`cover cover-${size} has-img`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.thumb} alt={p.name} loading="lazy" />
      </div>
    );
  }
  return (
    <div className={`cover cover-${size}`} style={{ background: c.bg, color: c.fg }}>
      <span className="cover-brand" style={{ color: c.accent }}>Doxa Empire</span>
      <span className="cover-rule" style={{ background: c.accent }} />
      <span className="cover-title serif">{p.name}</span>
      <span className="cover-foot">{p.pages} pages</span>
    </div>
  );
}

export function EbookCard({ p }: { p: Product }) {
  const { currency, add } = useCart();
  // Unlocked once the team marks the order as paid in the dashboard.
  const owned = useLibrary().owns(p.slug);
  return (
    <article className="ebook" id={p.slug}>
      <Link href={`/ebooks/${p.slug}`} className="ebook-visual" aria-label={p.name}>
        <EbookCover p={p} />
        {p.badge && <span className="tag">{p.badge}</span>}
      </Link>
      <div className="ebook-body">
        <h3 className="serif h3"><Link href={`/ebooks/${p.slug}`}>{p.name}</Link></h3>
        <p className="muted">{p.short} {p.description}</p>
        <p className="ebook-meta"><BookIcon size={16} /> PDF{p.pages ? ` · ${p.pages} pages` : ""} · {owned ? "Disponible" : "Après paiement"}</p>
        {owned ? (
          <a className="btn btn-block" href={`/api/files/ebook/${p.slug}`}><CheckIcon size={16} /> Télécharger votre exemplaire</a>
        ) : (
          <>
            <div className="row-between price-row">
              <p className="price-lg">{money(p.price[currency], currency)}</p>
              <button className="link small add-link" onClick={() => add({ slug: p.slug, qty: 1 })}><BagIcon size={14} /> Ajouter au panier</button>
            </div>
            <PayButtons order={{ lines: [lineFor(p, 1, currency)!], currency, total: p.price[currency] }} title={`${p.name} (ebook)`} />
          </>
        )}
      </div>
    </article>
  );
}

export function HeroPlayer({ p }: { p: Product }) {
  const [open, setOpen] = useState(false);
  if (!p.thumb) return null;
  if (!p.preview) {
    return (
      <div className="hero-player">
        <div className="hero-player-screen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.thumb} alt={p.name} />
        </div>
      </div>
    );
  }
  return (
    <div className="hero-player">
      <button className="hero-player-screen" onClick={() => setOpen(true)} aria-label={`Voir l’extrait : ${p.name}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.thumb} alt="" />
        <span className="hero-play"><PlayIcon size={30} /></span>
      </button>
      <div className="hero-player-bar" aria-hidden>
        <PlayIcon size={14} /><span className="hp-track"><span /></span><span className="hp-time">Extrait gratuit{p.minutes ? ` · ${p.minutes} min` : ""}</span>
      </div>
      {open && <VideoModal title={p.name} slug={p.slug} previewSrc={p.preview} onClose={() => setOpen(false)} />}
    </div>
  );
}
