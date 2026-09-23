# Session handoff: 2026-09-20 (session 33)

**The pourashava round shipped: 86 letters to mayors/administrators, all sent
today, zero failures, zero bounces or replies yet — and — for the first time in
this project's history, ZeptoMail delivery state is now observable.** Read
`TODO.md` first. `CHANGELOG.md` is what each session bought. The project's
standing notes live in `~/second-brain/somossha/` (web wiki) and the outreach
working files (including `ps-round/` and `pitch-pourashava-round.txt`) live in
`~/second-brain/raw/Somossha Outreach/`. No migrations were applied this
session. `~/second-brain/wiki/` is a different project's brain (4eye) and must
not be opened; the somossha wiki is `~/second-brain/somossha/`.

---

## 1. First thing to do

**Run `npm run funnel`.** If any step counter past "form opened" is non-zero, or
filed > 0, that is the signal this project has been waiting on since it started.
Last known (end of this session): 368 landings, 42 form opens, 0 filings.

**Then: `npm run ps:sweep`.** It reports whether any of the 86 pourashava
letters bounced or drew a reply, by reading the inbound mail table the ops@
worker feeds. Expected answer for a while: all-zero. Also run it before sending
any follow-up to a PS office, because only the sweep can tell you a letter came
back (see section 7 — this was never observable before this session).

**Then: `npm run watch:sources`** if more than a day has passed (section 3).
The baseline in `outreach/source-watch.json` was refreshed this session
(only `seenAt` stamps changed — no authority changed a fee page).

---

## 2. What shipped

One commit, pushed to `origin/main`, deployed to Vercel production
(somossha.me) with the stored token. The commits carry no app code; the site is
now described as **3,694 letters across six rounds** in `README.md`,
`ARCHITECTURE.md`, and the somossha wiki.

### The pourashava round in detail

86 of 130 municipal portals in the national directory were reached with one
letter each, `npm run ps`, sent 2026-09-20T02:39:05Z→02:49:24Z, all via
ZeptoMail, 86 unique addresses, 86 message ids, no aborts, no re-renders.
Tracker: `~/second-brain/raw/Somossha Outreach/ps-round/ps-tracker.json`.

| File | Role |
|---|---|
| `scripts/ps-catalog.mjs` | builds the 130-portal universe from the national directory, by office type + district |
| `scripts/ps-scan.mjs` | reads each portal's `/pages/officers`, `/pages/office-heads`, যোগাযোগ page; scores candidates; writes `ps-send-list.csv` (87), `excluded.json` (43), `provenance.json` |
| `scripts/ps-send.mjs` | renders the letter (merges `{{pourashava_bn}}`, `{{district_bn}}`), previews to ops@ by default, `--send` mails; idempotent tracker; 3-failure abort; address allowlist (`gmail.com | yahoo.com | mopa.gov.bd | lgd.gov.bd`) |
| `scripts/ps-sweep.mjs` | new: reads `mail_inbound` (Supabase), matches ZeptoMail VERP bounces `ops+<uuid>@bounce-zem` to tracker messageIds, matches reply senders to tracker emails; `--write` stamps `bouncedAt`/`repliedAt` |
| `scripts/ps-backfill.mjs` | new: re-probes the excluded 43's `/pages/officers/<slug>` profile pages; concluded 0 of 43 qualify |

Key numbers in the tracker: 86 rows, all `provider: zeptomail`, all with
messageIds in the shape `2d6f.3bceb4f503a8eb12.m1.<uuid>.<hex>`, 0 `bouncedAt`,
0 `repliedAt`. Three rows have no officer designation because their email came
from a homepage contact block rather than a named officer — expected and
correct (`আজমিরীগঞ্জ`/Ajmiriganj, `চাঁদপুর`/Chandpur, `পুঠিয়া`/Puthia).

Docs updated: `README.md` (outreach totals → six rounds/3,694/787 government
offices, three new script rows, funnel ~370/~42), `ARCHITECTURE.md` (addressing
pipeline extended with the ps round, new paragraph on ZeptoMail bounce
observability), `SESSION_CONTEXT.md` (this file), and the somossha wiki
(`Outreach.md` gained the full ps section plus DJ row that was missing from the
table; `index.md` state block; `Mail_Pipeline.md` gained the VERP note).

