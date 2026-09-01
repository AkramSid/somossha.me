#!/bin/bash
#
# Daily backup of everything that exists in only one place.
#
#   scripts/backup.sh            take a backup
#   scripts/backup.sh --list     what backups exist
#   scripts/backup.sh --verify   prove the newest one decrypts and is intact
#
# ---------------------------------------------------------------------------
# WHAT IS AND IS NOT ALREADY SAFE
# ---------------------------------------------------------------------------
# The repository is on GitHub, so the code is not the worry. Four things are:
#
#   the database        Supabase reports `"backups":[]` and pitr disabled on
#                       this plan. There is NO restore point. A dropped table
#                       is gone.
#   ~/.somossha         every credential this project uses, single copy
#   ~/second-brain/somossha        the project wiki, not version controlled
#   ~/second-brain/raw/Somossha Outreach
#                       the BAIRA list, the send tracker and the letters. The
#                       tracker is the only record of who has been written to,
#                       and losing it is what the guard in baira-send.mjs
#                       exists to survive
#
# ---------------------------------------------------------------------------
# IT IS ENCRYPTED, BECAUSE OF WHAT IS IN IT
# ---------------------------------------------------------------------------
# The archive carries service-role keys and 2,711 personal addresses. It is
# copied to iCloud Drive so a dead laptop is survivable, which means it leaves
# this machine, which means it must be unreadable when it does.
#
# AES-256 via openssl, passphrase in the macOS Keychain. The key never touches
# the filesystem and is not in this repository. It is created on first run.
#
# **A backup nobody can restore is not a backup**, so --verify decrypts the
# newest archive and checks the tar is readable. Run it occasionally.
set -euo pipefail

KEYCHAIN_ACCOUNT="somossha-backup"
# PRIMARY IS A PLAIN DIRECTORY, NOT iCLOUD, and that is not a preference.
# ~/Library/Mobile Documents is TCC-protected, and launchd does not run with the
# Terminal's privileges, so the nightly job failed there with EPERM while a
# manual run from a shell succeeded. A backup that only works when you run it by
# hand is the backup you do not have.
DEST="$HOME/somossha-backups"
# Best effort, and never fatal. Copies here when the caller has permission,
# which is any manual run. See the note printed at the end.
OFFSITE="$HOME/Library/Mobile Documents/com~apple~CloudDocs/somossha-backups"
KEEP=14

pass() {
  # Created once, then reused. -w prints only the password.
  if ! security find-generic-password -a "$KEYCHAIN_ACCOUNT" -s "$KEYCHAIN_ACCOUNT" -w 2>/dev/null; then
    local new
    new="$(openssl rand -base64 32)"
    security add-generic-password -a "$KEYCHAIN_ACCOUNT" -s "$KEYCHAIN_ACCOUNT" -w "$new" >/dev/null
    echo "created a new backup passphrase in the login keychain" >&2
    printf '%s' "$new"
  fi
}

case "${1:-}" in
  --list)
    ls -lh "$DEST" 2>/dev/null || echo "no backups yet at $DEST"
    exit 0
    ;;
  --verify)
    newest="$(ls -t "$DEST"/*.tar.gz.enc 2>/dev/null | head -1)" || true
    [ -n "${newest:-}" ] || { echo "nothing to verify"; exit 1; }
    echo "verifying $(basename "$newest")"
    openssl enc -d -aes-256-cbc -pbkdf2 -pass "pass:$(pass)" -in "$newest" \
      | tar -tzf - > /tmp/somossha-verify.txt
    echo "decrypts and unpacks. $(wc -l < /tmp/somossha-verify.txt | tr -d ' ') entries:"
    grep -cE 'somossha/|Somossha Outreach/|\.somossha/|database.sql' /tmp/somossha-verify.txt \
      | sed 's/^/  matched expected paths: /'
    grep -E 'database\.sql$' /tmp/somossha-verify.txt | sed 's/^/  /'
    rm -f /tmp/somossha-verify.txt
    exit 0
    ;;
esac

mkdir -p "$DEST"
STAMP="$(date +%Y-%m-%d)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# 1. THE DATABASE FIRST, because it is the thing with no other copy anywhere.
#    --no-owner and --no-acl so the dump restores into a fresh project without
#    fighting over roles that will not exist there.
echo "dumping database..."
PGPASSWORD="$(tr -d '\n' < "$HOME/.somossha/supabase_db_pass")" \
  pg_dump -h aws-0-eu-central-1.pooler.supabase.com -p 5432 \
          -U postgres.tvtrybeakamaykmlenqi -d postgres \
          --no-owner --no-acl --schema=public \
          -f "$WORK/database.sql"
echo "  $(wc -l < "$WORK/database.sql" | tr -d ' ') lines"

# 2. The directories that exist nowhere else.
echo "archiving local files..."
tar -czf "$WORK/files.tar.gz" \
  -C "$HOME" ".somossha" \
  -C "$HOME/second-brain" "somossha" \
  -C "$HOME/second-brain/raw" "Somossha Outreach" 2>/dev/null

# 3. One encrypted archive, written atomically so an interrupted run cannot
#    leave a truncated file that looks like a backup.
OUT="$DEST/somossha-$STAMP.tar.gz.enc"
tar -czf - -C "$WORK" database.sql files.tar.gz \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass "pass:$(pass)" -out "$OUT.part"
mv "$OUT.part" "$OUT"
echo "wrote $(basename "$OUT") ($(du -h "$OUT" | cut -f1))"

# 3b. Offsite, if this process is allowed to write there. A dead laptop takes
#     the primary copy with it, so this is the half that matters for disaster
#     rather than for accident -- but it must never fail the run.
if mkdir -p "$OFFSITE" 2>/dev/null && cp "$OUT" "$OFFSITE/" 2>/dev/null; then
  echo "copied to iCloud Drive (offsite)"
else
  echo "NOT copied offsite: this process cannot write to iCloud Drive."
  echo "  Expected under launchd. Run scripts/backup.sh by hand occasionally,"
  echo "  or give the agent Full Disk Access, or switch OFFSITE to R2."
fi

# 4. Keep a fortnight. Deleting the oldest is safe; deleting the newest never is.
count=$(ls -1 "$DEST"/*.tar.gz.enc 2>/dev/null | wc -l | tr -d ' ')
if [ "$count" -gt "$KEEP" ]; then
  ls -t "$DEST"/*.tar.gz.enc | tail -n +$((KEEP + 1)) | while read -r old; do
    rm -f "$old"; echo "pruned $(basename "$old")"
  done
fi
echo "done. $count backup(s) retained in $DEST"
