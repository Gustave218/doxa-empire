-- Doxa Empire: first schema (PostgreSQL 13+).
-- Applied by `npm run db:migrate` (scripts/migrate.mjs), once, in a transaction.

-- ---------- accounts ----------
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL UNIQUE CHECK (email = lower(email)),
  name           text NOT NULL DEFAULT '',
  phone          text,
  password_hash  text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_login_at  timestamptz
);

-- Session cookies: only a SHA-256 hash of the token is stored.
CREATE TABLE sessions (
  token_hash  text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE TABLE password_resets (
  token_hash  text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);

-- Admins are listed by email: someone added before they sign up becomes admin
-- as soon as they create their account with that email.
CREATE TABLE admins (
  email       text PRIMARY KEY CHECK (email = lower(email)),
  added_by    text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- catalogue ----------
CREATE TABLE products (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  type         text NOT NULL CHECK (type IN ('physical', 'ebook', 'video')),
  name         text NOT NULL,
  category     text,                                   -- physical: Robes, Sandales, ...
  short        text NOT NULL DEFAULT '',               -- one-line summary (cards)
  description  text NOT NULL DEFAULT '',
  details      text[] NOT NULL DEFAULT '{}',           -- bullet list on the product page
  price_usd    numeric(10, 2) NOT NULL CHECK (price_usd >= 0),
  was_usd      numeric(10, 2) CHECK (was_usd IS NULL OR was_usd >= 0),  -- old price (promo)
  images       text[] NOT NULL DEFAULT '{}',
  colours      text[] NOT NULL DEFAULT '{}',
  sizes        jsonb NOT NULL DEFAULT '[]',            -- [{"size": "38", "stock": 5}]
  stock        integer CHECK (stock IS NULL OR stock >= 0),  -- physical without sizes; NULL = not tracked
  badge        text,                                   -- "Nouveau", "Promo", ...
  -- ebooks
  pages        integer,
  cover        jsonb,                                  -- {"bg","fg","accent"} for the drawn cover
  file_path    text,                                   -- private PDF (uploads/private/...)
  -- video courses
  minutes      integer,
  level        text,
  chapters     text[] NOT NULL DEFAULT '{}',           -- lessons (video) or chapters (ebook)
  thumb        text,                                   -- cover image / thumbnail
  video_url    text,                                   -- external link (YouTube unlisted, Vimeo, Bunny...)
  video_path   text,                                   -- or an uploaded private file
  preview_url  text,                                   -- free extract: external link...
  preview_path text,                                   -- ...or uploaded public file
  active       boolean NOT NULL DEFAULT true,
  position     integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_type_idx ON products(type, active, position);

-- ---------- orders (manual WhatsApp payment for now) ----------
CREATE TABLE orders (
  id          text PRIMARY KEY,                        -- DX + base36, shown to the buyer
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  status      text NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  currency    text NOT NULL CHECK (currency IN ('USD', 'KES')),
  subtotal    numeric(12, 2) NOT NULL,
  delivery    numeric(12, 2),                          -- NULL = to be confirmed
  total       numeric(12, 2) NOT NULL,
  total_usd   numeric(12, 2) NOT NULL,                 -- for revenue figures
  items       jsonb NOT NULL,                          -- [{slug,name,type,qty,unit,size,colour,includes}]
  customer    jsonb NOT NULL DEFAULT '{}',             -- {name,phone,email,address,notes}
  admin_note  text,
  stock_taken boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  paid_at     timestamptz
);
CREATE INDEX orders_user_idx ON orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders(status, created_at DESC);

-- ---------- travel / student requests ----------
CREATE TABLE enquiries (
  id          bigserial PRIMARY KEY,
  data        jsonb NOT NULL,
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- site settings (editable in /admin) ----------
CREATE TABLE settings (
  key    text PRIMARY KEY,
  value  jsonb NOT NULL
);