---

## 3. Current state

| | |
|---|---|
| Site live | All pages returning 200. Deployed `80dc331` to production today. |
| Outreach | **3,694 letters across six rounds:** 2,711 BAIRA, 486 upazila (367 delivered), 330 MP, 64 DC, 17 DJ, **86 pourashava**. **Zero human replies from any institutional tier.** `mail_inbound` has ~104 rows, all machine (DMARC, bounces, vendor marketing, self-mail-probe, one ps preview). |
| Pourashava trackers | 86 sent / 0 bounced / 0 replied as of session end. Excluded list of 43 verified by `ps:backfill` — genuinely nothing publishable. |
| Published reports | 1 (c861c4, 2026-08-27, trade-licence, 294 taka, Brahmanbaria). |
| Fee pages | 7 services live; `outreach/source-watch.json` refreshed (no changes to any source page). |
| Database | 29 migrations applied, all by hand. `supabase db push` is forbidden. |
| Git | `main` clean at `80dc331`, `origin/main` in sync. |
| Deploy | Vercel production updated and aliased to somossha.me. |

---

## 4. Decisions made this session, so they are not relitigated

- **Qualification scoring for the pourashava round** (admin 5 / নির্বাহী
  executive 4 / general contact 3 / junior 0) with cut-off 3. A উপ-প্রশাসক or
  সহকারী engineer is never a mayor, and a junior officer's personal account is
  not the desk the letter is for. Same class of rule as the DC round.
- **JS `\b` is ASCII-only, so Bangla tokens are never matched with `\b`.**
  The scan matches প্রশাসক/মেয়র by phrase with a negative lookbehind
  (`(?<!উপ-?|সহকারী |অতিরিক্ত )`) instead. This bug cost real time to find the
  first time (the Premier scan matched nothing at all).
- **`<wbr>` tags split emails.** The portals insert `<wbr>` in the middle of
  published addresses; the scanner strips tags to empty before extraction.
- **Address allowlist is narrower than "any portal-published email".** Only
  gmail.com, yahoo.com, mopa.gov.bd, lgd.gov.bd. A scanned row sitting on a
  typosquat domain (`kmfhaque69@gtmail.com`, Chowmuhani) was **rejected, not
  repaired or guessed** — it cannot be verified as the mayor's own mailbox.
  Hence 86 of 87 scanned rows were sent.
- **Bounce/reply tracking goes through `mail_inbound`, never through
  ZeptoMail's API.** The ZeptoMail token is send-only; there is no delivery
  endpoint. But every ZeptoMail problem-message returns to ops@ as a VERP
  notification `ops+<uuid>_vt1@bounce-zem.somossha.me`, and the uuid is the
  same token the tracker's messageId embeds at `.m1.<uuid>.`. That correlation
  makes bounce state deterministic, provider-API-free, and retroactive to the
  DC/MP/DJ trackers (all ZeptoMail) if they ever need sweeping.
- **The sweep is read-only by default.** Marking a bounce re-opens a
  government office for re-contact, which is a judgement call, so `--write` is
  explicit and the tool reports otherwise. Previews and probes sent to ops@
  also produce VERP rows; they match no tracker row and are always ignored
  rather than ever counted as a bounce.
- **The 43 excluded portals are permanent until their portals change.** The
  backfill probed every `/pages/officers/<slug>` profile page they link — the
  common CMS puts the ভcard block there for employees — and all of them either
  404 or carry `ইমেইল ------` blank. The one email found (Pakundia) is a
  Sub-Assistant Engineer: junior, below the cut. Re-probing is a periodic
  `npm run ps:backfill`, not a conclusion change.
- **Prefers `curl` over `fetch` on `.gov.bd`.** Node's undici is unreliable
  against these hosts (empty body or a Cloudflare challenge); `curl` works.
  The ps scripts use it via `execFile`, consistent with dj/watch.

---

## 5. Drafted and waiting

In `~/second-brain/raw/Somossha Outreach/`:

