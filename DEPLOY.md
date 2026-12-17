# Putting Doxa Empire live on the Contabo server

This branch (`contabo-backend`) runs the whole site on your own server:
the website, its PostgreSQL database, customer accounts, orders, uploads
(photos, PDFs, videos) and the admin dashboard at `/admin`.

Everything below can be done from a phone with an SSH app (Termius, JuiceSSH).
Commands go in the server terminal, one block at a time.

---

## 0. Before you start

- The Contabo server's **IP address** and its **root password** (or SSH key).
- A **domain** for the site. In the domain's DNS, add an `A` record pointing to
  the server IP (for `@` and for `www`). It can take a few minutes to work.
- Ubuntu 22.04 or 24.04 on the server (Contabo's default is fine).

If the server already runs other sites (Guzones), nothing here touches them:
Doxa runs in its own containers on its own port.

## 1. Install Docker (once)

```bash
docker --version || curl -fsSL https://get.docker.com | sh
```

## 2. Download the site

The repository is private, so GitHub asks for a login. Use your GitHub username
and a **token** as the password (GitHub → Settings → Developer settings →
Personal access tokens → Fine-grained → access to `doxa-empire`, permission
*Contents: Read*).

```bash
git clone -b contabo-backend https://github.com/Gustave218/doxa-empire.git /opt/doxa-empire
cd /opt/doxa-empire
```

## 3. Settings

```bash
cp .env.example .env
openssl rand -hex 24        # copy the result: it is your database password
nano .env
```

In `.env` fill in:

| Setting | What to put |
|---|---|
| `SITE_URL` | `https://your-domain.com` |
| `ADMIN_EMAIL` | `gustave@guzones.com` (first admin) |
| `POSTGRES_PASSWORD` | the random text from `openssl rand -hex 24` |
| `APP_PORT` | `3000`, or another free port (check with `ss -ltnp \| grep :3000`) |
| `SMTP_*` | optional, for "mot de passe oublié" emails (Zoho: `smtp.zoho.com`, port `465`) |

Save with `Ctrl+O`, `Enter`, then `Ctrl+X`.

## 4. Start the site

```bash
docker compose up -d --build
docker compose logs -f app
```

The first build takes a few minutes. Wait for `Ready`, then press `Ctrl+C`
(the site keeps running). At each start the site updates its database by
itself and, the first time only, adds the current 21 products.

Check: `curl -I http://127.0.0.1:3000` should answer `200`.

## 5. Connect the domain (Nginx + free SSL)

```bash
apt install -y nginx certbot python3-certbot-nginx
nano /etc/nginx/sites-available/doxa
```

Paste (replace `your-domain.com`, and `3000` if you changed `APP_PORT`):

```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    client_max_body_size 4200M;            # big course videos

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
    }

    location /api/admin/upload {
        proxy_pass http://127.0.0.1:3000;
        proxy_request_buffering off;        # stream uploads straight to the site
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/doxa /etc/nginx/sites-enabled/doxa
nginx -t && systemctl reload nginx
certbot --nginx -d your-domain.com -d www.your-domain.com
```

Open `https://your-domain.com`: the site is live.

## 6. First login as admin

1. On the site, open **Connexion → Créer un compte** and sign up with
   `gustave@guzones.com` (choose a strong password).
2. You are admin automatically: an **Admin** button appears in the header.
   The dashboard is at `https://your-domain.com/admin`.
3. In **Administrateurs** you can add other people by email.

## 7. Things to do in the dashboard right away

- **Ebooks**: open each one in *Produits* and upload its PDF (they show
  "PDF manquant" until then). Buyers download it after you confirm payment.
- **Cours vidéo**: add the full video of each course: a YouTube link set to
  **Non répertoriée** (lightest for the server), Vimeo, or upload the file.
- **Paramètres**: check the exchange rate (USD → KES), delivery fee and the
  WhatsApp number.

How an order works: the customer presses *Payer manuellement* → you receive the
WhatsApp message and the order appears in **Commandes** as "À confirmer" →
once paid, press **Paiement reçu**: stock goes down, and any course or ebook
unlocks in the customer's *Mes commandes*.

## 8. Nightly backups (recommended)

```bash
chmod +x /opt/doxa-empire/scripts/backup.sh
crontab -e
```

Add this line, save:

```
15 3 * * * cd /opt/doxa-empire && sh scripts/backup.sh >> backups/backup.log 2>&1
```

Backups (database + uploaded files) are kept 14 days in `/opt/doxa-empire/backups`.
Copy them off the server from time to time.

Restore a database backup:

```bash
gunzip -c backups/db-YYYY-MM-DD_HHMM.sql.gz | docker compose exec -T db psql -U doxa -d doxa
```

## 9. Updating the site later

```bash
cd /opt/doxa-empire
git pull
docker compose up -d --build
```

Products, orders, accounts and uploads are kept (they live in Docker volumes,
not in the code).

## Useful commands

| Need | Command |
|---|---|
| See logs | `docker compose logs -f app` |
| Restart | `docker compose restart app` |
| Stop / start | `docker compose down` / `docker compose up -d` |
| Database console | `docker compose exec db psql -U doxa -d doxa` |
| Customers count | `docker compose exec db psql -U doxa -d doxa -c "select count(*) from users"` |

## Testing before the domain is ready

Login cookies only work over HTTPS in production. To try the site on
`http://SERVER-IP:3000` first, put `COOKIE_SECURE=false` in `.env`, change the
ports line in `docker-compose.yml` to `"3000:3000"`, run
`docker compose up -d`, and undo both once the domain and SSL work.

## Without Docker (advanced)

If PostgreSQL is already installed on the server:

```bash
sudo -u postgres psql -c "create user doxa with password 'PASSWORD'" -c "create database doxa owner doxa"
# in .env: DATABASE_URL=postgresql://doxa:PASSWORD@127.0.0.1:5432/doxa and UPLOAD_DIR=/var/lib/doxa/uploads
npm ci && npm run build && npm run db:setup
npx pm2 start "npm start" --name doxa && npx pm2 save
```
