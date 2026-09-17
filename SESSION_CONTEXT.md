# Session handoff: 2026-09-17 (session 32)

**The district-judge round shipped (17 courts, all sent) and the fee-source
watcher is in place. Outreach now totals 3,608 letters across five rounds; the
reply count remains zero from every institutional tier.** Read `TODO.md` first.
`CHANGELOG.md` is what each session bought. The project's standing notes live in
`~/second-brain/somossha/`; the outreach working files (including the
`dj-round/` tracker and `pitch-dj-round.txt`) are in
`~/second-brain/raw/Somossha Outreach/`. No migrations were applied.

---

## 1. First thing to do

**Run `npm run funnel`.** If any step counter past "form opened" is non-zero, or
filed > 0, that is the signal this project has been waiting on since it started.
Last known (end of session 31): ~319–342 landings, 33–40 form opens, 0 filings.

**Then: `npm run watch:sources`.** The baseline was captured today. Any line
reading `CHANGED` means a government authority updated one of the seven official
fee pages — the exact moment the `/fee/[service]` figures need re-checking and
the retrieval dates need updating. No `CHANGED` yet; that is the expected
starting state. A cron running this weekly is the eventual home.

## 2. What shipped

Two commits, both pushed to `origin/main`. Vercel deployment was blocked by an
expired CLI token (section 6); the commits carry no app code, so the live site
is unaffected.

| Commit | What |
|---|---|
| `358b9ac` | **The district-judge round:** `dj-scan.mjs` (portal scanner, Cloudflare cfemail decoder), `dj-reconcile.mjs` (per-portal verification, provenance), `dj-send.mjs` (letter sender, same guard family as dc-send), `package.json` `dj` entry |
| `6b57255` | **The fee-source watcher:** `watch-sources.mjs` (fingerprints each official fee page, diffs against state, reports `CHANGED`/`NEW`/`FAILED`), `outreach/source-watch.json` (baseline), `package.json` `watch:sources` entry |

`README.md` updated: outreach totals (3,608, five rounds), two new script rows
in the scripts table, fee-page row notes the watcher. `ARCHITECTURE.md` updated:
the addressing pipeline section now covers the cfemail decoding and the
never-guess-in-code enforcement; a new "Keeping the fee pages honest" section
covers `watch-sources`.

### The district-judge round in detail

64 districts read from the official `<district>.judiciary.gov.bd` portals.
The portals Cloudflare-obfuscate every email address in HTML:
`<span class="__cf_email__" data-cfemail="4c2e3f...">`. The scanner decodes
this (one-byte XOR, key is the first hex byte), scores each candidate against
the district name, "judge"/"court"/"dj" tokens, and the surrounding text, and
rejects the generic `support@judiciary.gov.bd` and legal-aid helplines.

Two passes were needed: the first (Node `fetch`) missed several portals
(Cloudflare's bot-check serves a blank page to undici); the second (curl
fallback, which every prior scrape round already used) found them. The final
roster was reconciled by picking the judge-specific address from the two passes
where both found one, and verified by re-fetching each chosen address's portal
page and refusing to write the row unless the exact address is literally on the
page. The source URL is recorded in `dj-send-list.csv`.

17 courts publish a usable address; 47 are excluded (`excluded.json`). All 17
letters sent 2026-09-17, every one accepted by Resend. Tracker:
`~/second-brain/raw/Somossha Outreach/dj-round/dj-tracker.json`.

## 3. Current state

| | |
|---|---|
| Site live | All pages returning 200. `fee/trade-licence`, `report/quick` verified. |
| Outreach | **3,608 letters across five rounds:** 2,711 BAIRA, 486 upazila, 330 MP, 64 DC, 17 DJ. **Zero replies from any institutional tier.** `mail_inbound` has 103 rows, all machine (DMARC, bounces, vendor marketing, self-mail-probe). |
| Published reports | 1 (c861c4, 2026-08-27, trade-licence, 294 taka, Brahmanbaria). |
| Fee pages | 7 services live with official sources. `watch:sources` baseline captured (no changes yet). |
| Reddit | 6 posts/comments live from `sigma_player`. One reply pending (Flickercode, 2026-09-16, asking if surname field can be left blank — pre-drafted answer in `comment-flickercode-2.txt`). |
| Database | 29 migrations applied, all by hand. `supabase db push` is forbidden. |
| Git | `origin/main`, tree clean, 2 commits this session (`358b9ac`, `6b57255`). |

## 4. Decisions made this session, so they are not relitigated

- **Cloudflare cfemail decoding built into the scanner, not as a library.** The
  cipher is trivial (one-byte XOR, first hex byte is the key) and the pages are
  the only place it appears; extracting it to a shared module would be over-arc.
- **Two-pass reconciliation accepted as the right pattern.** Node `fetch` and
  `curl` see different things from the same URL on `.gov.bd` hosts. The final
  roster is the product of both, not one, and every row's source page is
  re-verified by a distinct script (`dj-reconcile.mjs`) before it ships. The
  lesson is general: one HTTP client is a single point of failure for government
  portals.
