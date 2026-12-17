#!/usr/bin/env bash
# Update Doxa Empire to the latest code on its branch and switch the site to it.
#   bash /opt/doxa-empire/deploy/update.sh
set -euo pipefail
source "$(dirname "$0")/common.sh"
[ "$(id -u)" = 0 ] || die "Run as root."
say "Fetching the latest code"
git_app pull --ff-only
bash "$APP_DIR/deploy/release.sh"
