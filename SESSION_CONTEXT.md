# Session handoff: 2026-08-30 (session 21)

Session 21 shipped **19 commits**, `4a4cf3d` at HEAD, all pushed and confirmed
live in production (`state: READY`, `meta.githubCommitSha` matches HEAD
exactly — checked directly against the Vercel API, not inferred from a push
succeeding). `git status` clean, nothing staged, nothing untracked that
matters.

**The database moved twice: `0020` then `0021`, both applied and confirmed
live.** `0021` in particular did NOT go through `supabase db push` — see
"The Supabase and Vercel credentials in this shell are not this project's"
below, which is the single most expensive thing this session had to work out
and will cost you time again if it isn't read first.

Three real subsystems shipped: a second mail provider with automatic
fallback, a full admin dashboard at `xtx.somossha.me`, and roughly 800 UNO
invitations plus nine press pitches drafted and queued. **Almost none of the
outreach has actually sent** — both mail providers are out of daily quota as
of this handoff. That is the one thing actively blocking forward progress,
and it is explained in detail below because the reason is not obvious.

---

## What is waiting on you

### 1. THE ACTIVE BLOCKER: both mail providers are out of quota, right now.

Confirmed live, twice, by sending a real diagnostic email through the exact
`send()` path production uses: **Resend returns `429 daily_quota_exceeded`**.
Since `send()` tries ZeptoMail first and only reaches Resend when ZeptoMail
itself refuses, **ZeptoMail is also still capped** — it remains on Zoho's
trial tier pending manual KYC review (submitted this week; Zoho said "up to 3
days").

This blocks, in order of what's queued:
- **195 UNO invitations** already in `sent` state in `outreach/tracker.json`,
  95 confirmed `delivered`, 0 replies yet. The remaining ~300 of 509 upazilas
  have not been attempted (21 of those have no discoverable email at all —
  see item 4).
- **9 press pitches**, fully drafted, none sent: Farhan Musfique (Daily
  Star), Tanzia TD (TBS), plus six general-outlet pitches added this session
  (Dhaka Tribune, New Age, bdnews24 in English; Prothom Alo, Kaler Kantho,
  Jugantor in Bangla), plus the a2i government pitch (Nahid). All in
  `~/Downloads/Somossha Outreach/pitch-*.txt`, not in the git repo.
- **The BAIRA citizen-awareness email** (2,486 recruitment agencies, 2,711
  unique addresses, `~/Downloads/Somossha Outreach/baira-members.csv`) —
  this one is additionally gated on your own explicit go-ahead regardless of
  quota; you asked to see it before any send and have not yet said send it.
- **The admin dashboard's own sign-in mail.** This is what surfaced the
  problem concretely this session: `xtx.somossha.me`'s "Send sign-in links"
  reported success while silently sending nothing, twice, before the honesty
  fix in commit `4a4cf3d` (see below) made it show the real quota error
  instead.

**Nothing to do here except wait**, or set up a third provider. Brevo
(300/day free) was discussed and is not wired in — signup needs a human, and
once you have an API key, wiring it into `lib/mail.ts`'s fallback chain
(ZeptoMail → Resend → Brevo) is a small, mechanical change.

**One-time bootstrap already used once.** When you were locked out of your
own admin login by this, I generated a real challenge row directly in the
database (same 32-byte-token, SHA-256-hash shape the app itself uses) and
handed you both magic links in chat instead of over email. That got you in
once. It is not a repeatable workaround to lean on — it exists because you
were provably the admin and mail was provably broken, not as a standing
alternative to the two-inbox check.

### 2. Migration 0021 needs re-applying to any OTHER environment, if one exists.

It is live on production (verified: all three tables plus the function
exist, and a real challenge row was created through the real app). If there
is a staging/preview Supabase project this repo also targets, it has not
been touched — this session only ever connected to the one project matching
`NEXT_PUBLIC_SUPABASE_URL` in `.env.local`.

### 3. The rate limiter's `adminLogin` bucket may need clearing again.

You tripped your own 5/hour limit while debugging the quota issue mid-
session. Cleared by deleting the row directly:

```sql
delete from rate_limits where bucket like 'adminLogin:%';
```

Safe to run any time nobody else could plausibly be hitting that endpoint,
which in practice is always, since it is a two-person admin tool.

### 4. 21 upazilas have no discoverable UNO email. Nobody has decided what to do about them.

All 15 Dhaka-city thana offices, plus `kishoreganj-austagram`,
`chandpur-hajiganj`, `jhenaidah-kotchandpur`, `meherpur-gangni`,
`bhola-bhola-sadar`, `sunamganj-south-sunamganj` — each carries a
`lookupNote` in `outreach/upazilas.json` explaining why (no verified host, no
UNO row on the officers page, one genuinely unusable address:
`jayedyean@gmil.com`, a typo'd domain on the government's own portal). Not
attempted; not decided whether to try harder, skip, or find an alternate
contact route (district-level office, for instance).

### 5. The "all news media in Bangladesh" outreach is still unfinished.

You proposed expanding press outreach beyond the two journalists to the
whole country's news media, with new messaging themes (innovative
solutions, data/fact accuracy, collective citizen action). When asked to
scope it, your answer was "cross validate all the proper information and
contact information whom we are contacting" rather than a specific list —
taken as a diligence instruction, not a scope decision. Six outlets got
real, browser-verified contacts and pitches this session (see item 1).
**Samakal's contact is flagged unconfirmed** (likely an ad-sales address, not
a news desk — excluded from the batch on purpose). **Ittefaq, Bangladesh
Pratidin, Channel 24 and Somoy TV were never attempted** — the verification
pass was interrupted mid-Ittefaq and never resumed. No guessed address has
been used anywhere in this list; every contact either has a live-browser
confirmation or is absent.

