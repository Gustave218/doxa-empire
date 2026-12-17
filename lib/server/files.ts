import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

// Uploaded files live on the server disk, outside the code:
//   UPLOAD_DIR/public   photos, thumbnails, free video extracts  -> served at /media/<name>
//   UPLOAD_DIR/private  ebook PDFs and full course videos         -> only via /api/files (paid buyers, admins)
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads"));
export type Bucket = "public" | "private";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
  ".pdf": "application/pdf", ".epub": "application/epub+zip",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".m4v": "video/mp4",
};
export const contentType = (name: string) => TYPES[path.extname(name).toLowerCase()] || "application/octet-stream";

/** Resolves a stored name inside a bucket; refuses anything that would escape it. */
export function filePath(bucket: Bucket, name: string) {
  const base = path.join(UPLOAD_DIR, bucket);
  const full = path.resolve(base, name);
  if (!full.startsWith(base + path.sep) || !/^[a-z0-9][a-z0-9._-]*$/i.test(path.basename(full))) return null;
  return full;
}

export async function ensureDirs() {
  await fsp.mkdir(path.join(UPLOAD_DIR, "public"), { recursive: true });
  await fsp.mkdir(path.join(UPLOAD_DIR, "private"), { recursive: true });
}

export const newName = (base: string, ext: string) => {
  const clean = base.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "file";
  return `${clean}-${crypto.randomBytes(4).toString("hex")}${ext}`;
};

/** Streams a file, with HTTP Range support (needed for video seeking on phones). */
export async function sendFile(req: Request, full: string, opts: { download?: string; cache?: string } = {}) {
  let st: fs.Stats;
  try { st = await fsp.stat(full); } catch { return new Response("Not found", { status: 404 }); }
  if (!st.isFile()) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": contentType(full),
    "Accept-Ranges": "bytes",
    "Cache-Control": opts.cache || "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (opts.download) headers["Content-Disposition"] = `attachment; filename="${opts.download.replace(/[^a-zA-Z0-9._ -]/g, "")}"`;
  const range = req.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : st.size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : st.size - 1;
    start = Math.max(0, start); end = Math.min(st.size - 1, end);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
    const stream = Readable.toWeb(fs.createReadStream(full, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(fs.createReadStream(full)) as ReadableStream;
  return new Response(stream, { status: 200, headers: { ...headers, "Content-Length": String(st.size) } });
}

export { embedUrl } from "@/lib/embed";

export class TooBig extends Error {}

/** Streams a request body straight to disk (large videos never sit in memory). */
export async function saveBody(req: Request, bucket: Bucket, name: string, maxBytes: number) {
  const full = filePath(bucket, name);
  if (!full || !req.body) throw new Error("bad_name");
  await ensureDirs();
  let size = 0;
  const counter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > maxBytes) cb(new TooBig()); else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), counter, fs.createWriteStream(full, { flags: "wx" }));
  } catch (e) {
    await fsp.rm(full, { force: true });
    throw e;
  }
  if (!size) { await fsp.rm(full, { force: true }); throw new Error("empty"); }
  return { full, size };
}

/** Reads a (small) request body into memory, with a cap. */
export async function readBody(req: Request, maxBytes: number) {
  if (!req.body) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > maxBytes) throw new TooBig();
    chunks.push(Buffer.from(c));
  }
  return Buffer.concat(chunks);
}

/** Deletes uploaded files that no product uses any more (best effort). */
export async function removeIfUnused(refs: (string | null | undefined)[], stillUsed: (ref: string) => Promise<boolean>) {
  for (const ref of refs) {
    if (!ref) continue;
    const pub = ref.match(/^\/media\/([^/]+)$/);
    const full = pub ? filePath("public", pub[1]) : ref.startsWith("/") || ref.includes("://") ? null : filePath("private", ref);
    if (!full || (await stillUsed(ref))) continue;
    await fsp.rm(full, { force: true }).catch(() => {});
  }
}