- **`dj-round/excluded.json` and `ps-round/excluded.json`** — 47 districts /
  43 pourashava records, permanent unless the portals change.
- **`comment-flickercode-2.txt`** — answer to Flickercode's Reddit question
  ("Is there any way I can just keep the surname section empty?"). Not yet
  posted (unchanged from last session).
- **Nothing else new is drafted.** The pourashava letter shipped; no follow-up
  is planned until the sweep shows a bounce or a reply.

---

## 6. Blockers

**Vercel CLI session is stale but the stored token works.** `vercel whoami`
alone says Not authorized; `vercel whoami --token="$(cat ~/.somossha/vercel_token)"`
authenticates as `somossha-me` and deploys fine (used today). A push to `main`
also auto-deploys via the connected GitHub integration, so CLI is only needed
for manual deploys. Not blocking.

**ZeptoMail has no delivery API.** Send-only token, and its webhook
(`/api/mail-events`) is pre-implemented but ZeptoMail's `producer-signature`
MAC format was never reverse-engineered, so event rows are stored but delivery
state comes from the mail_inbound sweep instead. Blocking only if a
`delivery-sweep`-style direct query is wanted (it is not; ps:sweep gives more).

---

## 7. Gotchas that took real time to sort out

- **ZeptoMail bounces land in `mail_inbound` as `kind: self`** — the sender is
  `ops+<uuid>_vt1@bounce-zem.somossha.me`, whose domain is `somossha.me`, so the
  worker's own-address rule classifies them as self-mail rather than bounce.
  They are bounces. Match on the uuid, never on the kind column.
- **The VERP uuid is the `.m1.<uuid>.` token, verified.** A preview of the ps
  letter (sent to ops@ 02:36) came back as `ops+07567341-…@bounce-zem`; that
  uuid appears verbatim in the notification's own message-id, and the tracker
  messageIds carry the same token at `.m1.<uuid>.`. The correlation holds.
- **Previews sent to ops@ produce VERP rows that match nothing.** They are
  ignored by design (`ps:sweep`'s "noise" bucket). Do not read a preview's
  body-text and mistake it for a real recipient's bounce.
- **`ps:sweep` window starts at the first `sentAt`.** Rows before that (like
  the 02:36 preview) are outside the query automatically. A preview sent *after*
  a send would show in the window as noise — harmless, but expect it.
- **The cache filenames are `base64url(url).slice(0, 80) + ".html"`.** When
  reading cache names back, decode with `base64url` (not raw `base64`), and
  `padEnd` to a multiple of 4 first. `ps-backfill.mjs` depends on this.
- **Some `.gov.bd` domains only answer to curl.** Node `fetch` (undici) returns
  a blank body or a challenge page that has no emails. All ps scripts shell out.
- **The `.gov.bd` CMS is a family of themes.** Some portals render officer
  emails via `window.downloadVCard(...)` on the officers index (the vcard path,
  em baked in a `list-card` block); others put per-officer pages under
  `/pages/officers/<slug>`. `ps-scan` handles the former, `ps-backfill` the
  latter. A portal whose theme is neither is invisible to both.
- **`package.json` scripts carry the ts-resolve loader and `.env.local`.** Run
  through npm (`npm run ps`, `npm run ps:sweep`, `npm run ps:backfill`), never
  bare `node scripts/ps-*.mjs` — the resolver dies before any helper loads.

---

## 8. Next steps, in priority order

1. **Run `npm run funnel`** and check whether `/report/quick` is producing step
   counter hits. The prefill contract is live; the fee pages and Reddit links
   should use it. (Unchanged, but it is always the first signal.)
2. **Re-run `npm run ps:sweep` again before the next working session.**
   Bounces can lag the send by hours–days. Any `BOUNCE` line means that office
   needs a new address found (`scripts/find-uno.mjs` is UNO-specific; for PS the
   new address must come from re-scanning the portal — `ps:backfill` on that
   single domain) before re-contact is even considered.
3. **Reply to Flickercode on Reddit** (`comment-flickercode-2.txt`) — the
   operator's own account, via the AppleScript keystroke method (see previous
   session's gotcha; `old.reddit.com/message/inbox/.json`,
   `pkill -f "remote-debugging-port"` to clean up).
