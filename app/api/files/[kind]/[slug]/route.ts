import path from "node:path";
import { getUser } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { embedUrl, filePath, sendFile } from "@/lib/server/files";
import { libraryOf } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

// Paid content: an ebook's PDF or a course's full video, for buyers whose order
// is paid (or admins). ?info=1 returns how to play the video instead of the file.
export async function GET(req: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  if (kind !== "ebook" && kind !== "video") return new Response("Not found", { status: 404 });
  const user = await getUser();
  if (!user) return Response.json({ error: "Connectez vous pour accéder à ce contenu." }, { status: 401 });
  const p = await one<{ type: string; name: string; file_path: string | null; video_url: string | null; video_path: string | null }>(
    "SELECT type, name, file_path, video_url, video_path FROM products WHERE slug = $1", [slug]);
  if (!p || p.type !== kind) return new Response("Not found", { status: 404 });
  if (!user.isAdmin && !(await libraryOf(user.id)).has(slug)) {
    return Response.json({ error: "Ce contenu est disponible après confirmation de votre paiement." }, { status: 403 });
  }

  if (kind === "ebook") {
    const full = p.file_path ? filePath("private", p.file_path) : null;
    if (!full) return Response.json({ error: "Le fichier n’est pas encore disponible. Contactez-nous sur WhatsApp." }, { status: 404 });
    return sendFile(req, full, { download: `${p.name}${path.extname(full)}` });
  }

  const info = new URL(req.url).searchParams.has("info");
  if (info) {
    if (p.video_url) return Response.json(embedUrl(p.video_url));
    if (p.video_path) return Response.json({ kind: "video", src: `/api/files/video/${slug}` });
    return Response.json({ error: "La vidéo n’est pas encore disponible." }, { status: 404 });
  }
  const full = p.video_path ? filePath("private", p.video_path) : null;
  if (!full) return new Response("Not found", { status: 404 });
  return sendFile(req, full);
}