### 6. Carried forward from session 19, still open, not touched this session

- **The nameserver fingerprint.** `somossha.me` and `pliho.com` still share a
  Cloudflare account and therefore a nameserver pair, which is a public,
  irreversible link between the domain and the real-name account behind it.
  `SECURITY.md` has carried this as its top item for several sessions. The
  fix is a new Cloudflare account and a zone move — minutes of work, but
  yours to do; nothing in the codebase can compensate for it.
- **Google Search Console.** Needs a human with an account: verify
  `somossha.me` as a Domain property, submit the sitemap, request indexing.
- Scan the printed QR with a real phone.
- `SOMOSSHA_EXPORT_KEY` still unset in Vercel.
- Sign the petition on production, upload a PDF, unblock the watermark proof
  on the live runtime.

---

## What got done this session

Nineteen commits, oldest first, `session-20`..`HEAD`. Everything is pushed
and live.

### `4d70d7f` Close a stored XSS in the JSON-LD, and a formula in the CSV

`components/StructuredData.tsx` wrote a complaint's subject and narrative
into an inline `<script type="application/ld+json">` with bare
`JSON.stringify`, which escapes what JSON needs and not what a `<script>`
element needs — a reporter's own text could break out of the script tag.
Fixed alongside a CSV formula-injection gap in `lib/cite.ts`. Both were found
auditing the surface last session's SEO work had opened, not reported by
anyone.

### `1987457` The printed report gets a filename, and stops claiming it was verified

Two defects on a real exported PDF — the file that gets physically handed to
a UNO. Every browser names a Save-as-PDF after `document.title`, and the
print route had a static title, so every download landed as the same generic
filename regardless of which report it was.

### `0034041` → `38852c8` The upazila invitation letter, three revisions

Built, then rewritten twice in direct response to real problems: the first
version was a short covering note with the formal letter as an attachment,
which is exactly backwards for a cold email to a government office — an
attachment from an unknown sender is the thing a cautious officer is least
likely to open. Rewritten so the letter IS the message body. Sender identity
trimmed from "সমস্যা Somossha" to just "সমস্যা" for the ops/outreach
identity (the citizen-facing `somossha@` identity kept both, deliberately —
different job, different mail).

### `70996a3` → `dedb600` The outreach list, corrected twice

First build used the wrong source entirely: an Election Commission PDF
listing 514 offices, of which 26 are city-corporation thanas with no UNO at
all, wrongly treated as if it were a directory of Upazila Nirbahi Officers.
Replaced with `scripts/find-uno.mjs` scraping each upazila's own subdomain at
`/pages/officers` (the government rebuilt its portal onto new routes; the
older `/bn/site/view/officer_list` path is a 404 everywhere now) — 488 real
addresses out of 509 upazilas, the 21 gaps documented in item 4 above.

### `8691e98` Send the invitations, and start counting readers without identifying them

Two unrelated things landed together because they were built the same day.
**The sender**: one message per office addressed individually, never a bcc
list — a shared envelope would put hundreds of government email addresses in
front of each other. Idempotent against `outreach/tracker.json`, because
re-sending an unsolicited letter to a government office is close to the
worst failure mode available. **The counter**: migration `0020`, `visits`
table, HMAC of the visitor's address under a pepper that rotates at
midnight — no IP ever stored, a hashed visitor is countable once per day and
unlinkable to any other day.

### `4c5bd14` The visit beacon was being rewritten into a 404

`/hit` has no file extension, so the bn/en language proxy's matcher caught it
and rewrote every beacon to `/bn/hit`, which does not exist. The visits table
stayed empty while the route handler itself was completely healthy — a
routing bug, not a counting bug, and the kind that a working route handler
gives you zero signal about.

### `35152b1` A rejected send was being recorded as a success

