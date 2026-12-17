// One place for the Doxa Empire WhatsApp number and links.
export const WHATSAPP_NUMBER = "254707898058";
export const WHATSAPP_DISPLAY = "+254 707 898 058";

export const waLink = (text?: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

// Pre-filled greeting for the general WhatsApp buttons.
export const WA_HELLO =
  "Bonjour Doxa Empire, j'ai vu vos services sur votre site web et je suis intéressé(e). Pouvez-vous m'en dire plus ?";
