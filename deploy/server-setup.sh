#!/usr/bin/env bash
#
# First-time setup of Doxa Empire on the Contabo server, NEXT TO Guzones.
#
#   bash /opt/doxa-empire/deploy/server-setup.sh doxa-domain.com
#   bash /opt/doxa-empire/deploy/server-setup.sh auto      # temporary https://doxa.<ip>.sslip.io address
#
# What it creates (and the only things it touches):
#   - system user "doxa", folders /var/lib/doxa (uploads, releases) and /var/backups/doxa
#   - a NEW PostgreSQL role + database "doxa" in the existing PostgreSQL (other databases untouched)
#   - /opt/doxa-empire/.env (secrets, readable by doxa only)
#   - systemd service "doxa-empire" on a free local port (3100-3199)
#   - Nginx file /etc/nginx/sites-available/doxa-empire (other sites untouched; checked with nginx -t
#     before a graceful reload) and an SSL certificate for this domain only
#   - nightly backup in /etc/cron.d/doxa-empire
# It installs or upgrades NO system package and never restarts Nginx, PostgreSQL or Guzones services.
# Safe to run again (keeps the existing .env, database and uploads).
set -euo pipefail
source "$(dirname "$0")/common.sh"

DOMAIN="${1:-}"; ADMIN_EMAIL="${2:-gustave@guzones.com}"
[ "$(id -u)" = 0 ] || die "Run as root."
[ -n "$DOMAIN" ] || die "Usage: server-setup.sh DOMAIN|auto [ADMIN_EMAIL]"
[[ "$APP_DIR" == /opt/* ]] || die "Put the code in /opt/doxa-empire (it is in $APP_DIR)."

# ---------- 1. tools already on the server ----------
for c in node npm psql nginx certbot openssl curl git ss runuser; do command -v "$c" >/dev/null || die "'$c' is not installed on this server."; done
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=6)?0:1)' || die "Node.js 20.6 or newer is needed (found $(node -v))."
systemctl is-active --quiet postgresql || die "PostgreSQL is not running."
systemctl is-active --quiet nginx || die "Nginx is not running."
PUBLIC_IP="$(curl -4 -fsS --max-time 10 https://api.ipify.org || hostname -I | awk '{print $1}')"
if [ "$DOMAIN" = auto ]; then DOMAIN="doxa.${PUBLIC_IP//./-}.sslip.io"; fi
[[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] || die "This does not look like a domain: $DOMAIN"
say "Setting up https://$DOMAIN (server $PUBLIC_IP)"

# The domain must not already be served by another site (e.g. Guzones).
used_by="$(grep -RlsE "server_name[^;]*[[:space:]]$DOMAIN([[:space:];])" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | grep -v doxa-empire || true)"
if [ -n "$used_by" ]; then
  die "Another Nginx site already uses $DOMAIN. Nothing was changed."
fi

# ---------- 2. user and folders ----------
id -u "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$DATA_DIR/uploads" "$DATA_DIR/releases" "$BACKUP_DIR"
chown -R "$APP_USER:$APP_USER" "$DATA_DIR" "$APP_DIR"
chmod 750 "$DATA_DIR"; chmod 700 "$BACKUP_DIR"
ok "User '$APP_USER' and folders ready"

# ---------- 3. database + settings ----------
PGPORT="$(sudo -u postgres psql -tAc 'SHOW port' | tr -d '[:space:]')"
if [ -f "$ENV_FILE" ] && grep -q '^DATABASE_URL=' "$ENV_FILE"; then
  say "Keeping the existing settings file ($ENV_FILE)"
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$DOMAIN#" "$ENV_FILE"
else
  owner="$(sudo -u postgres psql -tAc "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='doxa'" | tr -d '[:space:]')"
  [ -z "$owner" ] || [ "$owner" = doxa ] || die "A database named 'doxa' already exists (owner $owner). Nothing was changed."
  PORT=""
  for p in $(seq 3100 3199); do port_free "$p" && { PORT=$p; break; }; done
  [ -n "$PORT" ] || die "No free port between 3100 and 3199."
  DB_PASS="$(openssl rand -hex 24)"
  if [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='doxa'")" = 1 ]; then
    sudo -u postgres psql -qc "ALTER ROLE doxa WITH LOGIN PASSWORD '$DB_PASS'"
  else
    sudo -u postgres psql -qc "CREATE ROLE doxa WITH LOGIN PASSWORD '$DB_PASS'"
  fi
  [ -n "$owner" ] || sudo -u postgres createdb -O doxa doxa
  ( umask 077; cat > "$ENV_FILE" <<ENV
# Doxa Empire settings (secret: do not share or commit)
NODE_ENV=production
SITE_URL=https://$DOMAIN
ADMIN_EMAIL=$ADMIN_EMAIL
DATABASE_URL=postgresql://doxa:$DB_PASS@127.0.0.1:$PGPORT/doxa
UPLOAD_DIR=$DATA_DIR/uploads
PORT=$PORT
HOSTNAME=127.0.0.1
# Emails for "mot de passe oublié" (Zoho: smtp.zoho.com, port 465), then: systemctl restart $SERVICE
# SMTP_HOST=smtp.zoho.com
# SMTP_PORT=465
# SMTP_USER=
# SMTP_PASS=
# MAIL_FROM="Doxa Empire <no-reply@$DOMAIN>"
ENV
  )
  ok "New database 'doxa' and settings file created (site port $PORT)"
fi
chown "$APP_USER:$APP_USER" "$ENV_FILE"; chmod 600 "$ENV_FILE"
PORT="$(grep '^PORT=' "$ENV_FILE" | cut -d= -f2)"

# ---------- 4. service ----------
NODE_BIN="$(command -v node)"
cat > "/etc/systemd/system/$SERVICE.service" <<UNIT
[Unit]
Description=Doxa Empire website (Next.js)
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$DATA_DIR/current
EnvironmentFile=$ENV_FILE
ExecStart=$NODE_BIN server.js
Restart=always
RestartSec=3
# keep Doxa in its own lane so it can never starve Guzones
MemoryMax=1536M
CPUWeight=80
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=$DATA_DIR

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
ok "Service '$SERVICE' defined"

# ---------- 5. build and start ----------
bash "$APP_DIR/deploy/release.sh"

# ---------- 6. Nginx (own file only) ----------
cat > "$NGINX_SITE" <<NGINX
# Doxa Empire, managed by /opt/doxa-empire/deploy/server-setup.sh
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    client_max_body_size 4200M;   # course videos

    location /api/admin/upload {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_request_buffering off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
    }
}
NGINX
ln -sfn "$NGINX_SITE" /etc/nginx/sites-enabled/doxa-empire
if ! nginx -t 2>/tmp/doxa-nginx-test.log; then
  rm -f /etc/nginx/sites-enabled/doxa-empire
  cat /tmp/doxa-nginx-test.log >&2
  die "Nginx refused the new file, so it was removed again. Other sites were not affected."
fi
systemctl reload nginx
ok "Nginx: $DOMAIN → 127.0.0.1:$PORT"

# ---------- 7. SSL for this domain only ----------
DNS_IP="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}')"
if [ "$DNS_IP" = "$PUBLIC_IP" ]; then
  if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$ADMIN_EMAIL" --redirect --keep-until-expiring; then
    ok "SSL certificate installed"
  else
    warn "SSL certificate could not be issued now (see above). The site works on http://$DOMAIN; retry later with:"
    warn "  certbot --nginx -d $DOMAIN --redirect -m $ADMIN_EMAIL --agree-tos"
  fi
else
  warn "$DOMAIN does not point to $PUBLIC_IP yet (DNS answers: ${DNS_IP:-nothing})."
  warn "Add an A record $DOMAIN → $PUBLIC_IP, wait a few minutes, then run:"
  warn "  certbot --nginx -d $DOMAIN --redirect -m $ADMIN_EMAIL --agree-tos"
fi

# ---------- 8. nightly backup ----------
cat > /etc/cron.d/doxa-empire <<CRON
# Doxa Empire nightly backup (database + uploads), kept 14 days in $BACKUP_DIR
40 4 * * * root bash $APP_DIR/deploy/backup.sh >> /var/log/doxa-backup.log 2>&1
CRON
ok "Nightly backup scheduled (04:40)"

# ---------- 9. check ----------
code="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: $DOMAIN" http://127.0.0.1/ || true)"
[[ "$code" =~ ^(200|301|308)$ ]] && ok "Site answers through Nginx ($code)" || warn "Nginx answered $code. Check: journalctl -u $SERVICE -n 50"
echo
ok "Doxa Empire is live: https://$DOMAIN"
echo "   Admin: create an account with $ADMIN_EMAIL on https://$DOMAIN/connexion, then open /admin"
