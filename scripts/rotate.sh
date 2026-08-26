#!/bin/bash
# Interactive secret rotation. Values are read with `read -s` so they are never
# echoed to the terminal, never land in shell history, and never enter the
# Claude transcript. Press Enter alone to skip any one of them.
#
# Run with:   ! bash scripts/rotate.sh
set -u
cd "$(dirname "$0")/.." || exit 1
ENVF=".env.local"; SOM="$HOME/.somossha"
ok(){ printf '  \033[32m✓\033[0m %s\n' "$1"; }
no(){ printf '  \033[31m✗\033[0m %s\n' "$1"; }
sk(){ printf '  – %s\n' "$1"; }

setenv(){ # setenv KEY VALUE  → replace or append in .env.local
  local k="$1" v="$2"
  if grep -q "^$k=" "$ENVF"; then
    local tmp; tmp=$(mktemp)
    while IFS= read -r line; do
      case "$line" in "$k="*) printf '%s=%s\n' "$k" "$v";; *) printf '%s\n' "$line";; esac
    done < "$ENVF" > "$tmp"
    mv "$tmp" "$ENVF"
  else
    printf '%s=%s\n' "$k" "$v" >> "$ENVF"
  fi
  chmod 600 "$ENVF"
}

vercel_push(){ # vercel_push KEY VALUE
  local t; t=$(cat "$SOM/vercel_token" 2>/dev/null) || return 1
  npx --yes vercel env rm "$1" production --yes --token "$t" --scope somossha >/dev/null 2>&1
  printf '%s' "$2" | npx --yes vercel env add "$1" production --token "$t" --scope somossha >/dev/null 2>&1
}

echo
echo "════ Somossha secret rotation ════"
echo "Nothing you type is displayed or recorded. Enter alone = skip."
echo

# ── 1. OpenRouter ─────────────────────────────────────────────────────────────
echo "1/4  OpenRouter, openrouter.ai/settings/keys"
echo "     Delete the old key, create a new one, paste it here."
printf '     new key: '; read -rs OR; echo
if [ -n "$OR" ]; then
  case "$OR" in sk-or-v1-*)
    code=$(curl -s -o /dev/null -w '%{http_code}' https://openrouter.ai/api/v1/key -H "Authorization: Bearer $OR")
    if [ "$code" = "200" ]; then setenv OPENROUTER_API_KEY "$OR"; vercel_push OPENROUTER_API_KEY "$OR" && ok "OpenRouter verified, saved, pushed to Vercel" || no "saved locally but Vercel push failed"
    else no "OpenRouter rejected that key (HTTP $code), not saved"; fi;;
  *) no "doesn't start with sk-or-v1-, not saved";; esac
else sk "skipped"; fi
echo

# ── 2. Resend ─────────────────────────────────────────────────────────────────
echo "2/4  Resend, resend.com/api-keys"
echo "     NOTE: the old key is also used by your Gmail 'send as' for ops@ and"
echo "     somossha@. Revoking it breaks Gmail sending until you update it there too."
printf '     new key: '; read -rs RS; echo
if [ -n "$RS" ]; then
  case "$RS" in re_*)
    code=$(curl -s -o /dev/null -w '%{http_code}' https://api.resend.com/domains -H "Authorization: Bearer $RS")
    if [ "$code" = "200" ]; then setenv RESEND_API_KEY "$RS"; vercel_push RESEND_API_KEY "$RS" && ok "Resend verified, saved, pushed to Vercel" || no "saved locally but Vercel push failed"
    else no "Resend rejected that key (HTTP $code), not saved"; fi;;
  *) no "doesn't start with re_, not saved";; esac
else sk "skipped"; fi
echo

# ── 3. Supabase ───────────────────────────────────────────────────────────────
echo "3/4  Supabase, supabase.com/dashboard/account/tokens"
printf '     new token: '; read -rs SB; echo
if [ -n "$SB" ]; then
  case "$SB" in sbp_*)
    code=$(curl -s -o /dev/null -w '%{http_code}' https://api.supabase.com/v1/projects -H "Authorization: Bearer $SB" -H "User-Agent: curl/8.7.1")
    if [ "$code" = "200" ]; then printf '%s' "$SB" > "$SOM/supabase_token"; chmod 600 "$SOM/supabase_token"; ok "Supabase verified and saved"
    else no "Supabase rejected that token (HTTP $code), not saved"; fi;;
  *) no "doesn't start with sbp_, not saved";; esac
else sk "skipped"; fi
echo

# ── 4. Vercel (last: the pushes above need the old one) ───────────────────────
echo "4/4  Vercel, vercel.com/account/tokens  (scope: somossha team)"
echo "     Done last, because the steps above needed the current token."
printf '     new token: '; read -rs VC; echo
if [ -n "$VC" ]; then
  who=$(npx --yes vercel whoami --token "$VC" 2>&1 | tail -1)
  if [ -n "$who" ] && ! printf '%s' "$who" | grep -qi "error\|invalid\|not authorized"; then
    printf '%s' "$VC" > "$SOM/vercel_token"; chmod 600 "$SOM/vercel_token"; ok "Vercel verified as '$who' and saved"
  else no "Vercel rejected that token, not saved ($who)"; fi
else sk "skipped"; fi

echo
echo "Done. Tell Claude when finished, it will redeploy and send a test email."
