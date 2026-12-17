import { adminPage } from "@/lib/server/admin";
import { q } from "@/lib/server/db";
import { Ic } from "../icons";
import { PageHead } from "../PageHead";
import { fmtDate, waTo } from "../lib";
import { EnquiryStatus } from "./EnquiryStatus";

export const dynamic = "force-dynamic";

type Enq = { id: string; status: "new" | "contacted" | "closed"; created_at: string; data: { name?: string; nationality?: string; whatsapp?: string; email?: string; school?: string; arrival?: string; message?: string; services?: string[] } };

export default async function EnquiriesPage() {
  await adminPage();
  const rows = await q<Enq>("SELECT * FROM enquiries ORDER BY (status = 'new') DESC, created_at DESC LIMIT 200");
  return (
    <>
      <PageHead title="Demandes voyage" sub="Formulaire « Voyage & études à Nairobi ». Recontactez chaque personne puis changez le statut.">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a download href="/api/admin/export/demandes" className="ad-btn"><Ic.download size={16} /> Export Excel (CSV)</a>
      </PageHead>
      {rows.length ? (
        <div className="ad-enq">
          {rows.map((e) => {
            const d = e.data;
            const wa = waTo(d.whatsapp, `Bonjour ${(d.name || "").split(" ")[0]}, ici Doxa Empire. Merci pour votre demande pour Nairobi !`);
            return (
              <section key={e.id} className="ad-card" style={{ marginTop: 0 }}>
                <div className="ad-card-head">
                  <div><h2>{d.name || "Sans nom"}</h2><p className="ad-small ad-muted">{fmtDate(e.created_at, true)}{d.nationality ? ` · ${d.nationality}` : ""}</p></div>
                  <EnquiryStatus id={e.id} status={e.status} />
                </div>
                <dl className="ad-dl">
                  {d.services?.length ? <><dt>Services</dt><dd>{d.services.join(", ")}</dd></> : null}
                  {d.school && <><dt>École</dt><dd>{d.school}</dd></>}
                  {d.arrival && <><dt>Arrivée</dt><dd>{d.arrival}</dd></>}
                  <dt>WhatsApp</dt><dd>{d.whatsapp || "—"}</dd>
                  <dt>Email</dt><dd>{d.email || "—"}</dd>
                </dl>
                {d.message && <p className="ad-msg">{d.message}</p>}
                <div className="ad-steps" style={{ marginTop: 12 }}>
                  {wa && <a className="ad-btn ad-btn-wa ad-btn-sm" href={wa} target="_blank" rel="noreferrer"><Ic.chat size={15} /> WhatsApp</a>}
                  {d.email && <a className="ad-btn ad-btn-sm" href={`mailto:${d.email}?subject=${encodeURIComponent("Votre projet à Nairobi · Doxa Empire")}`}><Ic.mail size={15} /> Email</a>}
                </div>
              </section>
            );
          })}
        </div>
      ) : <div className="ad-card"><p className="ad-empty">Aucune demande pour le moment. Elles arrivent ici depuis la page Voyage.</p></div>}
    </>
  );
}
