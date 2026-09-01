# Session handoff: 2026-09-01 (session 24)

Twenty commits, all pushed, deploy `READY`. Four migrations (`0023`–`0026`), one
new subsystem (the site can now hear back), one campaign finished, and one
security fix that was not code at all.

Session 23's handoff is archived at `docs/handoffs/SESSION_CONTEXT_23.md`.

**`CHANGELOG.md` is the running record of what each session bought**, newest
first. Add this session's entry there before writing the next handoff.

The project's standing notes now live in **`~/second-brain/somossha/`** — a
separate root from `~/second-brain/wiki/`, which is a different project's brain.
Read `index.md` there first. `docs/AUTOPILOT.md` covers the running systems.

---

## 1. Both outreach campaigns are finished

**BAIRA: 2,711 of 2,711.** Verified against the live directory rather than
assumed: 2,486 member agencies publish 2,712 addresses, 29 publish none. Three
live addresses were never written to, and all three belong to agencies already
reached at a different address that BAIRA has since changed. Every member agency
publishing an address has been written to once, and only once.

The whole remainder went over ZeptoMail. **Resend was never touched**, so the
AUP question in §5 was not decided by default.

**Upazila offices: 486 of 488**, unchanged. Two are correctly uncontacted.

### The tracker could have mailed all 2,711 a second time

It holds personal addresses so it cannot live in the repository, and it sat on
one machine. If the file went missing — fresh clone, renamed folder, restored
backup — `existsSync` returned false, every address read as unsent, and the next
run would have sent 2,711 duplicate unsolicited letters with no error and no
prompt.

`outreach/baira-summary.json` is committed, counts only, and records how many
went out. The repository is now a witness the local file must agree with: if the
summary knows about sends the tracker cannot account for, the run refuses and
exits non-zero. Tested both ways. There is deliberately no `--force`, and a
second copy lives at `~/.somossha/baira-tracker.backup.json`.

## 2. The site can hear back

Migrations `0023`–`0026`. Full reasoning is in `ARCHITECTURE.md` under **The
site can hear back**; the parts you would otherwise relitigate:

- **`/api/mail-events`** takes delivery events from both providers. Resend is
  verified with a full Svix implementation including the replay window;
  ZeptoMail authenticates with a header secret because its `producer-signature`
  encoding is not documented well enough to implement without guessing, and a
  MAC check that passes whatever it computes is worse than none.
- **ZeptoMail's real payload is not its documented one.** `event_name` is an
  array, `event_data` is nested inside `event_message` and is itself an array,
  `details` is an array per recipient. Written from a live body.
- **That endpoint answers 200 unauthenticated and writes nothing**, because
  ZeptoMail refuses to save a webhook whose endpoint does not return 200 and its
  Verify probe may not carry the header being configured. Re-verified this
  session: a forged unauthenticated event returns 200 and inserts zero rows.
- **`/api/inbound`** stores replies. The Cloudflare worker forwards to the
  mailbox *and* posts here; forwarding is additional, never replaced.
- **Read the raw message before forwarding.** `forward()` consumes the stream.
  The first deployment got this backwards and mail reached Gmail while silently
  never reaching the site, with no error anywhere.
- **`/api/heartbeat`** runs daily from GitHub Actions and mails ops@ only when a
  count crosses zero. It never acts.

### Machine mail is routed away, not filtered out

Two of the first three messages were DMARC reports, and Gmail had already begun
refusing the forward with `421 4.7.28 unusual rate of unsolicited mail`. The
worker now forwards only `reply`; everything is still recorded.

**The classifier errs toward forwarding on purpose.** A false positive loses a
letter from a government office; a false negative puts one report in an inbox.
14 cases tested, including an encoded Bangla subject, a reply whose subject
contains the word "report", `Precedence: bulk`, and an address containing
"postmaster". All pass.

## 3. Three service-role write paths verified against production

The highest-risk unverified item from session 23. All three exercised through
the real site and cleaned up afterwards: flag, corroboration, petition
signature. Rows written under the service role with server-derived hashes; anon
refused on all three tables with `42501`.

Done on **disposable** rows, never on the real report or the real petition — a
test flag would have shown a public objection on the one report every letter in
the campaign points at, and a fake signature on a civic petition headed to a
government office is worse than that.

## 4. Nine forms no longer fail silently

A server action that fails in transport rejects inside `useActionState`, the
state never advances, and the form renders exactly what it did before: nothing.
The button appears inert. That ate a real corroboration and a real signature
during testing.

Both 503s came from **deployment skew** — the open page belonged to a build that
had been replaced. Vercel's Skew Protection is the platform answer and needs a
paid plan, so `lib/action-guard.ts` is the half that works from here.

