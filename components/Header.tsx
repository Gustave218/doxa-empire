"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { searchAll } from "@/lib/search";
import { useCart } from "./CartProvider";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";
import { useAuth } from "./AuthProvider";
import { useCatalog } from "./CatalogProvider";
import styles from "./HeaderLogo.module.css";

export const NAV = [
  { href: "/shop", label: "Boutique" },
  { href: "/coaching", label: "Coaching" },
  { href: "/ebooks", label: "Ebooks" },
  { href: "/travel", label: "Voyage" },
  { href: "/about", label: "À propos" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  const { count, setOpen, ready } = useCart();
  const { user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [bump, setBump] = useState(false);
  const [query, setQuery] = useState("");
  const { products } = useCatalog();
  const hits = useMemo(() => searchAll(query, products), [query, products]);

  useEffect(() => { setMenu(false); setSearch(false); setQuery(""); }, [path]);
  useEffect(() => {
    if (!count) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 450);
    return () => clearTimeout(t);
  }, [count]);

  return (
    <>
      <header className="header">
        <div className="header-row">
          <button className="icon-btn nav-toggle" onClick={() => setMenu(true)} aria-label="Ouvrir le menu"><MenuIcon /></button>
          <Link href="/" className={`logo ${styles.logo}`} aria-label="Accueil Doxa Empire">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.logoImage} src="/brand/doxa-empire-logo.webp" alt="Doxa Empire" width={640} height={321} />
          </Link>
          <nav className="nav" aria-label="Principal">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={path.startsWith(n.href) ? "on" : ""}>{n.label}</Link>
            ))}
          </nav>
          <div className="header-actions">
            <button className="icon-btn" onClick={() => setSearch((s) => !s)} aria-label="Rechercher des produits"><SearchIcon /></button>
            {user?.isAdmin && <Link href="/admin" className="admin-pill">Admin</Link>}
            <Link href={user ? "/compte" : "/connexion"} className="icon-btn" aria-label={user ? "Mon compte" : "Se connecter"}><UserIcon /></Link>
            <button className={`icon-btn bag-btn ${bump ? "bump" : ""}`} onClick={() => setOpen(true)} aria-label={`Panier, ${count} articles`}>
              <BagIcon />
              {ready && count > 0 && <span className="badge">{count}</span>}
            </button>
          </div>
        </div>
        {search && (
          <div className="search-wrap">
            <form className="search-bar" role="search" onSubmit={(e) => {
              e.preventDefault();
              const first = hits[0];
              router.push(first ? first.href : `/shop?q=${encodeURIComponent(query)}`);
              setSearch(false);
            }}>
              <SearchIcon size={18} />
              <input name="q" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher sur le site : robes, cours, ebooks, voyage…" aria-label="Rechercher sur le site" />
              <button type="button" className="icon-btn" onClick={() => setSearch(false)} aria-label="Fermer la recherche"><CloseIcon size={18} /></button>
            </form>
            {query.trim() && (
              <ul className="search-results">
                {hits.length ? hits.map((h) => (
                  <li key={h.href + h.title}>
                    <Link href={h.href} onClick={() => setSearch(false)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {h.img ? <img src={h.img} alt="" /> : <span className="sr-ico"><SearchIcon size={16} /></span>}
                      <span><strong>{h.title}</strong><small>{h.kind}{h.text ? ` · ${h.text}` : ""}</small></span>
                    </Link>
                  </li>
                )) : <li className="sr-empty">Aucun résultat pour « {query} ». Essayez « robe », « ebook », « étudiant »…</li>}
              </ul>
            )}
          </div>
        )}
      </header>

      <div className={`sheet-scrim ${menu ? "show" : ""}`} onClick={() => setMenu(false)} />
      <aside className={`menu-sheet ${menu ? "show" : ""}`} aria-hidden={!menu}>
        <div className="row-between">
          <span className="logo-word">Doxa<em>Empire</em></span>
          <button className="icon-btn" onClick={() => setMenu(false)} aria-label="Fermer le menu"><CloseIcon /></button>
        </div>
        <nav className="menu-links" aria-label="Mobile">
          <Link href="/">Accueil</Link>
          {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
          <Link href={user ? "/compte" : "/connexion"}>{user ? "Mon compte" : "Connexion / Inscription"}</Link>
          <Link href="/commandes">Mes commandes / abonnements</Link>
          {user?.isAdmin && <Link href="/admin" className="menu-admin">Tableau de bord admin</Link>}
          <Link href="/cart">Panier ({ready ? count : 0})</Link>
        </nav>
      </aside>
    </>
  );
}
