import { getUser } from "@/lib/server/auth";
import { json } from "@/lib/server/http";
import { libraryOf } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

// Courses and ebooks the signed-in user has paid for (admins see everything).
export async function GET() {
  const u = await getUser();
  if (!u) return json({ slugs: [], admin: false });
  return json({ slugs: Array.from(await libraryOf(u.id)), admin: u.isAdmin });
}
