#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Nightly backup for the self-hosted stack.
#
# On a free-tier VPS there is no SLA and no managed snapshot: this script is the
# only thing standing between you and starting the app over from zero. Install
# it on the HOST (not in a container):
#
#   sudo install -m 755 deploy/backup.sh /usr/local/bin/innings-backup
#   sudo tee /etc/innings-backup.env >/dev/null <<'EOF'
#   PG_CONTAINER=supabase-db
#   PGPASSWORD=your-db-password
#   STORAGE_VOLUME=/home/ubuntu/supabase/docker/volumes/storage
#   BACKUP_DIR=/var/backups/innings
#   KEEP_DAYS=14
#   EOF
#   sudo chmod 600 /etc/innings-backup.env
#   ( sudo crontab -l 2>/dev/null; echo '17 2 * * * /usr/local/bin/innings-backup >> /var/log/innings-backup.log 2>&1' ) | sudo crontab -
#
# Then actually test a restore. A backup you have never restored is a guess.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

[ -f /etc/innings-backup.env ] && . /etc/innings-backup.env

PG_CONTAINER="${PG_CONTAINER:-supabase-db}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/innings}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STORAGE_VOLUME="${STORAGE_VOLUME:-}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

echo "[$(date -uIs)] backup $STAMP starting"

# ── Database ────────────────────────────────────────────────────────────────
DB_FILE="$BACKUP_DIR/db-$STAMP.dump"
docker exec -e PGPASSWORD="${PGPASSWORD:-}" "$PG_CONTAINER" \
  pg_dump -U postgres -d postgres -Fc --no-owner --no-acl > "$DB_FILE"

# A 0-byte or truncated dump is worse than no dump, because it hides the gap.
if ! pg_restore --list "$DB_FILE" >/dev/null 2>&1; then
  echo "ERROR: $DB_FILE is not a readable dump — backup FAILED" >&2
  rm -f "$DB_FILE"
  exit 1
fi
echo "  db   → $DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

# ── Uploaded images ─────────────────────────────────────────────────────────
if [ -n "$STORAGE_VOLUME" ] && [ -d "$STORAGE_VOLUME" ]; then
  ST_FILE="$BACKUP_DIR/storage-$STAMP.tar.zst"
  tar -C "$(dirname "$STORAGE_VOLUME")" -I 'zstd -3' -cf "$ST_FILE" "$(basename "$STORAGE_VOLUME")"
  echo "  files → $ST_FILE ($(du -h "$ST_FILE" | cut -f1))"
fi

# ── Retention ───────────────────────────────────────────────────────────────
find "$BACKUP_DIR" -maxdepth 1 -name 'db-*.dump'        -mtime "+$KEEP_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -name 'storage-*.tar.zst' -mtime "+$KEEP_DAYS" -delete

# ── Off-box copy ────────────────────────────────────────────────────────────
# A backup on the same VPS dies with the VPS. Oracle reclaims idle Always Free
# instances, so this is not a theoretical risk. Uncomment ONE of these:
#
#   rclone copy "$BACKUP_DIR" remote:innings-backups --max-age 25h
#   oci os object bulk-upload -bn innings-backups --src-dir "$BACKUP_DIR" --overwrite
#
if [ -n "${OFFSITE_CMD:-}" ]; then
  echo "  offsite → $OFFSITE_CMD"
  eval "$OFFSITE_CMD"
fi

echo "[$(date -uIs)] backup $STAMP ok"
