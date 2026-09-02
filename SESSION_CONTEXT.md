# Session handoff: 2026-09-01 (session 24)

Twenty-nine commits, all pushed, deploy `READY`. Four migrations (`0023`–`0026`),
two new subsystems, one campaign finished, one press round sent, and the first
backups this project has ever had.

Session 23's handoff is at `docs/handoffs/SESSION_CONTEXT_23.md`.

**Read `TODO.md` first.** It is what is not done, ordered by cost of leaving it.
`CHANGELOG.md` is what each session bought. `docs/AUTOPILOT.md` is the mail
pipeline and backups. The project's standing notes are in
**`~/second-brain/somossha/`**, a separate root from `~/second-brain/wiki/`,
which belongs to a different project and shares nothing with this one.

---

## 1. The one number that matters

**57 Bangladeshi humans have ever visited this site**, about one page each.
Everything below is machinery for a ledger that is still nearly empty.

The claim that stood here — "this is not a marketing problem" — was checked on
2026-09-02 and is **false**. It inferred from "one report" that visitors decline
to file. They were never asked: all 3,197 letters went to the party being
watched, 486 upazila offices and 2,711 recruiting agencies, and an office does
not file a complaint about itself. The 11 press pitches were the only
citizen-facing channel and none produced coverage.

It is a distribution problem, and the distribution that has been done reached
everyone except the people the site is for. Details in `TODO.md`.

## 2. What got done

### Outreach finished, and a press round sent

- **BAIRA: 2,711 of 2,711.** Verified against the live directory: 2,486 member
  agencies publish 2,712 addresses, 29 publish none. Three live addresses were
  never written to and all three belong to agencies already reached at an
  address BAIRA has since changed.
- **Nine press and institutional pitches sent**, previewed and approved first:
  Prothom Alo, The Daily Star, bdnews24, Dhaka Tribune, Jugantor, Kaler Kantho,
  New Age, TBS, a2i. All through ZeptoMail, nine message ids, no duplicates.
  **Resend recorded zero sends in the same hour**, which is the campaign fence
  working on real traffic.
- Eleven pitches had been drafted in an earlier session and **never sent**.
  `press-send.mjs` only wired up three of them.

### The site can hear back

Migrations `0023`–`0026`. Reasoning is in `ARCHITECTURE.md` under **The site can
hear back**; the parts worth not relitigating:

- `/api/mail-events` takes delivery events from both providers. Resend verified
  with a full Svix implementation including the replay window. **ZeptoMail's
  signature is deliberately not implemented**: its encoding is not documented
  well enough to write without guessing, and a MAC check that passes whatever it
  computes is worse than none. It uses a header secret, and the route stores
  every header so a real callback supplies what is needed to do it properly.
- **ZeptoMail's real payload is not its documented one.** `event_name` is an
  array, `event_data` is nested inside `event_message` and is itself an array,
  `details` is an array per recipient. A parser written from the docs stores
  empty columns and no error.
- **That endpoint answers 200 unauthenticated and writes nothing**, because
  ZeptoMail refuses to save a webhook whose endpoint does not return 200.
  Verified: a forged unauthenticated event returns 200 and inserts zero rows.
- `/api/inbound` stores replies. The Cloudflare worker forwards to the mailbox
  **and** posts here. Forwarding is additional, never replaced.
- `/api/heartbeat` runs daily from GitHub Actions and mails ops@ only when a
  count crosses zero. It never acts.
- `/xtx/replies` is the queue. Machine mail is recorded and filtered out of it.

### Backups, which did not exist

Supabase reports `"backups": []` with PITR disabled. **The database had no
restore point at all.** `scripts/backup.sh` runs nightly at 03:10 under launchd,
AES-256, passphrase in the login Keychain, fourteen kept, `--verify` proves the
newest decrypts and unpacks.

### Security

- Migration `0022`'s three service-role write paths **exercised against
  production** for the first time, on disposable rows rather than on the one real
  report every letter points at.
- A Cloudflare token exposed in conversation was replaced with one carrying a
  single permission group; its R2 credentials died with it, because an R2 token's
  Access Key ID *is* the token id.
- Full audit, run rather than asserted. See §6.

## 3. Three failures that were silent by construction

The theme of the session, and why each fix is shaped the way it is.

1. **A worker that forwarded mail and never told the site.** `message.raw` is
   consumed once and `forward()` consumes it, so reading afterwards threw and the
   catch swallowed it. Gmail got everything, the site got nothing, no error
   anywhere. Now: read before forward, and the worker reports its own forward
   outcome, which caught Gmail refusing with `421 4.7.28` within the hour.
2. **Nine forms that rendered an idle button when a submission failed.** A
   transport failure rejects inside `useActionState` and the state never
   advances. It ate a real corroboration and a real signature during testing.
3. **A tracker whose absence would have mailed 2,711 people twice.** Missing
   file, everyone reads as unsent, no error. The committed summary is now a
   witness the local file must agree with, and there is deliberately no
   `--force`.

## 4. Standing rules set this session

These are in `CLAUDE.md` and in memory. They are not preferences to re-derive.

