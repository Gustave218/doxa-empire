import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { one, q } from "./db";

export const SESSION_COOKIE = "doxa_session";
const SESSION_DAYS = 30;

export type SessionUser = { id: string; email: string; name: string; phone: string | null; isAdmin: boolean; createdAt: string };

export const sha256 = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("base64url");
export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
/** Hash compared when an email is unknown, so both cases take the same time. */
let dummy: string | null = null;
export const dummyHash = () => (dummy ??= bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 11));

export const normEmail = (e: unknown) => (typeof e === "string" ? e.trim().toLowerCase() : "");
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;

const secureCookie = () => (process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production");

export async function createSession(userId: string) {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [sha256(token), userId, expires]);
  await q("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookie(), path: "/", expires });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

type UserRow = { id: string; email: string; name: string; phone: string | null; created_at: string; is_admin: boolean };
const toUser = (r: UserRow): SessionUser => ({ id: r.id, email: r.email, name: r.name, phone: r.phone, isAdmin: r.is_admin, createdAt: r.created_at });

/** The signed-in user (from the session cookie), or null. */
export async function getUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const r = await one<UserRow>(
      `SELECT u.id, u.email, u.name, u.phone, u.created_at, EXISTS (SELECT 1 FROM admins a WHERE a.email = u.email) AS is_admin
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha256(token)]);
    return r ? toUser(r) : null;
  } catch (e) {
    console.error("[auth] session lookup failed:", (e as Error).message);
    return null;
  }
}

export async function getUserById(id: string) {
  const r = await one<UserRow>(
    `SELECT u.id, u.email, u.name, u.phone, u.created_at, EXISTS (SELECT 1 FROM admins a WHERE a.email = u.email) AS is_admin
       FROM users u WHERE u.id = $1`, [id]);
  return r ? toUser(r) : null;
}

export async function requireAdmin() {
  const u = await getUser();
  return u?.isAdmin ? u : null;
}

/** Public base URL for links in emails (SITE_URL, else the request's own host). */
export async function siteOrigin() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function clientIp() {
  const h = await headers();
  // Nginx sets X-Real-IP to the true client address (X-Forwarded-For can be faked by the client).
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",").pop()?.trim() || "local";
}

// Simple in-memory limiter (one server process on Contabo).
const hits = new Map<string, number[]>();
export function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return true; }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return false;
}

/** Creates a one-hour password reset link for a user. */
export async function createResetLink(userId: string) {
  const token = newToken();
  await q("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [sha256(token), userId]);
  return `${await siteOrigin()}/connexion?reset=${token}`;
}