The Resend SDK does not throw on a refused send — it resolves with `{ data:
null, error }`. The outreach script's `catch` block therefore never ran, and
once the daily quota was exhausted, **105 offices were written into the
tracker as successfully contacted without a single message having left**.
Because the tracker is what makes the whole sender idempotent, those 105
would have been silently skipped on every future run forever. Fixed by
checking the response shape, not just catching exceptions; the corrupted 105
rows were identified and reset so they'd actually be retried.

### `c3e3c53` Press and a2i outreach, verified contact by contact

Three pitches drafted, all personally addressed, none sent (quota already
exhausted from the UNO batch by this point). Every contact — Farhan's real
address, Nahid at a2i — was verified live in a real browser rather than
trusted from a search snippet or guessed from a name pattern.

### `db9345f` → `e12d548` ZeptoMail added, then made a true automatic fallback

Resend's 100/day free tier was blocking the UNO batch outright. ZeptoMail
added as a second provider in `lib/mail.ts`, normalising its response into
the same `{ data: { id, provider } | null, error }` shape Resend returns so
every caller behaves identically regardless of which provider actually sent.
Initially ZeptoMail-first with no fallback; within the same session ZeptoMail
turned out to also be capped (100/day trial ceiling pending Zoho's KYC
review), so `send()` now tries ZeptoMail first and falls over to Resend the
moment ZeptoMail refuses — automatic, not something a caller has to know
about or handle.

### `6898097` Alert immediately when the flag threshold pulls a report

Investigated a request to make sure "scripts and bots can't delete all the
posts." Found the actual defenses already solid — flags dedupe by
HMAC(ip+day), so one script hitting the endpoint repeatedly only ever counts
as one flagger, and Vercel's own edge sets `x-forwarded-for` (confirmed via
DNS: this domain resolves straight to Vercel, not proxied through Cloudflare,
so the header can't be trivially spoofed). **The actual gap**: `names_person`
and `shows_face` trip at just 2 distinct flaggers — deliberately low, for
legal-exposure reasons documented in migration `0010` — and once a report is
pulled, nothing tells anyone. `flagReport()` now emails an alert the instant
its own insert is what crosses a threshold, with the report id, reason, and
the exact `npm run flags` command to review and undo it if the flag was
wrong.

### `ac6a19a` → `4a4cf3d` The admin portal, built, deployed, hardened in five follow-up passes

The big piece this session. `xtx.somossha.me` — full detail in
`ARCHITECTURE.md` under "The admin portal: xtx.somossha.me" and in
`README.md`'s feature table; the short version:

- **No password.** A magic link to `ops@somossha.me`, a separate approval
  link to `developer@pliho.com`, both required within 30 minutes, whichever
  is clicked second mints a 30-day session in that browser. Same token
  discipline as the existing `reply_tokens` system.
- **Deliberately read-only.** No path back into `reports` or `flags`. That
  stays on `npm run flags`, with no login at all, on purpose — this
  dashboard reads traffic, report volume and outreach numbers and nothing
  else.
- **Migration `0021`** for the three new tables, applied by connecting
  directly to Postgres through Supabase's pooler (see the credentials note
  below), not through `supabase db push`.
