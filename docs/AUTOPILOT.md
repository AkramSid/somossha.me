# Autopilot: what runs itself

Everything here is built, deployed and verified against production with real
mail, not with fixtures.

---

## Running

| | |
|---|---|
| `/api/inbound` | stores replies. Authenticated |
| `/api/mail-events` | delivery events from both providers, one table |
| `/api/heartbeat` | daily check, mails ops@ only when something needs a person |
| `/xtx/replies` | the reply queue, human replies first, machine mail filtered |
| Resend webhook | connected, Svix signature verified six ways |
| ZeptoMail webhook | connected, real hard bounce and delivered event parsed |
| Cloudflare email worker | deployed, both `ops@` and `somossha@` routed through it |
| GitHub Actions `Heartbeat` | 06:17 UTC daily, green |
| `scripts/daily-check.py` | 08:30 on the operator's Mac, launchd `me.somossha.dailycheck`. Reads everything, changes nothing, report in `~/.somossha/daily/latest.txt`, history in `audit.jsonl` |

Migrations `0023` through `0026`. `mail_events` and `mail_inbound` both have RLS
on with no policy, which is deny-everything for anon, plus explicit revokes.
Verified live: anon reads and writes both get `42501`.

---

## Credentials, and why none of them are in this file

Every secret this project uses lives in `~/.somossha/`, mode 600, never in the
repository. This file names paths and never values: a credential in git is a
credential to rotate, private repo or not, and the personal forwarding address
is kept out for the same reason.

| file | what it is |
|---|---|
| `~/.somossha/cf_account_token` | Cloudflare account token. Deploys the email worker |
| `~/.somossha/webhook_key` | shared secret for `/api/inbound`, `/api/mail-events`, `/api/heartbeat` |
| `~/.somossha/export_key` | `SOMOSSHA_EXPORT_KEY`, opens `/data/<set>` |
| `~/.somossha/resend_webhook_secret` | Svix signing secret for the Resend webhook |
| `~/.somossha/credentials.env` | Vercel token, Resend and Supabase keys |
| `~/.somossha/supabase_db_pass` | psql through the pooler, for migrations |
| `~/.somossha/baira-tracker.backup.json` | second copy of the send log, see the guard in baira-send.mjs |

The same values are set in Vercel as `sensitive`, which is write-only there:
they can be replaced but never read back.

## Deploying the email worker

`git push` deploys the site to Vercel and does **nothing** to Cloudflare, which
runs its own uploaded copy of `workers/inbound-email.js`. Those two drifted
apart within a day and the gap was invisible: the site had the classifier while
Cloudflare was still forwarding every DMARC report.

```bash
node scripts/deploy-worker.mjs --dry   # what would be sent
node scripts/deploy-worker.mjs         # upload
```

It refuses to deploy a file missing `classify`, `export default worker` or the
conditional forward, and fails loudly if the upload comes back without an email
handler, because Cloudflare accepts a handler-less worker happily and it then
receives no mail at all.

**Bindings are resent on every deploy, deliberately.** A script upload REPLACES
the binding set rather than merging, so omitting them would silently strip
`INBOUND_KEY` and leave a worker that receives mail, cannot authenticate to the
site, and reports nothing. That failure looks exactly like no mail arriving.

Do not paste the worker into the dashboard editor. It was tried once: a
select-all swept prose in with the code and Cloudflare rejected the upload with
a SyntaxError. A file this important should not be deployed by clipboard.

### Do not reconnect Workers Builds

A `somossha-web` Worker was connected to this GitHub repo and tried to deploy
the whole Next.js app through OpenNext on every push. It failed every time and
always will: the bundle is ~10.4 MB against a 3 MB free-plan ceiling. It served
nothing -- no custom domain, no routes, behind Cloudflare Access, zero
invocations -- while putting a failed check on every commit, which is how a real
failure gets ignored later.

