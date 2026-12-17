import path from "node:path";
import fsp from "node:fs/promises";
import sharp from "sharp";
import { adminApi } from "@/lib/server/admin";
import { ensureDirs, filePath, newName, readBody, saveBody, TooBig } from "@/lib/server/files";
import { fail, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const MB = 1024 * 1024;
const KINDS = {
  image:   { exts: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"], max: 25 * MB, label: "image" },
  pdf:     { exts: [".pdf", ".epub"], max: 200 * MB, label: "PDF" },
  video:   { exts: [".mp4", ".webm", ".mov", ".m4v"], max: 4096 * MB, label: "vidéo" },
  preview: { exts: [".mp4", ".webm", ".mov", ".m4v"], max: 300 * MB, label: "extrait vidéo" },
} as const;

// Upload: the file is sent as the raw request body (?kind=..., header x-file-name),
// so big videos stream to disk with a progress bar in the dashboard.
//   image   -> resized to WebP, public  (/media/...)
//   preview -> public video             (/media/...)
//   pdf     -> private (ebook file, buyers only)
//   video   -> private (full course, buyers only)
export async function POST(req: Request) {
  const { error } = await adminApi();
  if (error) return error;
  const kind = new URL(req.url).searchParams.get("kind") as keyof typeof KINDS;
  const spec = KINDS[kind];
  if (!spec) return fail("Type de fichier inconnu.");
  const original = decodeURIComponent(req.headers.get("x-file-name") || "fichier");
  const ext = path.extname(original).toLowerCase();
  if (!(spec.exts as readonly string[]).includes(ext)) return fail(`Format non accepté pour une ${spec.label} (${spec.exts.join(", ")}).`);
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > spec.max) return fail(`Fichier trop lourd (max ${Math.round(spec.max / MB)} Mo).`, 413);
  const base = path.basename(original, ext);

  try {
    if (kind === "image") {
      const buf = await readBody(req, spec.max);
      await ensureDirs();
      const name = newName(base, ".webp");
      const out = filePath("public", name)!;
      const info = await sharp(buf, { failOn: "error" }).rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 }).toFile(out);
      return json({ url: `/media/${name}`, width: info.width, height: info.height, size: info.size });
    }
    const bucket = kind === "preview" ? "public" : "private";
    const name = newName(base, ext);
    const { full, size } = await saveBody(req, bucket, name, spec.max);
    if (ext === ".pdf") {
      const fh = await fsp.open(full, "r");
      const head = Buffer.alloc(5);
      await fh.read(head, 0, 5, 0); await fh.close();
      if (head.toString() !== "%PDF-") { await fsp.rm(full, { force: true }); return fail("Ce fichier n’est pas un vrai PDF."); }
    }
    return bucket === "public" ? json({ url: `/media/${name}`, size }) : json({ name, size });
  } catch (e) {
    if (e instanceof TooBig) return fail(`Fichier trop lourd (max ${Math.round(spec.max / MB)} Mo).`, 413);
    if ((e as Error).message === "empty") return fail("Le fichier est vide.");
    console.error("[upload]", e);
    return fail(kind === "image" ? "Image illisible. Essayez une photo JPG ou PNG." : "Échec de l’envoi. Réessayez.", 500);
  }
}
