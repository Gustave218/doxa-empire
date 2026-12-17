import { getUser } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { body, fail, json, str } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ user: await getUser() });
}

export async function PUT(req: Request) {
  const u = await getUser();
  if (!u) return fail("Non connecté.", 401);
  const b = await body(req);
  const name = b.name !== undefined ? str(b.name, 120) : u.name;
  const phone = b.phone !== undefined ? str(b.phone, 30) || null : u.phone;
  if (!name) return fail("Indiquez votre nom.");
  await q("UPDATE users SET name = $1, phone = $2 WHERE id = $3", [name, phone, u.id]);
  return json({ user: { ...u, name, phone } });
}
