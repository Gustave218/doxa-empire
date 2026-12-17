# Putting Doxa Empire live on the Contabo server (next to Guzones)

Doxa runs on the same server as Guzones **without touching it**. It follows the
way that server is already organised (apps in `/opt`, each with its own system
user, systemd service and Nginx file) and uses the Node.js, PostgreSQL, Nginx and
Certbot that are already installed. **No package is installed or upgraded.**

| Doxa gets its own | Where |
|---|---|
| Code | `/opt/doxa-empire` (branch `contabo-backend`) |
| System user | `doxa` |
| Database | new role + database `doxa` in the existing PostgreSQL |
| Settings and passwords | `/opt/doxa-empire/.env` (created automatically, readable by `doxa` only) |
| Uploads and built versions | `/var/lib/doxa` |
| Service | `doxa-empire` on a free local port (3100–3199) |
| Nginx | `/etc/nginx/sites-available/doxa-empire` + SSL for Doxa's domain only |
| Backups | `/var/backups/doxa`, every night at 04:40 |

Guzones' files, services, databases, Nginx files and certificates are never
modified. Nginx is only *reloaded* (gracefully, after `nginx -t` passes), and
the Doxa service is capped at 1.5 GB of memory so it can never starve Guzones.

---

## 1. Give the server read access to the Doxa code (once)

On the server, as root:

```bash
ssh-keygen -t ed25519 -N "" -C doxa-deploy -f /root/.ssh/doxa_deploy
cat /root/.ssh/doxa_deploy.pub
```

Add the printed line to GitHub → **doxa-empire → Settings → Deploy keys → Add
deploy key** (leave "Allow write access" off). Or send it to Claude, who can add it.

## 2. Download the code

```bash
git clone -b contabo-backend \
  -c core.sshCommand="ssh -i /root/.ssh/doxa_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" \
  git@github.com:Gustave218/doxa-empire.git /opt/doxa-empire
```

(This key is used for Doxa only; the Guzones deploy key is not changed.)

## 3. Point the domain to the server

In the DNS of Doxa's domain, add an **A record** to the server's IP address.
If there is no domain yet, use `auto` in the next step: the site gets a
temporary HTTPS address like `https://doxa.1-2-3-4.sslip.io`. You can move to
the real domain later by running the setup again with it.

## 4. Run the setup

```bash
bash /opt/doxa-empire/deploy/server-setup.sh your-domain.com
# or, without a domain yet:
bash /opt/doxa-empire/deploy/server-setup.sh auto
```

It takes about 3–5 minutes (the build runs at low priority). It ends with
`Doxa Empire is live: https://…`. If the domain did not point to the server yet,
it tells you the one `certbot` command to run once DNS is ready.

## 5. Log in as admin

1. Open `https://your-domain.com/connexion` → **Créer un compte**.
2. Sign up with **gustave@guzones.com** → you are admin. An **Admin** button
   appears in the header; the dashboard is at `/admin`.
3. Add other admins by email in **Administrateurs**.

Then in the dashboard: upload the PDF of each ebook and the full video of each
course (they show "PDF manquant" / "Vidéo manquante"), and check **Paramètres**
(exchange rate, delivery, WhatsApp number).

---

## Updating the site later

```bash
bash /opt/doxa-empire/deploy/update.sh
```

It pulls the latest `contabo-backend` code, builds a new version, tests it on a
spare port and only then switches the site to it (about a second of downtime).
If anything fails, the site keeps running the previous version.

## Password emails (optional)

```bash
nano /opt/doxa-empire/.env      # fill SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM (remove the #)
systemctl restart doxa-empire
```

Until then, the admin can create a reset link in **Clients** and send it on WhatsApp.

## Useful commands

| Need | Command |
|---|---|
| Live logs | `journalctl -u doxa-empire -f` |
| Restart | `systemctl restart doxa-empire` |
| Status | `systemctl status doxa-empire` |
| Go back to the previous version | `ls -t /var/lib/doxa/releases` then `ln -sfn /var/lib/doxa/releases/OLDER /var/lib/doxa/current && systemctl restart doxa-empire` |
| Back up now | `bash /opt/doxa-empire/deploy/backup.sh` |
| Restore the database | `gunzip -c /var/backups/doxa/db-DATE.sql.gz \| sudo -u postgres psql -d doxa` |
| Database console | `sudo -u postgres psql -d doxa` |

## Removing Doxa completely

```bash
systemctl disable --now doxa-empire && rm /etc/systemd/system/doxa-empire.service
rm /etc/nginx/sites-enabled/doxa-empire /etc/nginx/sites-available/doxa-empire && nginx -t && systemctl reload nginx
rm /etc/cron.d/doxa-empire
sudo -u postgres dropdb doxa && sudo -u postgres dropuser doxa
rm -rf /opt/doxa-empire /var/lib/doxa      # keeps /var/backups/doxa
```

## Other servers: Docker

On a server without Node.js/PostgreSQL, `Dockerfile` and `docker-compose.yml`
run the site and its database in containers: copy `.env.example` to `.env`,
fill it in, and run `docker compose up -d --build`, then put Nginx in front of
port 3000 (as in section 4's Nginx file).
