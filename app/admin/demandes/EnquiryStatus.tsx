"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useUi } from "../ui";

const LABEL = { new: "Nouvelle", contacted: "Contactée", closed: "Terminée" } as const;

export function EnquiryStatus({ id, status }: { id: string; status: keyof typeof LABEL }) {
  const router = useRouter();
  const { toast } = useUi();
  const [v, setV] = useState(status);
  return (
    <select className="ad-select" style={{ width: "auto", minHeight: 36, padding: "4px 10px", fontSize: 14 }} value={v} aria-label="Statut"
      onChange={async (e) => {
        const next = e.target.value as keyof typeof LABEL;
        setV(next);
        try { await api(`/api/admin/enquiries/${id}`, "PATCH", { status: next }); toast(`Demande : ${LABEL[next].toLowerCase()}`); router.refresh(); }
        catch (err) { setV(status); toast((err as Error).message, true); }
      }}>
      {Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}