Disconnected 2026-09-01. **somossha.me is served by Vercel**, and that is a
separate GitHub integration which must stay. The email worker is a different
Worker entirely and is deployed by the script above, not by builds.

If a red X ever reappears on commits, this is the first thing to check.

## Mail routing, as configured

Both addresses route through the `somossha-inbound` worker:

```
somossha@somossha.me -> worker somossha-inbound
ops@somossha.me      -> worker somossha-inbound
```

`ops@` was moved first and proven with real mail before `somossha@`, the
citizen-facing address, was touched.

The worker reads the raw message, then forwards human mail to
the address in the worker's `FORWARD_TO` binding, then posts everything to
`/api/inbound`. Reading
before forwarding is load-bearing: `message.raw` can be consumed once and
`forward()` consumes it, so reading afterwards throws, the catch swallows it,
and mail reaches the mailbox while silently never reaching the site. That is
exactly what the first deployment did.

Every stored reply now carries whether its forward succeeded, so a broken
forward is visible on `/xtx/replies` instead of being silent by construction.

---

## The ZeptoMail webhook, as configured

URL `https://somossha.me/api/mail-events`, authenticated with an
`x-webhook-key` header carrying the value in `~/.somossha/webhook_key`, on soft
bounces, hard bounces, feedback loop and delivered.

A header rather than a secret in the URL: a URL secret ends up in logs and
referrers. The route still accepts `?k=` for consoles that offer nothing else.

**It answers 200 to an unauthenticated caller and writes nothing.** ZeptoMail
refuses to save a webhook whose endpoint does not return 200, and its Verify
probe may not carry the header it is about to configure, so a 401 made the
webhook unsaveable. The security boundary is the write, not the status code.
The cost is that a wrong key fails quietly, so it is logged.

### The payload is not what the documentation says

Taken from a live body. `event_name` is an ARRAY, `event_message` is an ARRAY,
`event_data` is nested inside each entry and is itself an ARRAY, `details` is an
ARRAY with one entry per affected recipient, and `request_id` hangs off
`event_message[n]` rather than the root. A parser written from the docs stores
empty columns.

`details[].bounced_recipient` is trusted over `to[0]`, which on a
multi-recipient send is often somebody whose copy arrived.

### ZeptoMail's signature is deliberately not implemented

Resend signs with Svix, which is documented, and `lib/webhook-auth.ts`
implements it fully including the replay window. ZeptoMail's
`producer-signature` encoding is not documented well enough to implement
without guessing, and a MAC check that passes whatever it happens to compute is
worse than none. The route records every header it receives, so the first real
callback supplies what is needed to write it against reality.

### Neither webhook is retroactive

They fire when an event happens. The 2,616 letters went out on 1 September and
their bounces landed within minutes, before anything was listening. Those are
not recoverable through this path; `scripts/delivery-sweep.mjs` is the tool for
the past, and ZeptoMail's own bounce report is the only source for its share.

---

## Open tracking is off, and that is a decision

`open_tracking` is `false` on somossha.me, verified live. The dashes in the
OPENED column mean **not measured**, never "nobody opened", and the code refuses
to render that column as a zero.

If it is ever turned on: it cannot be applied backwards, it would cover only the
Resend fifth unless ZeptoMail's is enabled too, and against an audience that is
2,174 Gmail addresses the number would mix Google's image proxy with real reads
and could not be separated afterwards. Arrivals on the site are the better
signal, and the letter currently carries `https://somossha.me` with no campaign
marker, so that is where to start instead.

---

## Machine mail is recorded, not forwarded

DMARC and TLS reports, delivery notifications and out-of-office replies are
classified by the worker and kept out of the mailbox. They still appear on
`/xtx/replies` under a `Machine` filter, and `Waiting` counts human replies
only, because a DMARC report is not something anybody has to answer.

This was not tidiness. Gmail began refusing the forward outright:

```
421 4.7.28 Gmail has detected an unusual rate of unsolicited mail
```

