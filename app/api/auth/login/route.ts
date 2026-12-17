import { checkPassword, clientIp, createSession, dummyHash, getUserById, limited, normEmail } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const b = await body(req);
  const email = normEmail(b.email);
  const password = typeof b.password === "string" ? b.password : "";
  const ip = await clientIp();
  if (limited(`login:${ip}`, 30, 15 * 60 * 1000) || limited(`login:${email}`, 8, 15 * 60 * 1000)) {
    return fail("Trop de tentatives. Patientez quelques minutes puis réessayez.", 429);
  }
  const u = email ? await one<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = $1", [email]) : null;
  // Same answer (and similar time) whether the email exists or not.
  const ok = await checkPassword(password, u?.password_hash || dummyHash());
  if (!u || !ok) return fail("Email ou mot de passe incorrect.", 401);
  await createSession(u.id);
  return json({ user: await getUserById(u.id) });
}