- **No personal name in anything this project publishes.** Not in outreach, not
  in the product. The only exception is correspondence with the specific
  government officials already being dealt with by name. The forwarding address
  now lives in `~/.somossha/forward_to` and `deploy-worker.mjs` refuses to run
  without it, so it cannot drift back into a tracked file.
- **Every custom email is previewed to `ops@somossha.me` and sent only on
  confirmation.** Enforced: `press-send.mjs` previews by default, `--send` is
  the flag. A preview is the real message through the same renderer.
- **Outreach house style**: `we` not `I`; sign `Sincerely,` then
  `somossha.me Associates` and nothing after it; no em dash; no attachment; no
  hard-wrapped plain text; "free of cost" not "a free"; the name two-tone,
  `somossha` in ink and `.me` in `#ff3d00`. Bangla letters close `বিনীত,`.

## 5. Waiting on you

Neither is work. Both are in `TODO.md`.

- **Whether to run more cold outreach at all.** The fence removes the risk to
  the sign-in account; it does not answer the question.
- **Offsite backups.** The nightly job writes to the same disk as the data.
  Either grant the launchd agent Full Disk Access or point `OFFSITE` at R2. R2 is
  better, since Cloudflare is already in the stack.

## 6. Security review, run against production

```
RLS                      on for all 16 tables
anon grants              column-level; contact_hash / contact_sealed NOT selectable
identity hashes          flagger_hash / voter_hash / signer_hash absent from anon SELECT
admin tables             admin_sessions, admin_challenges, reply_tokens,
                         rate_limits, visits, hourly_hits -> all 42501
forged report state      42501 (state is not in the anon column grant)
forged webhook event     200 returned, zero rows written
/xtx/* on public host    404
xtx unauthenticated      307 to login
/data/<set> without key  404
secrets in git history   none
npm audit                0 vulnerabilities
verify suite             i18n parity, key guard, QR round-trip all pass
eslint                   silent across the repository
```

`traffic_daily` grants `DELETE`/`UPDATE`/`TRUNCATE` to anon. Not exploitable: it
is a non-updatable view and Postgres refuses at `55000` before RLS is consulted.

**Worth remembering:** `review_note` and `reviewed_at` on `reports` **are**
anon-readable. Both null today. Never write anything into a review note that
should not be public.

**The repo is private.** I described it as public several times this session
while arguing against committing secrets; the argument was right and the fact
was wrong.

## 7. Gotchas that cost real time

**`proxy.ts` rewrites every extensionless path to `/bn/...`.** This has now
broken three separate things: `/hit`, `/data/<set>`, and it would have killed
every webhook silently. Any new non-page route needs an explicit passthrough. A
provider reads 404 as a dead endpoint and eventually disables the webhook.

**`git push` does not deploy the Cloudflare worker.** Vercel and Cloudflare are
separate deploys and drifted apart within a day. Use
`node scripts/deploy-worker.mjs`. Bindings are resent every time, because an
upload **replaces** the binding set rather than merging: omitting them strips
`INBOUND_KEY` and leaves a worker that receives mail and reports nothing.

**Do not paste the worker into the Cloudflare dashboard editor.** Tried once: a
select-all swept prose in with the code and the upload was rejected with a
SyntaxError.

**A Vercel deployment only sees env vars that existed when it was built.**
Adding one needs a redeploy.

**launchd does not have the Terminal's TCC privileges.** The backup failed with
EPERM writing to iCloud Drive while a manual run succeeded. Same family as the
`~/Downloads` trap.

**Resend allows 10 requests a second**, and the admin mail pager alone breached
it. Requests are now spaced rather than merely retried, and concurrent callers
coalesce: four concurrent `loadMail` calls went from 28 requests to 7.

**A Cloudflare token cannot delete itself** without User API Tokens Edit. Mint
the replacement, prove it works, store it, then delete the old one.

**Every credential is in `~/.somossha/`, mode 600.** The ambient `supabase` and
`vercel` CLI auth in this shell belongs to a different project. `supabase db
push` is not trustworthy here; apply migrations with psql through the pooler,
region **eu-central-1**.

## 8. Next steps, in priority order

1. **Decide what a first visitor lands on.** One report, nine live press links.
   See §1.
2. **Draft the three civil-society letters.** TIB, BLAST, ASK. Contacts verified
   and in `outreach/targets.json`; each blocks on a draft only. Worth more than
   the nine newsrooms combined, because they reach people who already have
   something to file. House style in `CLAUDE.md`. Preview to ops@ first.
3. **Watch `xtx.somossha.me/replies`** for answers to the nine. Newsroom desks
   mostly do not reply; a2i and the named Daily Star journalist are likeliest.
4. **Campaign attribution.** Every letter links to bare `https://somossha.me`
   with no marker, so nothing can tell whether traffic came from them. Cannot be
   applied backwards.
5. The rest of `TODO.md`.

## 9. What is still not verified

- **Gmail's spam placement.** `forwarded=true` means Cloudflare accepted the
  handoff, not that Gmail filed it in an inbox.
- **ZeptoMail's `producer-signature`.** Deliberately unimplemented.
- **Delivery of the 2,616 ZeptoMail letters already sent.** The webhook is not
  retroactive; those bounces landed before anything was listening.
- **Whether any of the nine pitches were read.** Open tracking is off by choice.