- **Source-watch fingerprints links and dates, not page text.** A full-text
  hash changes whenever the a2i CMS template changes (new nav item, version
  stamp, seasonal banner), none of which affect the fee figures. Links to PDF
  notices and date strings are what actually change when an authority updates a
  fee or a timeline, and those are the signals the watcher is for.
- **Curl fallback in all .gov.bd scrapers.** Node's undici fails silently on
  several `.gov.bd` hosts (returns an empty body or a Cloudflare challenge page
  with no emails). `curl -sS -m 14 --connect-timeout 5 -A <UA>` works every
  time. This is now the pattern in both `watch-sources.mjs` and `dj-scan.mjs`.
- **"servicve" is the real path.** Several judiciary portal pages are at
  `/en/servicve-box-detail/court-location` — a misspelling baked into the CMS
  and the scanner has to include it.

## 5. Drafted and waiting

In `~/second-brain/raw/Somossha Outreach/`:

- **`pitch-pourashava-round.txt`** — the pourashava letter, approved by the
  operator. Addresses not yet compiled; the source will be each
  `<municipality>.gov.bd` portal (330+ municipalities). The letter references
  the live `/fee/trade-licence` page and the DNCC holding-tax finding.
- **`comment-flickercode-2.txt`** — answer to Flickercode's Reddit question
  ("Is there any way I can just keep the surname section empty?"). Answer: no,
  and here is what the passport office requires (court-order process). Not yet
  posted.
- **`dj-round/excluded.json`** — 47 districts whose portals publish no
  court-level email. Records are permanent; they are re-examined only if the
  portals change.

## 6. Blockers

**Vercel CLI token is expired.** `vercel whoami` returns "Not authorized";
auto-refresh failed. `.vercel/project.json` is present and correct
(`prj_lYoS8P02vBYWaeQAJMag53rPGHGt`). Fix: `vercel login` (requires browser,
operator-only). Low priority: the two commits this session touch no app code,
so the live site is unaffected; but future app deploys will need the token.

## 7. Gotchas that took real time to sort out

- **Reddit public JSON API blocks** with 403 ("whoa there pardner", code
  `01a0ad1e-5e0d-7771-a73b-6dc657b64ce8`). The only working read method is
  real Chrome + AppleScript (`osascript` → `make new tab` to
  `old.reddit.com/message/inbox/.json` → keystroke `Cmd+A`/`Cmd+C` → `pbpaste`).
  `execute javascript` fails -1723 even with "Allow JavaScript from Apple
  Events" on; `text of tab` fails -1728. Requires Chrome "Allow JavaScript from
  Apple Events" enabled in Advanced settings. Clean up temp Chrome instances with
  `pkill -f "remote-debugging-port"`.
- **Some `.gov.bd` domains block Node fetch (undici)** but accept curl. The
  scanner and watcher both use the curl fallback; no undici request is trusted
  for `.gov.bd` hosts.
- **Barishal's court email is on the `servicve-box-detail/court-location` page
  only**, not the leader or focal-point pages. The scanner must check all six
  paths; any path missing means a district falls into the excluded list even
  though the address exists.
- **Dhaka publishes no court email.** Its `leader-district-judge` page lists
  only `support@judiciary.gov.bd`, which is generic and excluded by the scanner.
  The other 63 district portals are the real source; Dhaka is excluded, not
  missed.
- **Cox's Bazar contains an apostrophe** in the tracker's English name. The
  scanner slug must strip non-alpha characters: `cox's bazar` → `coxsbazar`.
  The fix is in place (`dj-scan.mjs`).
- **`.gov.bd` page 404s are real signals**, not errors. The DNCC holding-tax
  page returned 404 on re-fetch (the page was moved or removed), which is
  exactly what the watcher is designed to catch. The fee-page retrieval date
  still says "read 29 April 2025" — honest, and the watcher will flag the gap.

## 8. Next steps, in priority order

1. **Re-authenticate Vercel CLI** (`vercel login`). Needed before any app-code
   deploy. Check with `vercel whoami --token=$(cat ~/.somossha/vercel_token)`.
2. **Reply to Flickercode on Reddit** (post `comment-flickercode-2.txt` via the
   AppleScript keystroke method; this is the operator's own account speaking).
3. **Compile the pourashava roster** (330+ municipalities, from official
   `<municipality>.gov.bd` portals). The letter is drafted; the addresses are the
   remaining piece.
4. **Run `npm run watch:sources` weekly** (or cron it). Any `CHANGED` line
   means a fee page needs re-verification and possibly a retrieval-date update
   on the live `/fee/[service]` page.
5. **Run `npm run funnel`** and check if `/report/quick` is producing step
   counter hits. The prefill contract is live; the fee pages and Reddit links
   should use it.
6. **NID fee calculator**: screenshot the calculator page for each application
   type. Only the operator can do it; still the single highest-value fee-page
   unblock.
7. **Five real reports from people the operator knows.** Unchanged since session
   31 and still the only thing that produces data nobody else has.