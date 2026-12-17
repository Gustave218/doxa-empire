import { adminPage } from "@/lib/server/admin";
import { readSettings } from "@/lib/server/catalog";
import { mailConfigured } from "@/lib/server/mail";
import { PageHead } from "../PageHead";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await adminPage();
  const s = await readSettings();
  return (
    <>
      <PageHead title="Paramètres" sub="Réglages de la boutique, appliqués à tout le site dès l’enregistrement." />
      <SettingsForm initial={{
        usdKesRate: String(s.usdKesRate), deliveryUsd: String(s.deliveryUsd), freeDeliveryFromUsd: String(s.freeDeliveryFromUsd),
        bundleDiscountPct: String(Math.round(s.bundleDiscount * 100)), whatsapp: s.whatsapp,
      }} mail={mailConfigured()} />
    </>
  );
}
