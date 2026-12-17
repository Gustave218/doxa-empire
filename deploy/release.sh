#!/usr/bin/env bash
#
# Builds the code in /opt/doxa-empire into a new release, tests it on a spare port,
# then switches the site to it (a second or two of downtime). If anything fails,
# the site keeps running the previous release untouched.
#
#   cd /opt/doxa-empire && git pull && bash deploy/release.sh
set -euo pipefail
source "$(dirname "$0")/common.sh"
[ "$(id -u)" = 0 ] || die "Run as root."
[ -f "$ENV_FILE" ] || die "No settings file: run deploy/server-setup.sh first."
PORT="$(grep '^PORT=' "$ENV_FILE" | cut -d= -f2)"
SHA="$(git_app rev-parse --short HEAD)"
REL="$DATA_DIR/releases/$(date +%Y%m%d-%H%M%S)-$SHA"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

say "Building $SHA (a few minutes; runs at low priority so Guzones is not slowed down)"
# npm download, retried: a dropped connection to the registry should not stop a release
for attempt in 1 2 3 4; do
  if as_app "cd '$APP_DIR' && nice -n 10 npm ci --no-audit --no-fund --loglevel=error --fetch-retries=6 --fetch-retry-mintimeout=10000 --fetch-retry-maxtimeout=90000"; then break; fi
  [ "$attempt" = 4 ] && die "Could not download the packages from npm (network). Nothing was changed on the site; run again later."
  warn "npm download failed (attempt $attempt), retrying in 20 s"; sleep 20
done
as_app "cd '$APP_DIR' && NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 nice -n 10 node_modules/.bin/next build"

say "Preparing release $REL"
SWITCHED=0
cleanup() { [ "$SWITCHED" = 1 ] || rm -rf "$REL"; }
trap cleanup EXIT
mkdir -p "$REL"
cp -a "$APP_DIR/.next/standalone/." "$REL/"
mkdir -p "$REL/.next" && cp -a "$APP_DIR/.next/static" "$REL/.next/static"
cp -a "$APP_DIR/public" "$REL/public"
rm -f "$REL"/.env*
chown -R "$APP_USER:$APP_USER" "$REL"

say "Updating the database"
as_app "cd '$APP_DIR' && node --env-file='$ENV_FILE' scripts/migrate.mjs && node --env-file='$ENV_FILE' scripts/seed.mjs"

say "Testing the new release on a spare port"
TEST_PORT=""; for p in $(seq 3250 3299); do port_free "$p" && { TEST_PORT=$p; break; }; done
[ -n "$TEST_PORT" ] || die "No spare port for the test."
# settings come from .env; PORT/HOSTNAME given here win over the file
runuser -u "$APP_USER" -- env HOME="/home/$APP_USER" PORT="$TEST_PORT" HOSTNAME=127.0.0.1 \
  bash -c "cd '$REL' && exec node --env-file='$ENV_FILE' server.js" >/tmp/doxa-release-test.log 2>&1 &
TEST_PID=$!
code=""
for _ in $(seq 1 40); do
  sleep 1
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$TEST_PORT/" || true)"
  [ "$code" = 200 ] && break
done
kill "$TEST_PID" 2>/dev/null || true; wait "$TEST_PID" 2>/dev/null || true
if [ "$code" != 200 ]; then
  tail -30 /tmp/doxa-release-test.log >&2 || true
  die "The new release did not start (HTTP $code). The site still runs the previous release."
fi
ok "New release answers 200"

PREV="$(readlink -f "$DATA_DIR/current" 2>/dev/null || true)"
SWITCHED=1
ln -sfn "$REL" "$DATA_DIR/current.new" && mv -T "$DATA_DIR/current.new" "$DATA_DIR/current"
systemctl enable "$SERVICE" >/dev/null 2>&1 || true
systemctl restart "$SERVICE"
for _ in $(seq 1 30); do
  sleep 1
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/" || true)"
  [ "$code" = 200 ] && break
done
if [ "$code" != 200 ]; then
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$DATA_DIR/current.new" && mv -T "$DATA_DIR/current.new" "$DATA_DIR/current"
    systemctl restart "$SERVICE"
    die "The site did not answer after the switch; went back to the previous release."
  fi
  die "The site did not answer (HTTP $code). See: journalctl -u $SERVICE -n 50"
fi
ok "Site switched to $SHA"

# keep the 3 newest releases (for quick rollback)
ls -1dt "$DATA_DIR"/releases/*/ 2>/dev/null | tail -n +4 | xargs -r rm -rf