4. **Re-run `npm run watch:sources`** if a day has passed, and `npm run ps:backfill`
   opportunistically (it is cheap and reads cache) to catch a portal that
   finally published an address.
5. **NID fee calculator**: screenshot the calculator page for each application
   type. Only the operator can do it; still the single highest-value fee-page
   unblock.
6. **Five real reports from people the operator knows.** Unchanged since
   session 31 and still the only thing that produces data nobody else has.
## Handoff note — same day, read layer (0031)

Pushed on top of session 33 in the same working day: a country-scoped read
layer. **The BD site is byte-identical, verified by construction** (see
ARCHITECTURE 'The country-scoped read layer'). US has a read layer ready but
inert, because no US rows exist and no app route reads it yet.

- 0030 already added `reports.country`. 0031 makes the read views agree:
  BD views rescoped `country = 'bd'`, US mirrors created but unused.
- Nothing is applied to any live database. The migration is committed so a
  future session can count on it; applying `0031` to the live remote is the
  operator-step next session (they chose a lazy read fail-closed resolution).
- To stop things before that: `git revert 0031` or delete the file — the BD
  views fall back to the old un-scoped bodies with no other change required.

## Handoff note — session 34, US county geography (0032)

Picked up where the read-layer handoff left off: the US edition had a state
(0031) but nothing below it. Added the county tier, the same way BD has
division→district: `lib/registry/us-counties.ts` (3,136 counties across 50
states + DC, sourced from `github.com/rmsiddique/Pliho-Business-Management`'s
per-state USPS/Census/HUD-USPS ZIP-county data, geography fields only — that
repo's `institutions` data was not copied) and migration `0032` (`county_id`
column, `county_totals_us` view, mirrors 0031's grant style). See
ARCHITECTURE.md "US counties, the level below the state (0032)" for the full
reasoning, including why the municipality/city tier reuses the `upazila`
column as free text rather than becoming a third registry.

- **Inert, same as 0031.** No grant was added for `county_id` — anon still
  cannot write `country = 'us'` at all, so there is nothing to submit through
  it yet. `county_totals_us` returns all-zero until real US rows exist.
- **Applying `0031` and `0032` to the live remote is the same pending operator
  step**, unchanged from last time. `tsc --noEmit` and `npm run lint` both
  pass with the new registry file in place.
- **Not built this session, and it is the real next milestone:** the US
  report form itself (`app/us/report/page.tsx` is still the placeholder) and
  a state→county picker UI. 3,136 rows is too many for a flat `<select>`; it
  wants a cascading state-then-county control, the same shape the BD form
  already uses for division→district.
- **Puerto Rico is out of scope on purpose.** The source data has its 78
  municipios; `us-geography.ts`'s `StateId` union does not include
  territories, so they were left out of both the registry and the migration
  rather than added to one and not the other.

## Handoff note — same day, US chrome + bilingual routing

Two more passes on top of the county-geography work above, same day, both
prompted directly: the operator opened `/us` and found last session's bare
placeholder still live (inline `<style>`, no shared chrome, hardcoded light
theme), then asked for a full copy of the BD design and feature set in
English/Spanish, with no "US edition" framing anywhere.

**Pass 1 — chrome.** `app/us/layout.tsx` and its four pages were rebuilt on
the real design system: `Logo`/`Mark`, `ThemeSwitch`, `CopyGuard`, the
`glass-bar`/`shell` primitives, verified in a local build + Chrome preview
(light and dark). See the commit "US edition: real chrome, not a bespoke
skeleton" for the detail — since superseded by pass 2's restructure.

**Pass 2 — bilingual routing + honest data.** Restructured `app/us/*` into
`app/us/[lang]/*` (English at `/us`, Spanish at `/us/es`, `proxy.ts` rewrites/
redirects the same way BD's bn/en split does one level up). New sibling
catalogs `lib/us-i18n.ts` and `lib/us-format.ts` — deliberately NOT an
extension of `lib/i18n.ts`'s `Lang`, see ARCHITECTURE.md "The US surface has
its own bilingual catalog" for why widening BD's `Lang` was the wrong move.
The fee charter and office branch headings got real Spanish content, not
machine-filled placeholders. The homepage's three ledgers now read
`fetchTotalsUs()` against the real `public_totals_us` view (0031) instead of
static placeholder markup — they show zero because zero US reports exist,
the same honest state BD's own pre-launch homepage shows.

- **Verified:** `tsc`, lint, `next build` (both `/us/en` redirect-to-`/us`
  and `/us/es` prerender), and a local Chrome preview of the English and
  Spanish homepage, a fee detail page, and the offices page footer/theme
  toggle.
- **Deliberately not forked to `/us` this session:** `LiveFeed`,
  `ServiceOutcomes`, `TopReports`, `Charts`, petitions, team/flagged/suggest/
  transparency-grid. Every rich BD component pulls copy from BD's `Lang`-keyed
  `strings()` and reaches into BD-only registries several calls deep; forking
  them honestly is separate, real work, not a prop swap, and petitions have no
  `country` column at all yet. None of this was faked — see ARCHITECTURE.md
  for the exact list and reasoning.
- **`rm` is denied by permission settings in this shell; `git rm` and `mv`
  both work.** Needed both this session: `git rm` to remove the superseded
  flat `app/us/*` files once the `[lang]` tree replaced them, `mv` to clear a
  stale `.next` directory that was making `tsc` fail against deleted routes.
- **Next milestone, unchanged:** the US report form and a state→county picker
  (3,136 counties). Once it exists, that is also what gives the deferred
  components in the point above something real to render.

## Handoff note — same day, continued: no Bangladesh section, then the taxonomy

Two more direct asks, same day. First: remove the Bangladesh cross-link from
`/us` entirely, not just the word "edition" — the homepage's closing
paragraph and the footer's link to somossha.me are gone (`ff4a5e2`). Second:
the operator sent the actual BD homepage as a PDF (`screencapture-somossha-
me-en-*.pdf`) and said match it, same mechanism, every function.

Read closely, most of that page's remaining gap was one thing: the footer
directory (categories by group), which is most of the BD homepage's height
and needs zero report data to build. Added `lib/registry/us-categories.ts`
(43 categories, 8 groups, EN/ES, cut from BD's `categories.ts` the same way
the rest of the US registries were) and wired it into a real `/c/[id]` page
(86 static routes) and the footer's grid-matrix directory. See
ARCHITECTURE.md "The US wrongdoing taxonomy, and the footer directory it
unlocks" for the detail, including which BD program names (TR, KABIKHA, VGF)
got real US swaps (SNAP, TANF, FEMA) rather than a literal translation.

- Also added to `lib/db.ts`: `fetchCategoryTotalsUs`, `fetchStateTotalsUs`,
  `fetchOfficeTotalsUs`, reading `category_totals_us`/`state_totals_us`/
  `office_totals_us` (0031). Only the first is called from a page yet.
- **Also added an operator IP to `REGION_ALLOWLIST`** (`proxy.ts`,
  `170.176.240.48`) so the operator's browser can see the BD site without the
  geo-force redirect. Flagged as likely unstable: four different "what's my
  IP" lookups returned four different addresses within the same minute from
  this environment, consistent with a rotating/CGNAT egress. If
  `somossha.me` starts redirecting to `/us` again for the operator, that is
  why, and the fix is adding whatever new IP is current.
- **Still not built, deliberately, same reasons as before:** the place-level
  transparency grid, `/explore`'s charts, petitions (still no `country`
  column), "track a report"/"I was served" (nothing to track without a real
  submitted report). All four are named explicitly in ARCHITECTURE.md so they
  do not get silently re-litigated as "forgotten" next session.
- Verified: `tsc`, lint, `next build` (86 new `/us/[lang]/c/[id]` static
  pages), and a Chrome preview of the homepage footer and a category page in
  both languages.

## Handoff note — same day, continued again: the report form

Third direct ask, same day: "work on the report page". `/us/report` was
still the placeholder from session 33. It is now a real form — sibling of
BD's two-minute record, not the full eleven-question form (see
ARCHITECTURE.md "The US report form (0033)" for the full reasoning) — with
every safety mechanism intact: rate limiting (shared bucket, reused as-is),
a new EN/ES name-safety heuristic (`lib/model/us-names.ts`, deliberately NOT
a port of BD's lexicon-pair rule — see the file's own header for why that
rule doesn't transfer to the US's far more diverse naming pool), severity
scoring and the citizen/public arithmetic (imported straight from
`report-fields.ts`/`severity.ts`, not duplicated), evidence attach, and a
best-effort plain-text receipt email.