The forward budget was being spent on reports nobody reads, and a real reply
arriving in that window would have been the message that got rate-limited.

The classifier errs toward forwarding on purpose, and only uses signals a
machine sets about itself. `Precedence: bulk` is deliberately not one of them.
A false positive means a letter from a government office is recorded but never
reaches the person who has to answer it; a false negative means one report in an
inbox. Those costs are nowhere near equal.

## Backups

Nothing else backs this up. The repository is on GitHub, but Supabase reports
`"backups": []` with point-in-time recovery disabled on this plan, so **the
database has no restore point**, and three directories exist in exactly one
place: `~/.somossha`, `~/second-brain/somossha`, and the outreach vault holding
the BAIRA list and send tracker.

```bash
scripts/backup.sh            take one
scripts/backup.sh --list     what exists
scripts/backup.sh --verify   prove the newest decrypts and unpacks
```

Runs nightly at 03:10 via `~/Library/LaunchAgents/me.somossha.backup.plist`,
logging to `~/.somossha/backup.log`. Fourteen kept.

**Encrypted, because of what is in it**: service-role keys and 2,711 personal
addresses. AES-256, passphrase in the login Keychain under `somossha-backup`,
never on the filesystem and never in this repository.

**The primary destination is `~/somossha-backups`, not iCloud, and that is not a
preference.** `~/Library/Mobile Documents` is TCC-protected and launchd does not
run with the Terminal's privileges, so the nightly job failed there with EPERM
while a manual run succeeded. A backup that only works when run by hand is the
backup you do not have. The iCloud copy is attempted and never fatal.

**Unattended offsite now works.** Full Disk Access was granted after the
2026-09-01 run failed, and the 2026-09-02 nightly at 03:10 logged `copied to
iCloud Drive (offsite)` without a human present. `~/.somossha/backup.log` holds
both lines, one above the other, which is the clearest proof of the fix.

Two caveats. TCC grants do not always survive an OS update or a move of the
script, so if the log starts saying `NOT copied offsite` again, this is why.
And iCloud is offsite but it is not a separate identity: the archive sits in the
operator's personal Apple account, so the filename ties this project to his real
name even though the contents are AES-256 and the passphrase never leaves the
Keychain. R2 remains the better answer on that ground alone, not on reliability.

**Run `--verify` occasionally.** A backup nobody can restore is not a backup.

## Campaign mail cannot reach the transactional account

Resend's acceptable-use policy prohibits cold outreach to a scraped list, and
Resend carries this site's sign-in and right-of-reply mail. A campaign reaching
it does not fail politely: it risks the account, and losing the account takes
admin access with it.

`SendOpts.kind` decides which accounts may carry a message. `campaign` refuses
Resend outright, including an explicit `provider: 'resend'`, which is a
contradiction rather than an instruction. Every outreach sender is tagged:
`baira-send`, `send-batch`, `press-send`, `invite`. Transactional mail is
untouched and still falls back normally.

This does not answer whether to run cold outreach at all -- that remains a
judgement. It removes the landmine underneath the question, so forgetting a flag
can no longer put the sign-in account at risk.

## What autopilot still does not mean

The site serves, accepts reports and hides flagged ones by itself. It now also
hears back, records what happened to its own mail, keeps machine reports out of
a human inbox, and says when something needs a person.

It still does not **answer**. Nothing here replies to an office or an agency,
dismisses a flag, or re-sends to a bounced address, and none of it should: each
is a judgement about correspondence with a government body. The heartbeat's job
is to make sure those decisions are never invisible, not to make them.

Still waiting on a person, unchanged by any of this:

- **The Resend AUP question** for any future campaign. This one finished
  entirely on ZeptoMail and never touched Resend, so nothing was decided by
  default, but Resend still carries production sign-in mail.
- **The four near-duplicate files** in `~/second-brain/raw/Somossha Outreach/out/`.
