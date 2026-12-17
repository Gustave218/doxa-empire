import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { Header } from "@/components/Header";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CatalogProvider } from "@/components/CatalogProvider";
import { PublicOnly } from "@/components/PublicOnly";
import { getCatalog } from "@/lib/server/catalog";
import { getUser } from "@/lib/server/auth";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Doxa Empire · Mode, formation et vie à Nairobi", template: "%s · Doxa Empire" },
  description: "Achetez robes et sandales maasaï faites main, apprenez à bâtir votre business avec nos vidéos et ebooks, et installez vous à Nairobi en toute confiance.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1 };

// Products, prices and the signed-in user come from the database on each request.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ products, settings }, user] = await Promise.all([getCatalog(), getUser()]);
  const initialUser = user ? { id: user.id, email: user.email, name: user.name, phone: user.phone, isAdmin: user.isAdmin } : null;
  return (
    <html lang="fr" className={sans.variable}>
      <body>
        <CatalogProvider products={products} settings={settings}>
        <AuthProvider initialUser={initialUser}>
        <CartProvider>
          <a href="#main" className="skip">Aller au contenu</a>
          <PublicOnly><Header /></PublicOnly>
          <main id="main">{children}</main>
          <PublicOnly><Footer /><CartDrawer /><WhatsAppButton /></PublicOnly>
        </CartProvider>
        </AuthProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
