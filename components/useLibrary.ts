"use client";

// Courses and ebooks the signed-in user has paid for (fetched once per page load).
import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";

type Lib = { slugs: Set<string>; admin: boolean; ready: boolean };
let cache: { key: string; data: Promise<Lib> } | null = null;

export function useLibrary(): Lib & { owns: (slug: string) => boolean } {
  const { user } = useAuth();
  const [lib, setLib] = useState<Lib>({ slugs: new Set(), admin: false, ready: !user });
  useEffect(() => {
    if (!user) { setLib({ slugs: new Set(), admin: false, ready: true }); return; }
    if (!cache || cache.key !== user.id) {
      cache = {
        key: user.id,
        data: fetch("/api/library", { credentials: "same-origin" })
          .then((r) => r.json())
          .then((j) => ({ slugs: new Set<string>(j.slugs ?? []), admin: !!j.admin, ready: true }))
          .catch(() => ({ slugs: new Set<string>(), admin: false, ready: true })),
      };
    }
    let live = true;
    cache.data.then((d) => live && setLib(d));
    return () => { live = false; };
  }, [user]);
  return { ...lib, owns: (slug) => lib.admin || lib.slugs.has(slug) };
}
