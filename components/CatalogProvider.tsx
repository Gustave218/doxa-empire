"use client";

// Products and public settings for client components, loaded once per page
// by the root layout (server) from the database.

import { createContext, useContext, useMemo } from "react";
import { catalogView, deliveryPrice, freeDeliveryFrom, type Product, type SiteSettings } from "@/lib/catalog";

type Ctx = ReturnType<typeof catalogView> & {
  settings: SiteSettings;
  delivery: ReturnType<typeof deliveryPrice>;
  freeFrom: ReturnType<typeof freeDeliveryFrom>;
};

const CatalogCtx = createContext<Ctx | null>(null);
export const useCatalog = () => useContext(CatalogCtx)!;

export function CatalogProvider({ products, settings, children }: { products: Product[]; settings: SiteSettings; children: React.ReactNode }) {
  const value = useMemo<Ctx>(() => ({
    ...catalogView(products), settings, delivery: deliveryPrice(settings), freeFrom: freeDeliveryFrom(settings),
  }), [products, settings]);
  return <CatalogCtx.Provider value={value}>{children}</CatalogCtx.Provider>;
}
