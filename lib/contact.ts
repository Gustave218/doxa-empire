// One place for the Doxa Empire WhatsApp number and links.
export const WHATSAPP_NUMBER = "254707898058";
export const WHATSAPP_DISPLAY = "+254 707 898 058";

/** WhatsApp chat link; `number` comes from the admin settings when available. */
export const waLink = (text?: string, number: string = WHATSAPP_NUMBER) =>
  `https://wa.me/${number.replace(/\D/g, "") || WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** "254707898058" -> "+254 707 898 058" */
export const displayPhone = (n: string) => {
  const d = n.replace(/\D/g, "");
  return d.length === 12 ? `+${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : `+${d}`;
};

// Pre-filled greeting for the general WhatsApp buttons.
export const WA_HELLO =
  "Bonjour Doxa Empire, j'ai vu vos services sur votre site web et je suis intéressé(e). Pouvez-vous m'en dire plus ?";