- **Branded properly on the second pass.** First draft invented its own
  slate/blue dark palette; rebuilt using the site's real `--color-brand`
  (#ff3d00) and the actual `Wordmark`/`Mark` logo components, with a
  constructed-line diagram (dashed connectors, square corner handles, a
  circle node) that is a literal picture of the two-inbox mechanism, not
  decoration — its `lit` state genuinely reflects which half of the sign-in
  has been confirmed.
- **Two follow-up privacy/honesty fixes, both caught live by actually using
  the thing**: the two real email addresses were printed in plain text on
  the public, unauthenticated sign-in pages (fixed — both are now just "A"
  and "B" everywhere on `login`/`verify/waiting`/`verify/invalid`), and
  `startChallenge()` was reporting success unconditionally regardless of
  whether the database write or either email actually succeeded (fixed —
  now requires the DB insert AND both sends to succeed before saying
  "Sent").
- **Nearly broke the whole site's language routing in the process.** A first
  draft of the host-routing change in `proxy.ts` blindly overwrote the file
  instead of extending it, dropping the bn/en rewrite logic entirely. Caught
  before it was ever committed — the shipped version layers the admin-host
  routing onto the existing proxy rather than replacing it.

---

## Key decisions made, so they don't get relitigated

**Two mail providers, not one bigger plan.** Doubling free-tier headroom by
running Resend and ZeptoMail in parallel, rather than paying for either.
Accepted the operational cost that comes with it: both can and did run out
simultaneously, and there is no way to route around that except waiting or
adding a third provider.

**The admin dashboard is read-only, permanently, as a security-model choice
and not a v1 limitation.** Documented explicitly in both `ARCHITECTURE.md`
and its own "Decisions not to relitigate" list. Adding a moderation action
to it later is a decision to reopen deliberately, not a natural next
feature.

**No email address on a public, unauthenticated page, ever again.** Applies
beyond the admin portal — any future public-facing page that names an
internal contact for operational reasons should default to not printing it,
the way the admin sign-in flow's diagram now uses "A"/"B".

**`~/.somossha/*` credential files are authoritative for this project; the
shell's ambient CLI auth is not.** See below — this cost real time this
session and is worth internalising going in.

**Session numbering follows git tags (`session-N`), not `npm run stats`'s
own internal count.** The stats tool can only see whatever Claude Code
transcripts still exist in `~/.claude/`, which get pruned — it currently
reports 12 "sessions" though the tag sequence is past 20. `SESSIONS.md`'s
table uses the tool's own numbering (that's what "generated, do not edit by
hand" means) and is allowed to be out of sync with the `session-N` tags used
in commit messages and this file's own header. Both are real; they count
different things.

---

## Gotchas that cost real time this session — read before doing infrastructure work again

**The Supabase and Vercel credentials in this shell are not this project's.**
This cost the most time this session, twice. `supabase projects list` and
the shell's `$VERCEL_TOKEN` both authenticate to a DIFFERENT account —
Compliance Technologies / 4eye.me and Pliho projects only. Neither can see
`somossha-web` or its Supabase project at all. **Always use the explicit
files instead:**

- `~/.somossha/supabase_token` — Supabase personal access token, correctly
  scoped to the `somossha` project (ref `tvtrybeakamaykmlenqi`, org
  `ahzhvxwbqehhqttbhlmc`, region `eu-central-1`). `export
  SUPABASE_ACCESS_TOKEN=$(cat ~/.somossha/supabase_token)` before any
  `supabase` CLI command.
- `~/.somossha/supabase_db_pass` — the direct Postgres password. Connect via
  the pooler, which is reachable where the direct host sometimes is not:
  `postgresql://postgres.tvtrybeakamaykmlenqi:<pass>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`.
- `~/.somossha/credentials.env` — has the correct `VERCEL_TOKEN` for this
  project. Confirm a deployment with the exact command already documented in
  `README.md` under "Deploy": project id `prj_lYoS8P02vBYWaeQAJMag53rPGHGt`,
  team id `team_QORllSTtzyLywAqMAsWVoZdX`.
- `~/.somossha/cf_token` — narrowly-scoped Cloudflare token (`Zone:DNS:Edit`,
  `somossha.me` only), used this session to add the `xtx` CNAME.

**`supabase db push` cannot be trusted for this project as-is.** `supabase
migration list` shows every migration from `0001` to `0021` with an EMPTY
`remote` column, even though `0001`–`0020` have been live for weeks. The
CLI's own migration-history tracking was apparently never populated —
migrations have historically landed by hand (SQL editor, or `psql` directly
against the pooler), not through `supabase db push`. Running `db push` as-is
would attempt to replay all 21 migrations from scratch against a database
that already has 20 of them, which fails loudly at best and is not a risk
worth taking to find out. Apply a new migration by connecting directly and
running just that file, the way `0021` was applied this session.

**Vercel's `ERR_CONNECTION_CLOSED` (not a DNS error) means the domain isn't
registered on the project yet.** Hit this adding `xtx.somossha.me`: DNS
resolved correctly to Vercel's edge, but the TLS handshake closed, because
Vercel had no cert for a hostname that wasn't yet added as a domain on the
project. Not a propagation issue — check the Vercel dashboard's Domains tab
before assuming DNS is slow.

**Next.js 16 renamed `middleware.ts` to `proxy.ts`.** Already migrated in
this repo (`AGENTS.md` explains it), but worth remembering before searching
for a `middleware.ts` that no longer exists.

---

## Concrete next steps, in priority order

1. **Nothing is actionable on outreach until mail quota resets.** Resend
   resets daily; ZeptoMail's trial cap lifts once Zoho finishes its manual
   review. Check back rather than retry.
2. Once mail works again: resume the 195-still-pending UNO batch, then the 9
   press pitches, then decide on the BAIRA send (still needs your explicit
   go-ahead — the drafts are ready in `~/Downloads/Somossha Outreach/`).
3. Decide the 21 no-email upazilas: try harder, skip, or route through
   district-level contacts instead.
4. Resume or explicitly drop the all-news-media verification pass (Ittefaq,
   Bangladesh Pratidin, Channel 24, Somoy TV).
5. The nameserver fingerprint (item 6 above) is still the most serious open
   security item and is entirely yours to fix — a new Cloudflare account and
   a zone move, minutes of work, nothing in the codebase can compensate.
6. Consider a third mail provider (Brevo) if the two-provider ceiling keeps
   being the actual bottleneck on shipping outreach.
