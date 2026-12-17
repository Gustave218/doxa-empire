"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

type Mode = "login" | "signup" | "forgot";

export function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("next") || "/compte";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/compte"; // only local redirects
  const resetToken = params.get("reset");
  const { user, signIn, signUp, recover, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "inscription" ? "signup" : "login");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user && !resetToken) router.replace(next); }, [user, resetToken, next, router]);

  const switchTo = (m: Mode) => { setMode(m); setError(""); setInfo(""); };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError(""); setInfo("");
    if (mode === "signup" && !d.name?.trim()) return setError("Indiquez votre nom.");
    if (!/^\S+@\S+\.\S+$/.test((d.email || "").trim())) return setError("Indiquez un email valide.");
    if (mode !== "forgot" && (d.password || "").length < 6) return setError("Le mot de passe doit contenir au moins 6 caractères.");
    setBusy(true);
    if (mode === "forgot") {
      const err = await recover(d.email);
      setBusy(false);
      if (err) return setError(err);
      setInfo("Si un compte existe avec cet email, vous allez recevoir un lien pour choisir un nouveau mot de passe. Pensez à vérifier vos spams.");
      setMode("login");
      return;
    }
    const err = mode === "login" ? await signIn(d.email, d.password) : await signUp(d.name.trim(), d.email, d.password);
    setBusy(false);
    if (err) setError(err);
  }

  async function onNewPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError("");
    if ((d.password || "").length < 6) return setError("Le mot de passe doit contenir au moins 6 caractères.");
    if (d.password !== d.confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    const err = await resetPassword(resetToken!, d.password);
    setBusy(false);
    if (err) return setError(err);
    router.replace(next);
  }

  if (resetToken) {
    return (
      <div className="wrap section-sm auth">
        <div className="auth-card">
          <h1 className="serif h2">Nouveau mot de passe</h1>
          <p className="muted">Choisissez un nouveau mot de passe pour votre compte Doxa Empire.</p>
          <form onSubmit={onNewPassword} noValidate className="auth-form">
            <div className="field"><label htmlFor="n-pass">Nouveau mot de passe</label><input id="n-pass" name="password" type="password" autoComplete="new-password" placeholder="6 caractères minimum" /></div>
            <div className="field"><label htmlFor="n-confirm">Confirmer le mot de passe</label><input id="n-confirm" name="confirm" type="password" autoComplete="new-password" /></div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn-block" disabled={busy}>{busy ? "Patientez…" : "Enregistrer et continuer"}</button>
          </form>
          {error.includes("expiré") && (
            <p className="small muted center"><Link href="/connexion" className="link" onClick={() => switchTo("forgot")}>Demander un nouveau lien</Link></p>
          )}
        </div>
      </div>
    );
  }

  const signup = mode === "signup";
  const forgot = mode === "forgot";

  return (
    <div className="wrap section-sm auth">
      <div className="auth-card">
        <h1 className="serif h2">{forgot ? "Mot de passe oublié" : signup ? "Créer un compte" : "Connexion"}</h1>
        <p className="muted">{forgot ? "Indiquez votre email : nous vous envoyons un lien pour choisir un nouveau mot de passe." : next === "/checkout" ? "Connectez vous pour finaliser votre commande." : signup ? "Gardez vos commandes, cours et ebooks au même endroit." : "Heureux de vous revoir."}</p>

        <form onSubmit={onSubmit} noValidate className="auth-form">
          {signup && <div className="field"><label htmlFor="a-name">Nom complet</label><input id="a-name" name="name" autoComplete="name" /></div>}
          <div className="field"><label htmlFor="a-email">Email</label><input id="a-email" name="email" type="email" autoComplete="email" /></div>
          {!forgot && <div className="field"><label htmlFor="a-pass">Mot de passe</label><input id="a-pass" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "6 caractères minimum" : ""} /></div>}
          {mode === "login" && <button type="button" className="link small auth-forgot" onClick={() => switchTo("forgot")}>Mot de passe oublié ?</button>}
          {error && <p className="error" role="alert">{error}</p>}
          {info && <p className="success-note" role="status">{info}</p>}
          <button className="btn btn-block" disabled={busy}>{busy ? "Patientez…" : forgot ? "Recevoir le lien" : signup ? "Créer mon compte" : "Se connecter"}</button>
        </form>

        <p className="auth-switch">
          {forgot ? "Vous vous en souvenez ?" : signup ? "Déjà un compte ?" : "Pas encore de compte ?"}{" "}
          <button type="button" className="link" onClick={() => switchTo(signup || forgot ? "login" : "signup")}>
            {signup || forgot ? "Se connecter" : "Créer un compte"}
          </button>
        </p>
        {next === "/checkout" && <p className="small muted center"><Link href="/cart" className="link">Retour au panier</Link></p>}
      </div>
    </div>
  );
}