## 5. Waiting on you

**Whether to run cold outreach at all.** A judgement, not a blocker. What is no
longer at stake is the sign-in account: `SendOpts.kind` means `campaign` mail
refuses Resend outright, including an explicit `provider: 'resend'`, so
forgetting a flag cannot put transactional mail at risk. All four outreach
senders are tagged; transactional mail still falls back normally.

**Offsite backups.** The nightly job writes to `~/somossha-backups`, which is on
the same disk as the data: that survives an accident, not a dead laptop.
`~/Library/Mobile Documents` is TCC-protected and launchd cannot write there, so
the iCloud copy only happens on manual runs. Either give the agent Full Disk
Access or point `OFFSITE` at R2.

## 6. Closed this session

- `SOMOSSHA_EXPORT_KEY` and `ZEPTOMAIL_TOKEN` set in Vercel as `sensitive`.
  Exports open; production mail has a fallback again instead of Resend alone.
- The Cloudflare Workers build that failed on every push is **disconnected**. It
  served nothing and could never succeed: ~10.4 MB against a 3 MB free ceiling.
  Do not reconnect it; see `docs/AUTOPILOT.md`.
- A Cloudflare token exposed in conversation was replaced with one carrying a
  single permission group and the old one deleted. Its R2 S3 credentials died
  with it, because an R2 token's Access Key ID *is* the token id.
- **Backups exist.** Supabase reported `"backups": []` with PITR disabled, so
  the database had no restore point at all. `scripts/backup.sh` runs nightly at
  03:10 under launchd, AES-256 with the passphrase in the login Keychain,
  fourteen kept, and `--verify` proves the newest one decrypts and unpacks.
- **The four duplicate letters are gone**, proven identical first: the `.docx`
  pair member by member inside the zip, the `.pdf` pair after stripping creation
  dates and file IDs. Removed only once a verified backup existed.
- The two lint warnings carried since session 23 are fixed; eslint is silent.

## 7. Security review, this session

Run against production, not asserted:

```
RLS                     on for all 16 tables
anon grants             column-level; contact_hash / contact_sealed NOT selectable
identity hashes         flagger_hash / voter_hash / signer_hash absent from anon SELECT
admin tables            admin_sessions, admin_challenges, reply_tokens, rate_limits,
                        visits, hourly_hits -> all 42501 to anon
forged report state     42501 (state is not in the anon column grant)
forged webhook event    200, zero rows written
/xtx/* on public host   404
xtx host unauthenticated 307 to login
/data/<set> without key 404
secrets in git history  none
npm audit               0 vulnerabilities
verify suite            i18n parity, key guard, QR round-trip all pass
```

`traffic_daily` carries `DELETE`/`UPDATE`/`TRUNCATE` grants to anon, which look
alarming and are not: it is a non-updatable view and Postgres refuses the write
at `55000` before RLS is consulted. Tidy when convenient, not urgent.

**The one thing worth remembering:** `review_note` and `reviewed_at` on
`reports` ARE readable by anon. Both are null today. Never write anything into a
review note that should not be public.

## 8. Fiddly things that cost real time

**`proxy.ts` rewrites every extensionless path to `/bn/...`.** This has now
broken three separate things: `/hit`, `/data/<set>`, and it would have killed
every webhook silently. Any new non-page route needs an explicit passthrough,
and a provider reads 404 as a dead endpoint and eventually disables the webhook.

**A Vercel deployment only sees env vars that existed when it was built.**
Adding one needs a redeploy before it takes effect.

**`git push` does not deploy the Cloudflare worker.** Use
`node scripts/deploy-worker.mjs`. Bindings are resent every time because an
upload replaces the binding set rather than merging.

**Resend allows 10 requests a second**, and the admin mail pager alone could
breach it. Requests are now spaced, not merely retried, and concurrent callers
coalesce: four concurrent `loadMail` calls went from 28 requests to 7.

**Every credential is in `~/.somossha/`, mode 600.** Never in the repository,
the wiki, or a commit message. The ambient `supabase` and `vercel` CLI auth in
this shell belongs to a different project.

## 9. What is still not verified

- **Gmail's spam placement.** `forwarded=true` means Cloudflare accepted the
  handoff, not that Gmail filed it in an inbox.
- **ZeptoMail's `producer-signature`.** Deliberately unimplemented until a real
  callback shows its true shape. Every header is stored for that purpose.
- **Delivery of the 2,616 ZeptoMail letters already sent.** The webhook is not
  retroactive; those bounces landed before anything was listening.
