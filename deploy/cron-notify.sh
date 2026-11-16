#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Replaces the two Vercel crons from vercel.json.
#
#   morning → "Aaj match hai!" for every fixture scheduled today
#   evening → practice + weekend reminders
#
# The route checks `Authorization: Bearer $CRON_SECRET`, so this works from
# anywhere — but keep it on the VPS so it stays behind your own firewall.
#
#   sudo install -m 755 deploy/cron-notify.sh /usr/local/bin/innings-cron
#   sudo tee /etc/innings-cron.env >/dev/null <<'EOF'
#   APP_URL=https://innings.codewithrizi.online
#   CRON_SECRET=<same value as the app>
#   EOF
#   sudo chmod 600 /etc/innings-cron.env
#
#   # Times are PKT, same as the old Vercel schedule (04:00 and 13:00 UTC)
#   ( sudo crontab -l 2>/dev/null
#     echo '0 9  * * * /usr/local/bin/innings-cron morning >> /var/log/innings-cron.log 2>&1'
#     echo '0 18 * * * /usr/local/bin/innings-cron evening >> /var/log/innings-cron.log 2>&1'
#   ) | sudo crontab -
#
# (Set the VPS clock to PKT with `sudo timedatectl set-timezone Asia/Karachi`,
#  or keep UTC and use 0 4 / 0 13 instead.)
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

[ -f /etc/innings-cron.env ] && . /etc/innings-cron.env

JOB="${1:-}"
APP_URL="${APP_URL:-}"
CRON_SECRET="${CRON_SECRET:-}"

if [ "$JOB" != "morning" ] && [ "$JOB" != "evening" ]; then
  echo "usage: $0 morning|evening" >&2
  exit 2
fi
if [ -z "$APP_URL" ] || [ -z "$CRON_SECRET" ]; then
  echo "APP_URL and CRON_SECRET must be set (see /etc/innings-cron.env)" >&2
  exit 2
fi

# Push sends can be slow with many fixtures; the route allows up to 60s of work.
HTTP_CODE=$(curl -sS -o /tmp/innings-cron-$JOB.out -w '%{http_code}' \
  --max-time 180 --retry 2 --retry-delay 10 --retry-connrefused \
  -H "Authorization: Bearer $CRON_SECRET" \
  "$APP_URL/api/cron/notify?job=$JOB")

BODY=$(cat /tmp/innings-cron-$JOB.out 2>/dev/null || true)
echo "[$(date -uIs)] $JOB → HTTP $HTTP_CODE $BODY"

if [ "$HTTP_CODE" != "200" ]; then
  # 401 almost always means CRON_SECRET here and in the app have drifted apart.
  echo "ERROR: $JOB job failed with HTTP $HTTP_CODE" >&2
  exit 1
fi
