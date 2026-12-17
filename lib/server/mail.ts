import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

// Email through any SMTP server (e.g. Zoho Mail). Configure on the server:
//   SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, MAIL_FROM
// Without SMTP_HOST, emails are written to the server log instead.

let transport: Transporter | null = null;

export const mailConfigured = () => !!process.env.SMTP_HOST;

export async function sendMail(to: string, subject: string, html: string, text: string) {
  if (!mailConfigured()) {
    console.log(`[mail] SMTP not configured. Would send to ${to}: ${subject}\n${text}`);
    return false;
  }
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, html, text });
    return true;
  } catch (e) {
    console.error("[mail] send failed:", (e as Error).message);
    return false;
  }
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function resetEmail(name: string, link: string) {
  const hello = name ? `Bonjour ${name},` : "Bonjour,";
  const helloHtml = esc(hello);
  link = encodeURI(decodeURI(link));
  const text = `${hello}\n\nPour choisir un nouveau mot de passe sur Doxa Empire, ouvrez ce lien (valable 1 heure) :\n${link}\n\nSi vous n'avez rien demandé, ignorez cet email.\n\nDoxa Empire`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#111">
  <h2 style="margin:0 0 12px">Doxa Empire</h2>
  <p>${helloHtml}</p>
  <p>Pour choisir un nouveau mot de passe, cliquez sur le bouton ci-dessous. Le lien est valable 1 heure.</p>
  <p style="margin:24px 0"><a href="${link}" style="background:#e4318c;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Choisir un nouveau mot de passe</a></p>
  <p style="color:#666;font-size:13px">Si vous n'avez rien demandé, ignorez cet email.</p></div>`;
  return { subject: "Votre nouveau mot de passe Doxa Empire", html, text };
}
