# shellcheck shell=bash disable=SC2034
# Shared settings for the Doxa Empire server scripts (sourced, not run).
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR=/var/lib/doxa                 # uploads + built releases (never inside the code folder)
APP_USER=doxa
SERVICE=doxa-empire
ENV_FILE="$APP_DIR/.env"
NGINX_SITE=/etc/nginx/sites-available/doxa-empire
BACKUP_DIR=/var/backups/doxa

say()  { echo -e "\033[1;35m==>\033[0m $*"; }
ok()   { echo -e "\033[0;32m✔ $*\033[0m"; }
warn() { echo -e "\033[1;33m⚠ $*\033[0m"; }
die()  { echo -e "\033[0;31m✘ $*\033[0m" >&2; exit 1; }
as_app() { runuser -u "$APP_USER" -- env HOME="/home/$APP_USER" bash -c "$1"; }
git_app() { git -c safe.directory="$APP_DIR" -C "$APP_DIR" "$@"; }
port_free() { [ -z "$(ss -Hltn "sport = :$1")" ]; }
