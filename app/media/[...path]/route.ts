import { filePath, sendFile } from "@/lib/server/files";

// Public uploads (product photos, thumbnails, free extracts).
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const full = parts.length === 1 ? filePath("public", parts[0]) : null;
  if (!full) return new Response("Not found", { status: 404 });
  return sendFile(req, full, { cache: "public, max-age=31536000, immutable" });
}
