#!/bin/sh
# Daily backup of the database and uploaded files (Docker setup).
# Run from the project folder:  sh scripts/backup.sh
# Automatic every night at 03:15:  crontab -e  then add
#   15 3 * * * cd /opt/doxa-empire && sh scripts/backup.sh >> backups/backup.log 2>&1
set -e
cd "$(dirname "$0")/.."
mkdir -p backups
STAMP=$(date +%Y-%m-%d_%H%M)
docker compose exec -T db pg_dump -U doxa -d doxa --no-owner | gzip > "backups/db-$STAMP.sql.gz"
docker compose exec -T app tar -czf - -C /data uploads > "backups/uploads-$STAMP.tar.gz"
# keep 14 days
find backups -name 'db-*.sql.gz' -mtime +14 -delete
find backups -name 'uploads-*.tar.gz' -mtime +14 -delete
echo "Backup OK: $STAMP"
