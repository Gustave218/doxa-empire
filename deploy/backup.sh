#!/usr/bin/env bash
# Nightly backup of Doxa Empire: database dump (14 days) + copy of uploaded files.
#   bash /opt/doxa-empire/deploy/backup.sh
# Restore the database:  gunzip -c /var/backups/doxa/db-DATE.sql.gz | sudo -u postgres psql -d doxa
set -euo pipefail
source "$(dirname "$0")/common.sh"
mkdir -p "$BACKUP_DIR"; chmod 700 "$BACKUP_DIR"
STAMP="$(date +%F_%H%M)"
sudo -u postgres pg_dump --no-owner --no-acl -d doxa | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"
if command -v rsync >/dev/null; then
  rsync -a --delete "$DATA_DIR/uploads/" "$BACKUP_DIR/uploads/"
else
  rm -rf "$BACKUP_DIR/uploads" && cp -a "$DATA_DIR/uploads" "$BACKUP_DIR/uploads"
fi
find "$BACKUP_DIR" -maxdepth 1 -name 'db-*.sql.gz' -mtime +14 -delete
echo "$(date '+%F %T') backup OK ($BACKUP_DIR/db-$STAMP.sql.gz)"