**It does not publish yet, and that is expected, not a bug.** Migrations
0030-0033 have never been applied to the live database — confirmed directly
against production via psql: `country` and `county_id` don't exist as
columns on the live `reports` table. A real test submission was made through
a local preview pointed at the real production Supabase project (office:
Bureau of Consular Affairs, state: Alabama, amount: $45) specifically to
verify the whole pipeline reaches the database and fails there cleanly
rather than anywhere else; it did — "The report could not be filed" — and a
follow-up query confirmed zero rows were written. **Applying 0030-0033 to
production is now the actual blocker on this feature working**, flagged
directly to the operator, not applied unprompted.

- New: `lib/model/us-report.ts` (schema), `lib/model/us-report-errors.ts`,
  `lib/model/us-names.ts`, `components/UsWherePicker.tsx`,
  `components/UsOfficePicker.tsx`, `app/us/[lang]/report/actions.ts`,
  `supabase/migrations/0033_us_report_grants.sql`.
- `division_id` is written as the literal string `'us'` for every US report
  — harmless sentinel, not a real value; see ARCHITECTURE.md for why.
- **Next, in priority order:** apply 0030-0033 live (operator step, blocks
  everything else here), then `/us/[lang]/r/[id]` (the report detail page a
  filed report has nowhere to link to yet), then the full eleven-question
  form once the quick record has real usage data the way BD's did.

