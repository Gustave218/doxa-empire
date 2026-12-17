import { adminApi, isUuid } from "@/lib/server/admin";
import { createResetLink, getUserById } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { body, fail, json } from "@/lib/server/http";
import { mailConfigured, resetEmail, sendMail } from "@/lib/server/mail";

// Customer actions: password reset link (shown to you and, if email works, sent to them),
// or make the customer an admin.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, error } = await adminApi();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return fail("Client introuvable.", 404);
  const user = await getUserById(id);
  if (!user) return fail("Client introuvable.", 404);
  const { action } = await body(req);

  if (action === "reset") {
    const link = await createResetLink(user.id);
    let emailed = false;
    if (mailConfigured()) {
      const m = resetEmail(user.name, link);
      emailed = await sendMail(user.email, m.subject, m.html, m.text);
    }
    return json({ link, emailed });
  }
  if (action === "make-admin") {
    await q("INSERT INTO admins (email, added_by) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.email, admin!.email]);
    return json({ ok: true });
  }
  return fail("Action inconnue.");
}
