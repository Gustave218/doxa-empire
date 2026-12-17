import { clientIp, createSession, getUserById, hashPassword, limited, normEmail, validEmail } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { body, fail, json, str } from "@/lib/server/http";

export async function POST(req: Request) {
  if (limited(`signup:${await clientIp()}`, 10, 60 * 60 * 1000)) return fail("Trop de tentatives. Patientez quelques minutes puis réessayez.", 429);
  const b = await body(req);
  const name = str(b.name, 120);
  const email = normEmail(b.email);
  const password = typeof b.password === "string" ? b.password : "";
  if (!name) return fail("Indiquez votre nom.");
  if (!validEmail(email)) return fail("Indiquez un email valide.");
  if (password.length < 6) return fail("Le mot de passe doit contenir au moins 6 caractères.");
  if (password.length > 200) return fail("Mot de passe trop long.");

  const created = await one<{ id: string }>(
    "INSERT INTO users (email, name, phone, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id",
    [email, name, str(b.phone, 30) || null, await hashPassword(password)]);
  if (!created) return fail("Un compte existe déjà avec cet email. Connectez vous.", 409);
  await createSession(created.id);
  return json({ user: await getUserById(created.id) });
}
