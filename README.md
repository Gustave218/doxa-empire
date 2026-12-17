# Doxa Empire

Website of Doxa Empire: shop (dresses, Maasai sandals), video courses, ebooks,
and "Voyage & études à Nairobi". French UI, prices entered in USD and shown in
USD or KES. Payment is manual for now (WhatsApp).

## Branches

- `main`: the current site on Vercel (doxa-empire.vercel.app).
- `contabo-backend`: self-hosted version with its own PostgreSQL database,
  customer accounts, orders, uploads and the **admin dashboard** (`/admin`).
  See **[DEPLOY.md](DEPLOY.md)**: `deploy/server-setup.sh` puts it live on the
  Contabo server next to Guzones, `deploy/update.sh` updates it.

## Run locally

```bash
npm install
cp .env.example .env.local     # set DATABASE_URL to a local PostgreSQL
npm run db:setup               # create tables + starting products + first admin
npm run dev
```

## Where things are

| Path | What |
|---|---|
| `app/admin/` | Admin dashboard (products, orders, customers, travel requests, admins, settings) |
| `app/api/` | Accounts, orders, protected files, admin API, uploads |
| `lib/server/` | Database, sessions, catalogue, orders, files, email (server only) |
| `db/migrations/` | Database tables (applied automatically at start) |
| `db/seed-products.json` | Starting catalogue (loaded once into an empty database) |
| `deploy/` | Server setup, safe releases (build, test, switch), updates, backups |
