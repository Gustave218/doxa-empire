import { clientIp, createResetLink, limited, normEmail, validEmail } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";
import { resetEmail, sendMail } from "@/lib/server/mail";

export async function POST(req: Request) {
  const b = await body(req);
  const email = normEmail(b.email);
  if (!validEmail(email)) return fail("Indiquez un email valide.");
  if (limited(`forgot:${await clientIp()}`, 10, 60 * 60 * 1000) || limited(`forgot:${email}`, 3, 60 * 60 * 1000)) {
    return fail("Trop de demandes. Patientez quelques minutes puis réessayez.", 429);
  }
  const u = await one<{ id: string; name: string }>("SELECT id, name FROM users WHERE email = $1", [email]);
  if (u) {
    const link = await createResetLink(u.id);
    const m = resetEmail(u.name, link);
    await sendMail(email, m.subject, m.html, m.text);
  }
  // Same answer whether the account exists or not.
  return json({ ok: true });
}