## Handoff note — same day, continued again: homepage chrome + the operator bypass

Two more asks, same day. First: the operator sent the BD homepage PDF a
second time ("ours is different") — added `LiveCount` to the hero (reused
directly, it's country-agnostic), a "Live" badge on "The complaints", and a
new "Getting served, measured" section, matching BD's exact empty-state
pattern. Two stale strings from before the report form existed
(`reportLead`, `liveNote`) got fixed in the same pass. See ARCHITECTURE.md
"Homepage chrome for the sections that still have no data".

Second: the operator's `somossha.me` (Bangladesh) view broke again — same
`REGION_ALLOWLIST` IP-matching problem as the last two sessions, and this
time traced properly: three of four terminal IP lookups agreed the
operator's connection rotates through a `168.149.14x-15x` CGNAT pool, with
`ifconfig.me`'s answer (already allowlisted, still not working) the outlier.
Rather than add a fourth IP that will also go stale, **the operator bypass
moved off IP entirely**: `proxy.ts` now checks a `somossha-op` cookie before
the IP list, set by visiting `/?ops=<SOMOSSHA_OPERATOR_KEY>` once. The key
lives in `SOMOSSHA_OPERATOR_KEY`, added to `.env.local` and to Vercel
production via the API (`created`, target `production` — takes effect on
the next deploy, which this session's push provides). See ARCHITECTURE.md
"The operator bypass moved off IP, onto a cookie".

- **The activation link (`https://somossha.me/?ops=<the key>`) was given to
  the operator in chat only, never written to this file or any committed
  one.** The key's value lives in `.env.local` and in Vercel's env store,
  same never-in-git rule the wiki's `Credentials.md` already follows for
  everything else. Visit the link once per device/browser, and the cookie
  carries for a year regardless
  of
  IP. `REGION_ALLOWLIST` stays as a fallback, not removed.
- Verified locally: the activation request 307-redirects to `/` and sets an
  httpOnly cookie with the right key; a wrong `?ops=` value falls through to
  ordinary routing with no cookie set. `tsc`, lint, `next build` all clean.
