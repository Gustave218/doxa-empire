import type { Metadata } from "next";
import { ChatIcon, PinIcon, PhoneIcon } from "@/components/Icons";
import { WA_HELLO, WHATSAPP_DISPLAY, WHATSAPP_NUMBER, waLink } from "@/lib/contact";

export const metadata: Metadata = { title: "Contact", description: "Écrivez à Doxa Empire sur WhatsApp ou rendez nous visite à Nairobi ou Kinshasa." };

const CHANNELS = [
  { Icon: ChatIcon, t: "WhatsApp", d: "Réponse la plus rapide, de 8 h à 21 h tous les jours", v: WHATSAPP_DISPLAY, href: waLink(WA_HELLO) },
  { Icon: PhoneIcon, t: "Appel", d: "Du lundi au samedi, de 9 h à 18 h (heure de Nairobi)", v: WHATSAPP_DISPLAY, href: `tel:+${WHATSAPP_NUMBER}` },
  { Icon: PinIcon, t: "Nairobi", d: "Sur rendez vous", v: "Nairobi, Kenya" },
  { Icon: PinIcon, t: "Kinshasa", d: "Sur rendez vous", v: "Kinshasa, RD Congo" },
];

export default function ContactPage() {
  return (
    <div className="wrap section">
      <div className="section-head center">
        <p className="eyebrow">Contact</p>
        <h1 className="serif display-xl">Nous serions ravis <em>de vous lire.</em></h1>
        <p className="lede center-block">Une question sur une commande, un cours ou votre installation à Nairobi ? Contactez nous comme vous préférez.</p>
      </div>
      <div className="contact-grid">
        {CHANNELS.map(({ Icon, t, d, v, href }) => {
          const body = (
            <>
              <Icon size={26} />
              <h2 className="serif h3">{t}</h2>
              <p className="muted small">{d}</p>
              <p className="contact-v">{v}</p>
            </>
          );
          return href ? (
            <a key={t} className="contact-card" href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{body}</a>
          ) : (
            <div key={t} className="contact-card">{body}</div>
          );
        })}
      </div>
    </div>
  );
}
