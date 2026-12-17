import { adminApi, listAdmins } from "@/lib/server/admin";
import { normEmail, validEmail } from "@/lib/server/auth";
import { one, q } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";

// Admins are stored by email: add someone before they sign up and they become
// admin as soon as they create their account with that email.
export async function POST(req: Request) {
  const { admin, error } = await adminApi();
  if (error) return error;
  const email = normEmail((await body(req)).email);
  if (!validEmail(email)) return fail("Adresse email invalide.");
  await q("INSERT INTO admins (email, added_by) VALUES ($1, $2) ON CONFLICT DO NOTHING", [email, admin!.email]);
  return json({ admins: await listAdmins() });
}

export async function DELETE(req: Request) {
  const { admin, error } = await adminApi();
  if (error) return error;
  const email = normEmail(new URL(req.url).searchParams.get("email"));
  if (email === admin!.email) return fail("Vous ne pouvez pas retirer votre propre accès.");
  const n = Number((await one<{ n: string }>("SELECT count(*)::text AS n FROM admins"))?.n ?? 0);
  if (n <= 1) return fail("Il doit rester au moins un administrateur.");
  await q("DELETE FROM admins WHERE email = $1", [email]);
  return json({ admins: await listAdmins() });
}
