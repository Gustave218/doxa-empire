// Shared by server and client.
/** Turns a YouTube / Vimeo link into an embeddable player URL; other links are played as files. */
export function embedUrl(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return { kind: "iframe" as const, src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/)?.[2];
      if (id) return { kind: "iframe" as const, src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
    }
    if (host === "vimeo.com") return { kind: "iframe" as const, src: `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean)[0]}` };
    if (host.endsWith("mediadelivery.net") || host === "player.vimeo.com") return { kind: "iframe" as const, src: url };
  } catch { /* not a URL */ }
  return { kind: "video" as const, src: url };
}
