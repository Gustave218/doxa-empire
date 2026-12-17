import { createSession, getUserById, hashPassword, sha256 } from "@/lib/server/auth";
import { tx } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const b = await body(req);
  const token = typeof b.token === "string" ? b.token : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (password.length < 6) return fail("Le mot de passe doit contenir au moins 6 caractères.");
  if (password.length > 200) return fail("Mot de passe trop long.");
  const hash = await hashPassword(password);
  const userId = await tx(async (c) => {
    const r = await c.query(
      `UPDATE password_resets SET used_at = now()
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id`, [sha256(token)]);
    const id = r.rows[0]?.user_id as string | undefined;
    if (!id) return null;
    await c.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, id]);
    await c.query("DELETE FROM sessions WHERE user_id = $1", [id]); // sign out everywhere else
    return id;
  });
  if (!userId) return fail("Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.", 410);
  await createSession(userId);
  return json({ user: await getUserById(userId) });
}
