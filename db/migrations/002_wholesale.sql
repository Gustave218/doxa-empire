-- Wholesale ("vente en gros"): a product can require a minimum quantity per order.
ALTER TABLE products ADD COLUMN IF NOT EXISTS wholesale boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS min_qty integer NOT NULL DEFAULT 1 CHECK (min_qty >= 1 AND min_qty <= 100000);
