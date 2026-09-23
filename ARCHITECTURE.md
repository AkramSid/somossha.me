# Architecture: somossha.me

*Current as of 2026-09-02.*

## Stack

| | |
|---|---|
| Framework | Next.js 16.3.3, App Router, Turbopack, React 19 |
| Language | TypeScript strict |
| Styling | Tailwind v4 (`@theme` in CSS, no config file) |
| Validation | Zod 4 |
| Database | Supabase / PostgreSQL, RLS + column-level grants |
| Storage | Supabase Storage, private bucket, signed URLs |
| Images | sharp (server-side re-encode) |
| Mail | Resend + ZeptoMail, automatic fallback, two sender identities |
| Admin | `xtx.somossha.me`, no password, read-only (see below) |
| Hosting | Vercel, git-driven: a push to `main` builds and releases |
| AI | Gemini 3.7 / 3.5 Flash, free tier, **offline tooling only** (`scripts/`, never a runtime path) |
| Documents | anydoc (pure Rust, local, no network, no OCR) |

Dependencies are deliberately few. Search, QR encoding, charts and the block logo
system are all implemented here rather than pulled in, and each has a reason
recorded below.

## Files

```
app/data/[set]/         the published figures as CSV, one set per chart, live
                       per request (`force-dynamic`, `cache-control: no-store`)
app/[lang]/            every route, both languages prerendered
  page.tsx             victim count, three ledgers, live presence
  explore/             scatter, donut, bars, statistical patterns
  offices/             196 offices by branch + transparency index
  report/              six-step submission form + server action (~30 fields,
                       ~11 of them required; the rest reveal by category)
  petition/            list, new (with report import), detail, filed PDF
  r/[id]/              public report, evidence, corroboration, ranking
  r/[id]/print/        submittable আবেদনপত্র with QR
  served/              the positive path: a visit that carried no accusation
  privacy/             what is stored, and what has no column at all
  track/  suggest/
app/xtx/               the admin dashboard's own root layout and pages, reached
                       ONLY on the xtx.somossha.me host (see below)
proxy.ts               bn at the root, en under /en; ALSO the host router for
                       xtx.somossha.me, rewriting every path there under /xtx
                       and 404ing /xtx/* on every other host (was
                       middleware.ts, renamed in Next 16; same runtime,
                       default export)
components/
  BlockGrid.tsx        the cube primitive (paint-order occlusion)
  Logo.tsx             solid-block logotype + isometric mark
  BlockMotto.tsx       the motto wall, settles and separates
  Charts.tsx           Scatter / Donut / BarList / SegmentBar, server-rendered
                       one RAMP for all four, brand first, plus the in-SVG Watermark
  ChartCite.tsx        the source line under every chart: citation sentence,
                       CSV link, and PNG export on the two SVG charts
  PetitionMeter.tsx    signature totals, polled; one poll shared by every meter
  SharePetition.tsx    WhatsApp / Facebook / SMS / native sheet / clipboard
  MobileReportMenu.tsx the whole nav on small screens (client component)
  OfficePicker.tsx     type-to-search combobox over the office registry
  LiveFeed.tsx         newest reports, polled; cards or table; opens ReportPeek
  ReportPeek.tsx       one report read in place, over a blurred page
  ServiceOutcomes.tsx  the rates panel, and the denominator printed with them
  ServiceChip.tsx      "did they get served" / "what it cost" as chips
  EvidenceCard.tsx     one artefact; the sha256 sits behind a disclosure
  Dropdown.tsx         a select whose list opens UNDER the field, not over it
  WherePicker.tsx      division, district, upazila, thana; one question, three forms
  EvidencePicker · ReportActions · SignPetition · NewPetitionForm · LangSwitch · LiveCount
lib/
  nav.ts               the one nav list: header, footer and mobile menu read it
  registry/            geography, upazilas (509 rows), offices (+ escalation ladder + search), categories
  model/               report, report-errors, ledger, severity, transparency, patterns, contact
                       service.ts       the 4x5 grid, rates, and the charter gap
                       service-log.ts   the schema for a no-accusation visit
                       names.ts         does this text name a person; lists and adjacency, no model
  search/              Bangla-aware normalisation, BM25 + fuzzy expansion
  evidence.ts          magic-byte sniff, re-encode, EXIF strip, watermark (+ bundled font)
  qr.ts                QR encoder (verified by npm run verify)
  cite.ts              citation sentences and RFC 4180 serialisation (BOM, CRLF)
  i18n.ts              the bilingual dictionary
  ratelimit.ts         privacy-preserving buckets
  db.ts / db-admin.ts  anon client / service-role client
  mail.ts              send(): tries ZeptoMail, falls back to Resend
  admin-auth.ts        the xtx.somossha.me sign-in: challenges, sessions
  model/admin-stats.ts traffic, reports and outreach numbers for the dashboard
scripts/
  keys.mjs             generate the contact secrets
  qr-verify.mjs        round-trip every QR through an independent decoder
  i18n-check.mjs       fail on Bengali codepoints in English values
  watermark-verify.mjs render the mark and weigh the ink, so tofu cannot ship again
  evidence-check.mjs  prove the mark on the LIVE runtime, from a stored image's pixels
  en-scan.mjs          fetch live English pages, flag rendered Bangla
  ai.mjs               the ONE free-tier Gemini client: pinned ids, circuit breaker
  key-guard.mjs        fails the build if that key or client reaches app/, lib/, components/
  doc-extract.mjs      anydoc → Gemini → out/ai/, for PUBLIC documents only
  office-audit.mjs     naming problems in the office registry; reports, never edits
  search-eval.mjs      51 real queries, the office each means; no model, no network
  names-eval.mjs       17 reports that must be held, 20 that must publish; a miss fails
  held.mjs             the pre-publication hold: list, read, publish, or drop with a reason
  flags.mjs            uphold or dismiss a flag; the archive of everything pulled
  alias-fix.mjs        proposes aliases, keeps only those the benchmark accepts
  backfill-severity.mjs recompute severity across rows already filed
  rotate.sh            rotate the app secrets
out/ai/                every extraction lands here for a human to check first
assets/fonts/          Noto Sans, ASCII subset, for the evidence watermark
supabase/migrations/   0001 → 0029
```

## The three ledgers

The single most important decision, and the easiest to undo by accident.

| Ledger | Unit | Confidence | Source |
|---|---|---|---|
| নাগরিকের ক্ষতি | টাকা + দিন | high | a receipt, or the reporter's own visit |
| জনগণের অর্থ | টাকা | estimate | a tender document or news report |
| ক্ষতিগ্রস্ত মানুষ | people | varies | for harm with no price |

**They are never summed.** A ৳12 crore tender estimate added to ৳294 overcharges
does two kinds of damage: arithmetically one tender outweighs forty thousand
counter reports, so the citizen-level data (the part nobody else has) becomes
noise; and epistemically, an estimate folded into a total makes the whole total an
estimate. Keeping them apart costs one line on the homepage and buys the right to
be quoted.

Every public-funds figure carries a **basis** (`document` / `tender` / `news` /
`estimate`), enforced by a CHECK. The ranking discounts an unsourced figure to zero.

**Victims** = one per report plus one per corroboration. Distinct from
`people_affected`, which estimates reach; this counts individuals who spoke.

### Time is counted in hours, and the parts never double the whole

`days_counted` fills in only when a whole day was lost, so a ledger made of
morning-long counter visits reported `0 days` under a real money figure. The
published time figure is `hours_counted` (migration 0017, eight hours to a
working day: the unit is a working day out of a life, not a rotation of the
earth). `days_counted` is left untouched beside it so nothing already quoted
moves.

Migration 0018 records where the hours went. `travel_hours` and `wait_hours` are
**parts of** `hours_lost`, never additions to it, and a CHECK
(`parts_within_hours`) refuses a row where the parts exceed the whole. The form
never asks for the total: nobody knows it, they know they left at six, sat until
eleven and got home at two. `totalHours()` in `lib/model/report.ts` is the only
place the parts become the whole, so the ledger figure and the figure the
database checks against cannot disagree.

`leave_days` is deliberately **outside** the hours total. A day of leave is not
eight more hours on top of the travelling and the waiting, it is the same hours
paid for out of an account the citizen cannot refill; adding it would double
every reporter who answered both questions honestly. It is counted on its own,
and it earns that: "this office costs the working public N days of their leave"
is a sharper sentence than any number of hours.

Anywhere a time figure is nothing, print nothing. `0 days` under a real loss
reads as a claim that no time was lost, which is not what an absent measurement
means.

## Ranking

`lib/model/severity.ts`. A weighted sum of **logs**, so a ৳500 overcharge and a
৳50 crore tender sit on one axis without the second erasing the first. Multiplied
by a Wilson-lower-bound corroboration factor (1-of-1 scores 0.21, 40-of-50 scores
0.67) and a gentle age decay floored at 0.35, because a road that failed in 2024
is still a failed road.

The scalar orders lists and is never shown as a quantity. Every report page renders
its own breakdown; a ranking that cannot be explained on the page has the same
transparency problem the project complains about.

Only the time decay lives in SQL. All weights live in TypeScript and are baked
into `severity_base` at review time, so the formula has one home.

### The published formula carries no language

`explain()` in `lib/model/severity.ts` returns **keys**, not labels, and the
words live in `strings().rv.rankParts`. It used to return Bangla strings, so the
English report page rendered a Bangla ranking breakdown under an English
heading. A module that is the published formula has no business holding display
copy, and keeping it language-free is what makes that class of bug impossible
rather than fixed once.

The page also no longer prints the source path under the breakdown. Naming an
internal file publicly tells a reader nothing they can act on; the formula
itself is on the page in full, which is the transparency that was wanted.

## Patterns

`lib/model/patterns.ts`. Three statistics, no model:

- **office × wrongdoing** and **wrongdoing × wrongdoing**: pointwise mutual
  information, `log2(P(a,b) / P(a)P(b))`
- **district share**: Poisson z-score against an even split, since counts are
  sums of rare independent events and Poisson's variance equals its mean

The guard matters more than the maths: **PMI is largest when both terms are rare**,
so on thin data the strongest-looking pattern is always a coincidence that happened
twice. Nothing publishes below 25 reviewed reports or 3 occurrences, every finding
shows observed vs expected, and the district finding says explicitly that it is a
share of reports, not a rate of corruption (there is no population denominator yet).

## The segmented share bar, and why the palette is dull

`SegmentBar` in `components/Charts.tsx` takes one denominator and splits it into
named parts. It is on `/explore` above the category and division charts, and it
is the headline of the সেবা পেয়েছি panel.

A donut answers *what is the mix*. This answers *how much of the whole is this
part*, which is the question this data actually gets asked, and the difference
matters most at small N. At one complaint a donut is a full circle in a single
colour, which reads as a distribution; the bar is one full-width block, which
reads as what it is. That behaviour is verified on the live page, not assumed.

**The denominator is part of the chart**, printed beside the headline rather
than under a heading a screenshot can crop away. Below `MIN_FOR_RATE`
observations **no percentage is drawn at all**: the bar still renders, labelled
in counts, with `svc.tooFew` under it. This is the same rule `ServiceOutcomes`
already enforced, applied at the level of the chart primitive so a future caller
cannot opt out of it by accident.

**This used to draw from a second, desaturated ramp.** It no longer does: there
is one ramp for every chart on the site, brand first, and the reasoning for the
change is under *One ramp, brand first* below. What survives from the old
rationale is the part that was never about saturation: a segment marked
`neutral` takes no colour at all, which is how "served cleanly" renders.
Receiving what you are entitled to is the baseline, not an achievement worth a
badge, so only the shortfall is marked. Green, red and blue stay out of this file
for the reason they stay out of everything here.

On the service panel the three segments are clean / served-but-it-cost /
not-served. Those are mutually exclusive and sum to `attempts`, which is what
makes a single bar honest; the `Stat` cards below them deliberately overlap
(someone is counted in both `hadToGive` and `notReceived`) and must never be
drawn this way. `servedWithCost` is derived as `attempts - clean - notReceived`
because that IS its definition, and a separate column could drift from it.

## Transparency index

`lib/model/transparency.ts`, method from Stanford CRFM's FMTI: many small checkable
indicators, four weighted domains, published **with** the per-indicator breakdown.

The guard: an office with fewer than 5 reviewed reports returns `sufficient: false`
and renders as "অপর্যাপ্ত তথ্য". An unreported office scores zero on every bad
indicator and would otherwise look perfect, which is the bug every naive version of
this index ships with.

### The reply rate had the opposite bug, and it ran for the whole life of the site

The guard above stops an unreported office looking perfect. The reply rate did the
mirror-image thing to every office in the country: it made them all look guilty.

`repliesRequested` was set to **every published report**, on the reasoning that the
right of reply is open on all of them, so the denominator should be the whole set
rather than the subset somebody chased. The reasoning is sound. The arithmetic was
not, because the numerator could not move: `officeNotice()` in
`lib/email/templates.ts` was written, verified, and called from nowhere, and
`'replied'` appeared in nineteen places, every one of them a read filter and not
one of them a write. No notice had ever been sent, no office could have answered
if it wanted to, and Accountability is weighted **0.30** of the index.

So every office in Bangladesh carried a hard zero on a third of its public score
for ignoring a letter that did not exist, on a page that told them in both
languages that they had a right to reply.

The fix is one line of arithmetic and one feature. `repliesRequested` now counts
reports a notice was actually sent for. `ratio()` already returns null for an
empty denominator, with a comment saying "so unmeasured never becomes 0", so an
office nobody has written to drops out of the domain and the remaining domains
re-weight around it. The feature is that the notice can now be sent at all.

**Never `state = 'replied'` as the source of truth.** The flag circuit breaker in
migration 0010 owns `state` and rewrites it whenever a flag trips or is withdrawn,
and its restore path set `documented` unconditionally, so a withdrawn flag would
have silently downgraded a report carrying an office's answer while the answer sat
in the column. Counting is done on `replied_at`, and 0019 fixes the trigger.

## The right of reply

`app/[lang]/reply/[token]`, `scripts/notice.mjs`, migration `0019`.

**No account, and that is the design.** An office is not a user. The person who
answers is whichever officer the letter reached, they answer once, and asking a UNO
to create a password on a citizens' ledger is asking them not to answer at all. What
authenticates a reply is possession of a 256-bit token mailed to the office's own
published address, which is the standard a password reset runs on. Only the SHA-256
is stored.

**The token lives in its own table.** It could have been an ungranted column on
`reports`, since 0003 replaced the table-wide grant with a column list precisely so
that new columns are private by default. It is not, because that leaves a bearer
credential one forgotten name in a future `grant select (...)` away from being
public. `reply_tokens` has no grant and no policy at all, so PostgREST cannot see it
and there is no policy for a later migration to widen by accident.

**The token is burned before the reply is written**, with `.is('used_at', null)` on
the update so it is a compare-and-set. Two submissions racing, or one officer
double-clicking, means the second update matches no row and stops. Publishing first
and burning after would let a double click publish twice.

**`reply_requested_at` is written last, and only after the mail actually left.** It
is the denominator of a public score. A script that marked the report first and then
failed to send would be scoring an office for ignoring a letter that never arrived,
which is the exact bug this whole section exists to undo.

**And it can be taken back.** `npm run notice -- --withdraw` revokes any outstanding
link and clears the column. The mail cannot be recalled and the flag does not pretend
to; what it retracts is the public claim, because `reply_requested_at` puts "a reply
was requested and has not yet been received" on the complaint page and scores the
office 0/1 on a domain weighted 0.30.

Without it, a notice sent to the wrong address, or to yourself while testing, is a
permanent false statement about a named public body. A tool that can publish an
accusation and cannot withdraw it is the same shape of bug as scoring an office for
ignoring a letter nobody posted. It refuses once an answer exists: removing a reply
an office actually sent is suppression, and that needs a human decision and a written
statement, not a flag.

**The reply publishes immediately, unedited, under the account it answers.**
Publish-then-verify already governs the accusation; holding the response to a
stricter standard than the charge would be its own dishonesty. It renders in the
same typography as the narrative so the two read as two accounts of one event, and
it gets no markdown, no links and no HTML: it is the one block of text on the site
written by the accused party.

**Asked and unanswered is printed too.** A report with a notice out and no reply
says so, rather than leaving a silence the reader has to read as either "nobody
asked them" or "they ignored it".

**A successful reply redirects, and that is load-bearing.** `revalidatePath`
refreshes the route the action was called from, so this page re-rendered, ran its
own loader again, found the token it had just burned and replaced the success card
with "This link is not working". The reply was safely published and the officer who
sent it was told their link was broken. Found by submitting one on production, not
by reading the code. The action now redirects to the complaint with `?replied=1`,
which sidesteps the stale render and lands them on the better page anyway: their
answer, published, under the account it answers.

**"Already used" is a state of its own, not an error.** An officer who clicks the
link in the mail a second time, or hits back, has done nothing wrong. Telling them
the link is broken invites a second attempt and a support mail about a reply that
landed perfectly. `replyState` returns `used` separately, which leaks nothing:
distinguishing it only tells the holder of a real 256-bit token something they
already know. `invalid` still covers "no such token", "withdrawn" and "hidden" with
one message, because those distinctions help only somebody probing.

**Deploying this needed the code to survive an unmigrated database**, since a push
to `main` deploys on its own and asking PostgREST for a column that does not exist
is a 400 for the whole request, which `restGet` turns into an empty result and the
page into a 404. The reads went out through a `restTry` that told a failed request
apart from an empty one, and fell back to the 0018 column set. 0019 was applied on
2026-08-29 and **both fallbacks were then removed**, along with `restTry` itself:
left in place they would have silently hidden the next missing column too.

## Search

`lib/search/`. BM25 over an in-memory inverted index: deterministic, no network call
on the request path, explainable in two sentences.

Normalisation is load-bearing. NFC composes ড়/ঢ়/য় from their nukta pairs; ZWJ and
ZWNJ are stripped because Bangla keyboards insert them inconsistently, so the same
word typed on two phones is two different byte strings; Bengali digits fold to
ASCII; combining marks are **kept**, because dropping the hasanta turns স্যা into
three meaningless tokens.

Query terms expand through exact, prefix (so "সিরাজ" reaches সিরাজগঞ্জ), bounded
Damerau-Levenshtein, then trigram Jaccard. Edit distance is needed alongside
trigrams because Bangla words are short and their vowel signs are separate code
points: ভুমি vs ভূমি is one keystroke but only 0.25 on Jaccard.

## Office search

Separate from `lib/search/` above, and deliberately so. That one is BM25 over
report text; this one is `searchOffices()` in `lib/registry/offices.ts`, a linear
scan over 196 fixed rows. A closed set that fits in a constant does not need an
index, and the two have different jobs: one ranks documents, this one picks one
row out of a list the user is staring at.

It reads the `alias` field, which had carried acronyms and short names since the
registry was written and was used by nothing until `OfficePicker.tsx` existed.
31 offices carry aliases, so দুদক and ACC both reach the Anti-Corruption
Commission.

Ranking is four tiers (exact, prefix, word-start, substring) over the Bangla name,
the English name and every alias, with punctuation folded so "সাব রেজিস্ট্রি"
reaches সাব-রেজিস্ট্রি. Two adjustments matter more than the tiers:

- a **commonly reported office is promoted one tier**, and
- ties break toward `kind: 'counter'` rather than a ministry.

Without them "পুলিশ" answers with পুলিশ সুপারের কার্যালয় and "ভূমি" with ভূমি
মন্ত্রণালয়, when the thana and the union land office are what nearly everybody
filing means. The picker still renders the same grouped registry when the query
is empty, so browsing is unchanged, and the chosen id leaves in a hidden input
under the old field name, so both server actions read it exactly as they read the
`<select>` it replaced.

## The live feed

`LiveFeed.tsx` on the front page, under the three ledgers. The figures say how
much; the feed says what is arriving.

**Polled, not pushed, and that is a privacy decision rather than a performance
one.** Supabase Realtime is already used for presence, so the obvious move was
`postgres_changes` on `reports`. That would put whole rows of that table on a
socket held open by anonymous clients, and `reports` carries `contact_sealed` and
`contact_hash`. `fetchRecentReports()` reads `ranked_reports` like every other
query in `lib/db.ts`, and a view cannot leak a column it does not select. At a
report every few minutes a 30 second poll is indistinguishable from a push; it
skips while the tab is hidden and fires immediately when it returns.

The first page is server-rendered, so the list is complete before any script runs.

### The card, and how many of them fit

**Columns are counted by the grid, not by breakpoints.** The list is
`repeat(auto-fill, minmax(min(19rem, 100%), 1fr))` inside a 96rem shell, so it
holds one card on a phone, two on a tablet, three on a laptop and four on
anything wider, and every card keeps a readable width in between. Breakpoint
classes fix the count at four arbitrary widths and get it wrong at every width
that is not one of them. The old shell was 72rem, which could never hold more
than two columns; the side space it was throwing away on a wide screen is where
the third and fourth columns live.

**No spine, and no photographs.** Both were tried and both came off, and the
reasoning that put them there is recorded because it was not wrong, it was
outweighed.

The spine was a 3px brand edge down the left of every card, solid on a new
arrival and softened otherwise, on the argument that four columns of bordered
rectangles read as a grid of tiles and the edge makes them read as filed
complaints. What it actually did was style a public record as a product card:
one coloured side, one asymmetric radius, and a shape that belongs to a
marketing site. The card is now a hairline on four sides with square corners,
which is what a filed document looks like. "New" lost the escalation the solid
edge gave it and is carried by the tint and the brand-tinted border alone.

The photographs were there because a card that says "Evidence" and shows none is
a claim the reader has to take on trust. They were removed on the reader's
judgement that the front page is an index, not a gallery. The whole fetch path
went with them: `CardShots`, the `shots` state, the `evidenceThumbs()` batch and
its 20 minute re-signing timer. Rendering nothing while still signing up to 48
thumbnails on every 30 second poll is pure waste, so nothing is signed for the
feed at all now.

`evidenceThumbs()` survives in `app/[lang]/r/[id]/actions.ts` with no caller. It
is gated to `state='approved'`, so an unused export is dead code and not
exposure, and it makes putting the photographs back a one-line change.

**What the card does instead: it primes the peek.** `onPointerEnter`,
`onPointerDown` and `onFocus` all call `prefetchEvidence(id)`, so the signing
round trip starts while the pointer is still travelling and the panel opens onto
an image that is already downloading. Three entry points because hover does not
exist on touch and neither exists for the keyboard; they fold into one cached
promise per report, and a miss costs nothing.

`ReportPeek.tsx` opens one report over the page instead of navigating: the feed is
the hook and the report is the payoff, and a route change loses most readers at
the click. The summary is already in hand from the feed row and paints
immediately; only the narrative is fetched, so a failed fetch still leaves a
usable card. Glass rather than a plain panel, so the ledger stays visible behind
it and the reader can see they have not left. A bottom sheet below `sm`.

## Form submission

`<form action={serverAction}>` is not used on the report form, and this is not a
style choice. In React 19, `startHostTransition` calls `requestFormReset` **before
the action runs**, unconditionally, for any form whose `action` prop is a
function. Every submit therefore cleared every uncontrolled field regardless of
the outcome, so a rejected report threw away a form nobody fills in twice.

Dispatching the same action from `onSubmit` inside a `startTransition` never
enters that path. A failed attempt comes back exactly as it was left with the
errors added; a reload still starts a blank report, which is the one case where
starting over is what was asked for. Nothing is persisted, so a draft about a
government office never outlives the tab.

The cost is that the form no longer submits without JavaScript, which it could not
do anyway: the category picker and the evidence list are both built in the browser.

The petition form keeps `action=` because its long fields are controlled state,
which the reset does not touch.

### Validation messages are keys, not sentences

`reportSchema` runs on the server and has no idea which language the reporter is
reading. Zod's own text ("Too small: expected array to have >=1 items") was
reaching the page unedited: English on a Bangla form, naming the schema rather
than the question. The refines had the opposite bug, hard-coded Bangla shown to
English readers.

Both now carry i18n keys. The form posts a hidden `lang`, and
`lib/model/report-errors.ts` maps each issue to a sentence, by field first
(the field knows what the question was; the issue code does not) and by code as a
fallback.

## Dropdowns open under the field, not over it

A native `<select>` does not draw its own list. It hands the job to the
operating system, and on macOS the OS draws that list **over** the control,
anchored so the currently selected item lands where the field was. The taller
the list, the more of the page it eats: the upazila list is twenty items and it
covered its own label, its own field, and most of the form behind it. Someone
answering a question could not see the question.

That is not a styling complaint. This form asks a citizen to describe an
incident precisely, and a control that hides the surrounding answers while it is
open makes the form harder to fill in correctly.

`components/Dropdown.tsx` draws the list itself, in the page, below the trigger.
The pattern already existed here: `ReportPicker` had to build a searchable
combobox for the same reason a select could not do the job, and its panel is
`absolute … mt-1.5 w-full`. Dropdown generalises that.

- **Below by default.** It flips above only when the field sits within 200px of
  the bottom of the window and there is more room above. Even flipped it opens
  *beside* the trigger, never on top of it. Measured with `getBoundingClientRect`
  at open, because the answer depends on the scroll position at that moment.
- **The panel is capped** at the smaller of 288px and the space available, and
  scrolls internally, so it can never run off the viewport.
- **`min-w-max`, capped at `100vw`.** The feed filters are 11rem wide and their
  options are longer than that; a panel that inherits the trigger's width would
  truncate the choices it exists to show.
- **The full native keyboard contract.** Arrows, Home, End, Enter, Space, Escape
  and type-ahead. Focus stays on the trigger and the active option is announced
  through `aria-activedescendant`, so a long list does not have to be walked with
  Tab to reach the end of it.
- **The value still leaves in a hidden input** under the same field name. Every
  server action reads exactly what it read from the select, so this change is
  invisible below the component.

The trigger is a `<button>`, which is why two call sites changed their wrapping
`<label>` to a `<div>`: a label does not associate with a button, and leaving it
would have been an accessibility claim the markup could not honour.

There is no `<select>` left in the app.

## Icons and share cards

Raster only, and drawn once rather than generated per request.

`app/icon.svg` was deleted rather than updated. It drew the স with a system font
stack, so it rendered here and as a tofu box on any machine without a Bangla font,
and browsers prefer an SVG icon when one is offered. `favicon.ico` carries the
brand cube at six sizes with the glyph baked in, plus `apple-icon.png` and
`icon.png`.

`public/og.png` and `og-en.png` are 1200x630, rendered with headless Chrome and
the real fonts. Satori-based generation (Next's `ImageResponse`) does not shape
Bangla conjuncts reliably, and সমস্যা turning into boxes on a share card is the one
surface nobody can correct after it has been pasted somewhere.

## The block system

`components/BlockGrid.tsx` is one primitive used by the logotype and the motto.

Occlusion is by **paint order with opaque faces**, not by computing which
neighbours touch. A cube's right face is covered by the front of the cube to its
right, and its top by the front of the cube above, so painting rows bottom-to-top
and left-to-right is correct while settled *and* while moving.

The earlier version computed adjacency and skipped hidden faces. That renders a
static wall correctly and **cannot animate**: the moment a row slides half a cube,
"is there a neighbour here" has no answer and faces flicker. Paint order is what
lets the blocks travel.

Projection is **cabinet** (flat face, depth up-right), not isometric, because Bangla
conjuncts like স্যা are unreadable when sheared onto an isometric plane. The mark is
true isometric; different job.

The logotype is **solid** blocks with white letters and white seams. Filled rather
than outlined is a legibility decision: at masthead size a hairline outline and an
orange letter on white dissolve. The white seams stop three cubes merging into one
orange bar. It is static; every animated version traded legibility for movement.

## QR and the evidence PDF

`lib/qr.ts` implements QR directly (byte mode, **ECC M and H**, versions 1–6):
GF(256), Reed–Solomon, block interleaving, eight masks with penalty scoring, BCH
format info. `npm run verify` round-trips every code through an independent
decoder, because a table typo yields a code that silently will not scan.

Note for anyone editing it: format info is specified as `(x, y)` while the matrix
is `[row][col]`. Transposing it produces perfect finder patterns that no decoder
can read. The EC-level bits are not the level's rank either: L=01, **M=00**,
Q=11, **H=10**.

### The house style, and why it is safe

`look: 'soft'` draws every module as a rounded shape that fuses with its
orthogonal neighbours, so a run reads as one stroke and a lone module reads as a
dot, and the three finder patterns are drawn as sculpted rings rather than stacks
of squares. The printed code is **brand field, brand ring, pure black core**.

This is not a matter of taste, it is an invariant. A decoder does not measure
ink, it samples the CENTRE of each module cell. The corner radius is capped at
half a module and a corner is only rounded when both of its edge neighbours are
light, so no curve ever crosses a cell centre and the soft code binarises to
exactly the same matrix as the square one.

The eye radius is **measured, not chosen**. A corner arc of radius `rr` sits `rr`
in from each edge, so it clears the corner MODULE's centre only while
`√2·(rr − 0.5) ≤ rr`, capping `rr` at about 1.71. The first cut used 2 and all
three eyes rendered four modules the encoder calls dark as light: a fixed pattern
quietly not matching its own specification. 1.5 fixed that on paper and still
failed against a rasteriser sampling at a pixel centre rather than a module
centre, because it leaves only 0.09 of a module of slack. **1 leaves 0.29**,
which survives any resolution a printer or a phone camera produces.

Putting the black in the CORE rather than the whole eye is what lets the ring
carry the brand: the 1:1:3:1:1 run a scanner hunts for before it has decoded
anything only needs the ring and the core to binarise dark, and `#b32b00`
flattens to 38% grey on a photocopier, nowhere near a threshold.

`scripts/qr-verify.mjs` rasterises this geometry from an independent
implementation of the same shapes and decodes it in colour, in greyscale and at
one bit, at both EC levels, at a 2-module quiet zone, and asserts every module
centre matches the matrix. It also asserts the SVG reaches the file with **two**
eye colours: a `finderCore` that silently fell back to the ring would decode,
pass every other test, and ship a code with no black on it at all.

Level H has no caller today. It stays because it is a property of the encoder
rather than of one design: a second set of tables and a second format-level
encoding, each with its own ways of being wrong, and the verifier round-trips
both on every run.

### The sheet

The PDF is **not** generated by a PDF library. `/r/[id]/print` is a print-stylesheet
page saved through the browser's own engine. Every JS PDF toolkit either cannot
shape Bangla conjuncts or needs a hand-subsetted font, and a document handed to a
government office with broken যুক্তাক্ষর is worse than none.

**The document carries its own margin, and `@page` is the fallback.** Chrome's
print dialog overrides an author `@page` margin whenever the reader picks one, so
at "Margins: None" a 15mm rule evaporated and the evidence document printed to
the very edge of the paper: inside the unprintable band on most office printers
and unreadable next to a staple. `.doc-page` holds 14mm of its own in print and
`@page` drops to 10mm. The two stack to roughly the 25mm the sheet used to have
when the dialog cooperated, and 14mm survives when it does not. What `@page`
still buys is the continuation pages: padding on a block only applies where the
block starts and ends, so page two of a long petition gets its top and bottom
margin from there and nowhere else.

**Chrome stamps the page URL into the footer of every sheet**, so a document
whose whole purpose is to be verifiable went out footed with `/r/<id>/print`:
noindex, a rendering of the record rather than the record. There is no API to
suppress that footer but there is one to change what it says, so `PrintButton`
`replaceState`s to the record's address for the duration of the print and puts
the entry back afterwards. Nothing navigates and nothing re-renders.

## Evidence

Every image is decoded and **re-encoded** rather than stored as received. That is
the security control, not the compression: it drops EXIF, ICC and XMP and destroys
any polyglot payload. Verified against a JPEG carrying GPS coordinates and a camera
model; both gone, capped at 1920px, 75% smaller.

MIME is sniffed from magic bytes. The declared header is attacker-controlled.

The bucket is **private**. No public URL exists; the app mints a signed URL per
request, so a path cannot be shared, hotlinked, indexed or scraped in bulk. TTL is
30 minutes rather than 5 because the page is ISR and a 5-minute signature would be
dead inside a cached render.

### Evidence never leaves the page

`components/EvidenceGallery.tsx` owns the shots and the lightbox; `EvidenceCard`
renders one card and reports a click upward. Each card used to be an
`<a href={signedUrl} target="_blank">`, so clicking a photograph left the site
and dropped the reader on the raw file in storage, where the browser's own image
view offers Save As, the URL bar holds a link that works for anyone it is pasted
to for the next half hour, and the complaint they were reading is gone. The
photograph is the evidence; it belongs on the page it is evidence for.

The wrapper exists because a card cannot step to the next photograph on its own.
Only images enter the lightbox and the index is over the images alone, or
stepping from photograph three would land on a blank frame where a PDF is.

Drag and the context menu are blocked on evidence images, and that is friction,
not a control. It removes every one-gesture way to walk off with a photograph
and nothing more: the file has to reach the reader's machine to be shown to
them, so devtools, the network tab and the screenshot key all still work. Say so
plainly rather than implying the images are protected.

Watermarking and the published SHA-256 are the honest answer to "stop people
copying our evidence". A copy cannot be prevented; provenance can be proved.

## Reporter contact

`lib/model/contact.ts`. The brief wanted the reporter to receive a copy and claim
their report, *and* the operator to answer lawful process. A plaintext column of
"people who reported the government" satisfies both and is a target list.

Stored twice, neither readable:

- `contact_hash`: HMAC-SHA256 under a pepper. Deterministic, so a claim can be
  checked by re-deriving; not reversible, so useless as a mailing list.
- `contact_sealed`: AES-256-GCM under a key held **outside** the database. Lawful
  process can be honoured one record at a time. A stolen dump cannot be.

Both secrets absent → contact is not stored and the submission still succeeds.

## Mail: two providers behind one `send()`

`lib/mail.ts` tries ZeptoMail first, falls back to Resend only if ZeptoMail
turns a send down, and normalises both into one result shape (`{ data: { id,
provider }, error }`) so every caller behaves identically regardless of which
provider actually sent a message. Neither provider knows about the other; the
fallback is entirely in this one function.

**Why two providers rather than one with a bigger plan.** Outreach volume
(office invitations, press pitches, the admin sign-in mail) exceeds either
provider's free ceiling in a single day, so both are wired up and `send()`
walks them in order.

**The two ceilings are not the same kind of limit, and the difference decides
what to do when a batch stalls.** Measured 2026-08-31, correcting an earlier
note in this file that called both "~100/day":

| Provider | Ceiling | Resets? |
|---|---|---|
| Resend | ~200/day | Yes, at 00:00 UTC |
| ZeptoMail | ~100 for the **whole trial** | **No.** Only Zoho's manual KYC review lifts it |

ZeptoMail's exhausted response is actively misleading: it returns `403` with
`SM_133 "Trial mail sending limit exceeded"` **and** `SMI_115 "Per day limit
exhausted"` together, so it reads as a daily cap that comes back tomorrow. It
does not. The proof it is the trial total rather than the daily counter: on
2026-08-31 the tracker recorded **zero** ZeptoMail sends, and ZeptoMail still
answered "per day limit exhausted" on the first call of that day. Treat
ZeptoMail as spent, not sleeping -- waiting for tomorrow buys back Resend's 200
and nothing else.

Two consequences worth knowing before debugging a stalled batch. First,
`send()` **discards ZeptoMail's error** when it falls back (`lib/mail.ts:159`),
so a run prints only Resend's 429 and ZeptoMail's real reason is invisible
without probing the API directly. Second, the Resend account holds **both
`somossha.me` and `pliho.com`**, so the ~200/day is shared: traffic on the
other domain silently eats this project's ceiling. That shared tenancy is also
a firewall problem in its own right, recorded under Decisions.

A third provider (Brevo, 300/day free) was discussed and is not wired in --
account creation needs a human, not an agent.

**Zoho declined the KYC review on 2026-08-31.** The submitted answer described
"one-time outreach emails inviting individual Upazila Nirbahi Officers", and
ZeptoMail is transactional-only; on that point Zoho is right, cold invitations
to 488 offices are not transactional. The resubmission withdraws the outreach
use case and describes only the four genuinely transactional flows (submission
receipt, right-of-reply notice, admin sign-in, moderation alert). This is an
architectural constraint, not paperwork: **ZeptoMail must never be the provider
that carries the outreach campaign**, even after the review clears.

**The tracker records which provider actually sent, never which was
configured.** An earlier version of `scripts/send-batch.mjs` guessed the
provider from which env var was set; fixed to read `res.data.provider` off
the real response, because guessing silently mislabels every row once
ZeptoMail is added and the guess stops being safe.

**The addressing pipeline, and the rule it runs on.** Every institutional
round starts from the institution's own published directory and never from a
pattern: the UNO round read each `district.gov.bd/pages/officers` page, the DC
round read the same pages for the জেলা প্রশাসক designation, and the MP round
could not scrape so it cross-checked `parliament.gov.bd` against the names
directory. The district-judge round (`scripts/dj-scan.mjs`) added a twist the
others did not need: the `<district>.judiciary.gov.bd` portals render their
email addresses through Cloudflare's `__cf_email__` obfuscation, a one-byte
XOR cipher in an HTML `data-cfemail` attribute, which appears to a scraper as
`[email protected]`. The scanner decodes it, scores every candidate for being
the court's own address rather than a legal-aid helpline or the generic
`support@judiciary.gov.bd` footer, and only then asks a human-shaped question:
is this the District and Sessions Judge's court? That step was kept as a
distinct script (`scripts/dj-reconcile.mjs`) which re-fetches each chosen
address's portal page, decodes the cipher again, and refuses to write the row
unless the exact address is literally on the page, recording that page as the
row's source. **NO ADDRESS IS EVER GUESSED** is enforced in code here, not in a
README: `dj-send.mjs` rejects any row whose source column is empty or whose
domain was never seen on a court portal, so a hypothetical address cannot make
it into `--send`. 64 districts were read; 17 published a court-level address;
47 are recorded as excluded rather than silently forgiven.

**The pourashava round (`scripts/ps-*.mjs`) is the same pipeline on a bigger,
messier universe.** `ps-catalog.mjs` builds a 130-portal universe from the
national directory by office type and district; `ps-scan.mjs` reads each
portal's `/pages/officers` and `/pages/office-heads` (plus the যোগাযোগ contact
page) and scores every candidate by designation: প্রশাসক/মেয়র 5, একটি
নির্বাহী office 4, a general contact address 3, and a junior officer 0 — so a
উপ-প্রশাসক or সহকারী engineer never passes. The scanner re-derives the two
Bangla bugs that cost hours the first time: JS `\b` is ASCII-only and never
matched প্রশাসক (so Bangla tokens are matched by phrase, with a negative
lookbehind for deputies), and the portals' `<wbr>` tags split an address into
DOM fragments (so tags are stripped to empty before email extraction).
Qualification cut-off is 3, same as the DC round. 87 of 130 qualified; the
sender's address allowlist (`gmail.com | yahoo.com | mopa.gov.bd | lgd.gov.bd`)
then rejected one scanned row on the typosquat domain `kmfhaque69@gtmail.com` —
unverifiable as the mayor's own mailbox, so 86 were actually written to.
`ps-backfill.mjs` re-probes the excluded 43's `/pages/officers/<slug>` profile
pages (the CMS puts the vcard block there for employees); it re-confirmed all
43: the links 404 or the officer card's ইমেইল field is literally `------`.

**Delivery state for a ZeptoMail round is observable through mail_inbound, not
the provider.** ZeptoMail's token is send-only, so neither `delivery-sweep.mjs`
(Resend-only) nor any API can ask about a PS letter's fate. But a ZeptoMail
failure comes back to ops@ on its own with a VERP return-path
`ops+<uuid>_vt1@bounce-zem.somossha.me`, where the uuid is the original
message-id token — and the round trackers store the full messageId
`<…>.m1.<uuid>.<hex>`, which carries that same uuid verbatim. `ps-sweep.mjs`
reads the inbound mail table, matches uuid→messageId for bounces and
sender-address→tracked-email for replies, and (with `--write`) stamps
`bouncedAt`/`repliedAt`. Read-only by default, because writing a bounce
re-opens a government office and that is a decision, not a report. This is the
first round with real bounce observability, and it makes the DC/MP/DJ rounds'
ZeptoMail rows sweepable the same way if they ever need it.

## Rate limiting

Buckets are keyed by an HMAC of the client address under a pepper that **rotates
daily**. The raw address never reaches the database and yesterday's key cannot be
recomputed. Fails **open**: a broken limiter must not lock out real reporters.

The same construction keys one-vote-per-report and one-signature-per-petition.
`adminLogin` (5/hour) is the same bucket shape guarding the admin sign-in
start, protecting the two real inboxes it mails from being bombed rather than
guarding a secret -- there is nothing to guess in that request. Fixed-window
buckets live in Postgres (`rl_hit`, migration 0005) and are cleared by
deleting the row directly when a legitimate operator trips their own limit
while debugging.

## Bilingual

Bengali keeps the clean URLs; English is prefixed. `proxy.ts` **rewrites** an
unprefixed path to the `bn` segment internally, so the Bengali URL never grows a
prefix and there is no extra round trip on the most common request. `/bn/*` 308s to
the unprefixed form so one page is not reachable at two addresses.

`en` is typed as `typeof bn`, so a missing key is a build error. Values are widened
to `string`: an `as const` there froze each Bengali value to a literal type and
demanded the English copy *be* the Bangla one.

That check proves keys exist, not that anyone translated them, a copy-paste that
duplicated a Bangla block into the English object type-checked while shipping a
half-Bangla page. Two scanners cover the gap: `npm run i18n` fails on Bengali
codepoints in English values, and `scripts/en-scan.mjs` fetches the live English
pages and flags rendered Bangla. The second catches what the first structurally
cannot: a component hardcoding Bangla in JSX, or printing the wrong side of a
`lang === 'bn' ? a : b`.

English does not print Bengali numerals or লক্ষ/কোটি. Those are a digit-grouping
system, not words, and an English reader who does not know it reads "1.2 crore" as
smaller than it is.

**Filing documents stay Bangla in both languages.** They are handed across a desk
to a Bangladeshi officer; an English one is less likely to be accepted, not more.

## Moderation: publish-then-verify

Reports publish immediately, with one exception. There is no general reviewer,
and a queue nobody staffs does not protect anyone; it guarantees the counter
reads zero forever.

Pre-publish review was not only about quality, though. It was the **editorial
diligence defence**: liability sits on the operator, and the no-names/no-faces
rules were enforced there. So the control moved rather than disappearing.

| Layer | Mechanism |
|---|---|
| Pre-publication | magic bytes, forced re-encode, EXIF stripped, rate limits |
| Names | `lib/model/names.ts` at submit. A probable personal name lands in `unverified` instead of publishing |
| Truth | corroborate / dispute |
| Harm | one-click flag with evidence, public |
| Enforcement | a `FOR EACH ROW` trigger pulls the report when a reason crosses its threshold |
| Review | `npm run flags` and `npm run held`, operator scripts. Uphold, dismiss, publish, or drop |
| Retention | `npm run flags -- --pulled`, the archive of everything currently down, grouped by kind |

### The one thing that does not publish immediately is a name

Added 2026-09-03, and it is the narrowest possible reading of "pre-publish
review" on purpose. A report whose text looks like it names a person is written
`state='unverified'`; everything else is public the moment it is inserted.

**It needed no migration.** `unverified` predates `0010`, every published
policy in `0011` already excludes it by listing
`('documented','corroborated','replied')` explicitly, `apply_flags` already
says "only lift the hide automatically — a report a human moved to
`unverified` stays there", and `/track` already had a `stateHeld` string and a
legend row. The whole held-report surface existed with nothing able to produce
the state.

**The gate fails closed, which is the opposite call from `writeSeverity()`.**
`state` is deliberately absent from anon's insert grant, so a held report has
to be written by the service role. If that client is unavailable the submit is
*refused* rather than published. Severity is best-effort because losing it
costs a ranking; losing this costs the operator the s.25 defence.

**Precision over recall, deliberately.** Every rule wants two pieces of
evidence — an honorific next to a word, a `নাম`/`name` declaration, or two
lexicon entries adjacent. A lone lexicon hit is noise in this corpus: সরকার is
the government, ইসলাম is a religion, রায় is a verdict, হক is an entitlement,
দাস is a servant, আলম is the world. `কর` and `লাল` are excluded outright. The
consequence is that one unadorned given name publishes, and the `names_person`
breaker at two flags is the second line rather than the first.

The rules are lists and adjacency only. No model, no network — `key-guard.mjs`
fails the build if an AI client appears under `lib/`, and this file lives there.

`npm run eval:names` holds the trade in place: 17 hold cases where any single
miss fails the run, and 20 pass cases built from the collisions above with a
budget of three. The cases are hand-written and no real report has been seen
yet, so the lists should be re-derived from actual narratives rather than
widened on intuition.

`npm run held` lists, reads, publishes, or drops. There is no `--publish-all`
and it cannot edit a citizen's words. A `--drop` requires a written reason, and
that reason goes into `review_note`, which anon can read — so it records the
rule that was applied, never the text that tripped it.

The reporter is told which of the two happened, and the held message states the
published-content rule without quoting the matched span. Telling someone
exactly which words tripped a detector turns the confirmation screen into an
oracle for getting a name past it.

### The breaker had no off switch until session 18

The circuit breaker could pull a report and nothing could put it back. `flags`
has carried an `upheld` column since 0010 and `apply_flags` has always counted
`coalesce(f.upheld, true)`, so the mechanism for reversing a bad flag was there
from the start; what was missing was any way to write to it. In practice that
meant the only lever anyone had over a published complaint was **volume**, which
is a brigading vector: `names_person` trips at two, so two browsers could pull a
report about the office they work for and nobody could undo it.

`npm run flags` is that write. It is a script and not a page for a reason that is
stronger here than for `npm run export` or `npm run notice`: this tool decides
whether a published accusation against a named public office stays visible. A web
console needs a login, a login can be phished or subpoenaed, and "whoever holds
the password can unpublish evidence of government misconduct, from anywhere" is
not a sentence this project can afford to make true.

**Dismissing recomputes on the same statement.** `apply_flags` fires on every
insert, update and delete of a flag and recalculates from scratch rather than
incrementing, so taking the last reason back under its threshold returns the
report to public view with no second command and nothing to remember. Verified
against the live database: one `names_person` flag left the report published, a
second hid it, dismissing one restored it, and deleting both left the state
exactly as found.

### Pulled is not deleted, and there is a tool that shows it

Nothing in this codebase deletes a report. No migration contains a delete against
`reports`, and the `on delete cascade` on evidence, corroborations, flags and
reply tokens can only fire if a report row is removed, which nothing does. When a
reason crosses its threshold the trigger sets `state = 'hidden'` and stops: the
narrative, the evidence files, the corroborations, the office's reply and every
flag with its timestamp all stay exactly where they were.

`/flagged` publishes the fact of every takedown, with the reason and the count,
and **deliberately omits the subject and the narrative**: republishing the text of
a report pulled for naming a person would defeat the takedown on the page
explaining it. That omission is enforced in the `hidden_reports` view, and it is
also what makes that page useless for the operator's job.

`npm run flags -- --pulled` is the operator's side of the same archive, grouped by
kind because that is what cross-matching reads along. Five reports about one
office, all pulled on `false_claim` inside a week, is the clearest signature there
is of an office organising its own takedowns, and it is invisible unless somebody
can read them side by side. `--kind <id>` narrows to one category. A report
carries one to six kinds and is listed under every one it claims, so the section
counts sum to more than the total: a takedown pattern is a pattern within ONE
kind, and tidying the arithmetic is how you would miss it.

It prints, per report, which reason tripped it and when (the `created_at` of the
flag that actually took a reason to its threshold, replayed in order, not an
approximation), what is still held with it, and the exact `--dismiss` commands
that would bring it back. **Pulled is a count, not a verdict**: `upheld` is null
on every flag until a human decides, so a report can be down without anyone
having looked at it.

**The tool prints counts against thresholds, not a verdict**, because the
thresholds are deliberately asymmetric and the reviewer needs to see which one
they are looking at. `names_person` and `shows_face` trip at 2 because they are
the operator's legal exposure and a wrong takedown is reversible. `false_claim`
needs 5, because a low bar there hands anyone with two browsers a delete button.
A dismissal of a `false_claim` flag is usually that second thing.

## The admin portal: xtx.somossha.me

Built session 21: traffic, report volume and outreach numbers, on a subdomain
of their own, for the two people running this.

**Deliberately read-only.** It has no path back into `reports` or `flags` --
no hide, no unhide, no edit. That stays on `npm run flags`, on purpose, for
the exact reason argued above: a web login that can unpublish an accusation
against a government office is a credential that can be phished, reused or
subpoenaed, and "whoever holds the password can take down evidence of
government misconduct, from anywhere" is not a sentence this project can
afford to make true. A dashboard that can only READ traffic and outreach
figures does not carry that exposure, so it gets to exist as a web page where
the moderation tool deliberately does not.

**No password. Two tokens, one inbox.** Signing in mails a link and a separate
approval link, both to `ops@somossha.me`. Neither is a decoy: BOTH must be
clicked within 30 minutes before either one
opens the dashboard, and whichever click lands second is the one that mints
the session, in whatever browser that click happens in. A session lasts 30
days, so this two-click check happens roughly monthly -- the "2FA once a
month" the founder asked for, not a once-off gate that a stolen session
cookie would then outlive indefinitely. Same token discipline as
`reply_tokens` (0019): 32 random bytes, base64url, only a SHA-256 ever
touches the database, `admin_challenges` and `admin_sessions` both have RLS
enabled with **no policy at all** and no grant to anon or authenticated, so
PostgREST cannot see either table and only the service-role client
(`lib/admin-auth.ts`) reaches them.

**Neither address is printed on the sign-in pages.** `login`, `verify/waiting`
and `verify/invalid` are all reachable by anyone, signed in or not -- there is
no token gate on any of them. An earlier draft named both real addresses in
the constructed-line diagram and in a caption line, which would have handed
an unauthenticated visitor exactly the two addresses worth phishing to reach
this dashboard. Both are labelled "A" and "B" instead, everywhere on those
three pages.

**Host routing lives in `proxy.ts`, not a second Vercel project.**
`xtx.somossha.me` and `somossha.me` are the same deployment; on the admin
host every path is rewritten under `/xtx` (its own root layout, no `[lang]`,
no i18n), and `/xtx/*` 404s outright on the public host so the admin tree is
unreachable through the citizen-facing domain even though the files ship in
the same build. The rewrite was layered onto the EXISTING language-routing
proxy, not a replacement of it -- a first draft blindly overwrote the file
and would have taken the whole site's bn/en routing out; caught before it
was ever committed.

**Hourly traffic is a bare counter, not a finer-grained visit log.** `visits`
(0020) buckets a hashed visitor by DAY, deliberately with no per-person
timestamp finer than that: adding one would let the dashboard reconstruct
when in the day a specific hashed visitor returned, which is more than a
day-level bucket was ever meant to reveal about any one reader. Hourly is
answered a different way: `hourly_hits` (0021) is a global counter with no
hash and no visitor identity **at all**, strictly less identifying than
`visits` already is. It answers "how much traffic, this hour", never "who".

**A pulled report now pages somebody.** `flagReport()` reads a report's
state before and after its own insert; if that insert is what tipped the
circuit breaker, it emails an alert with the report id, the reason, and the
exact `npm run flags` command to review it. Before this, `hidden` had no
timer and no page -- only `npm run flags` whenever somebody thought to run
it, so a coordinated two-IP pull (the threshold on `names_person` is 2,
deliberately low, see above) could sit invisible indefinitely. Awaited with
try/catch: a mail outage must not turn an already-recorded flag into an
error for the flagger, and an unawaited send would race a frozen serverless
function and might never leave the process.

**Every send is honest about failing.** Two separate bugs shipped and were
caught live in the same session: the sign-in action redirected to `?sent=1`
unconditionally, so a failed `admin_challenges` insert (migration not yet
applied) and, separately, both mail providers being out of daily quota, both
read as "Sent" with nothing having happened. `startChallenge()` now reports
failure unless the database write AND both emails actually left.

## Indexing

`app/robots.ts`, `app/sitemap.ts`, and `robots` in `app/[lang]/layout.tsx`.

`noindex, nofollow` sat site-wide through seventeen sessions and was the right
default the whole time: a half-built ledger of accusations about named public
offices is not a thing to hand a crawler. It is now per route rather than global.

What stays closed, and why each:

- **`/reply/[token]`** is the one that matters. Those URLs are bearer
  credentials that let the holder publish a reply in a government office's name.
  The page sets its own `noindex` and robots.txt disallows the prefix. A sitemap
  is the one file whose entire purpose is handing URLs to strangers, so it lists
  no reply link, ever.
- **`/data/`** 404s without the key, so this is tidiness, not protection. A
  crawler hammering it is pure bandwidth cost.
- **`/track`** is a lookup form with nothing to rank on, and the one endpoint
  that can confirm a given address filed a given complaint. Its `noindex` lives
  in a `layout.tsx` because the page is a client component and cannot export
  metadata.
- **The print routes** are duplicates of the pages they print.

robots.txt only prevents crawling; it does not prevent an index entry arriving
from an external link. That is why each of these carries a `noindex` meta as
well, rather than relying on the disallow alone.

| Transparency | `/flagged`, the public record of removals |

**Asymmetric thresholds** (`public.flag_threshold`, mirrored in `lib/flags.ts` for
the UI only; the database is the enforcer): `names_person` and `shows_face` at 2,
`abusive` at 3, `false_claim` and `duplicate` at 5, `other` at 6. The legal-exposure
reasons trip lowest because being wrong there costs a reversible takedown, while a
low bar on `false_claim` would hand anyone with two devices a delete button for
reports about their own office. `false_claim` additionally requires a written note,
enforced by a table CHECK.

The trigger **recomputes** rather than increments, so a withdrawn flag cannot
strand a report on a count that no longer exists. Verified: dropping below the
threshold restores the report and it starts counting again.

### Two views that must run as owner

`flag_counts` aggregates `count(distinct flagger_hash)`, and anon deliberately has
no column grant on `flagger_hash`. `hidden_reports` reads rows whose state the anon
SELECT policy excludes. Both were written `security_invoker` and both silently
failed: the first 401'd for everyone, the second returned an empty list forever,
which meant the one view whose entire job is listing hidden reports could not see
them.

Both now run as the owner, which makes **the view itself the access control**. That
is only safe because of what they omit: `flag_counts` emits counts and never the
hash, and `hidden_reports` carries no subject and no narrative. Republishing the
text of a report pulled for naming a person would defeat the takedown on the very
page that explains it.

## Copy discouragement

`components/CopyGuard.tsx`. Selection suppressed, context menu and copy/cut
blocked, image drag blocked, Ctrl/Cmd+C/X/A/S intercepted.

**It is friction, not a control**, and it is documented that way so nobody later
mistakes it for a security boundary. View Source, curl, reader mode or a phone
camera defeat it in seconds. The real protections are provenance: evidence
watermarks, the published SHA-256 of the served bytes, the QR trail, and a private
bucket with per-request signed URLs.

Three exemptions, all load-bearing:

- **Form fields stay selectable.** Blocking copy in a textarea would stop a
  reporter drafting elsewhere and pasting in, or copying their own report id off
  the confirmation screen.
- **`/print` is exempt entirely**, and printing is never blocked anywhere, because
  the evidence PDF is produced by the browser's print engine.
- Suppression is CSS, not a cancelled `selectstart`, so screen readers are
  unaffected: they do not use the selection API.

## Mobile responsive

`app/globals.css` sets `overflow-x: hidden` on `html` and `body` so no element can
create a horizontal scrollbar. The viewport export in layout.tsx sets
`device-width`, `initialScale: 1`, `maximumScale: 5`.

Below `sm`, the dropdown under "রিপোর্ট করুন" (`MobileReportMenu.tsx`) **is** the
nav: five tiles from `lib/nav.ts` plus a direct "নতুন রিপোর্ট শুরু করুন" link,
sliding down over a blurred backdrop, closing on outside click, Escape or
navigation. An odd fifth tile spans both columns rather than leaving a gap.

There was also a horizontal-scroll strip under the masthead. It is gone: every
link it carried is in the dropdown, so it was showing the same five twice on one
screen, and removing it gives the header back a row.

Long lists wrap instead of stacking. The category kinds on the front page are
chips below `sm` and a plain stacked list above it, because a phone column is full
width and a desktop column is a quarter of one.

## Escalation

`lib/registry/offices.ts` encodes who you go to when an office fails you:

```
ইউপি সদস্য › ইউপি চেয়ারম্যান › ইউএনও › জেলা প্রশাসক › বিভাগীয় কমিশনার › জনপ্রশাসন মন্ত্রণালয়
থানা › পুলিশ সুপার › রেঞ্জ ডিআইজি › আইজিপি › জননিরাপত্তা বিভাগ
```

A petition's addressee is **derived server-side** from this table, never taken from
the form: one aimed at an authority with no jurisdiction burns the single attempt
most people make.

A petition raised from a report **inherits** its reporter and everyone who
corroborated. Counted, never merged: `signatures` splits into `inherited_support`
and `direct_signatures` and the page shows both, because a single opaque total
would be unauditable. Only published reports lend support, or the join would leak
that a held report exists.

## Security model

Verified live against the deployed anon key. Full detail in `SECURITY.md`.

| Attempt | Result |
|---|---|
| `select=*` on reports | 401 (column grants, not table grants) |
| read `contact_hash` / `contact_sealed` | 401 |
| read evidence `path` (a storage capability) | 401 |
| read `voter_hash` / `signer_hash` | 401 |
| insert pre-reviewed / pre-ranked / pre-endorsed | 401 |
| create petition already `submitted` | 401 |
| held or flag-hidden report | invisible |
| set `state='hidden'` on insert (pre-empt the breaker) | 401 |
| set `upheld` on a flag, or update/delete one | 401 |
| `flagger_hash` / `hidden_reports.subject` | 401 / column absent |
| unsigned storage URL | 400 |
| second vote from the same voter | 409 |
| legacy Supabase JWT (pre-rotation) | 401, disabled |
| update or delete anything, as anon | 401 |
| `PATCH` a view (`ranked_reports`) | 401, permission denied for view |
| storage bucket listing, as anon | empty (RLS on `storage.objects`) |

Re-verified 2026-08-27, all of the above still holding.

**One known gap, by design rather than oversight.** Filing runs through a server
action that uses the ANON key, so the anon role holds an `insert` grant on
`reports`. A request posted straight at the REST endpoint therefore skips the
Zod schema and the rate limiter. The database still enforces the state, the
40-character narrative, a category and a counted unit, so the blast radius is
junk rather than tampering, and the flag circuit breaker still applies. Closing
it means moving the insert to the service-role client and revoking the grant,
which changes the publish-then-verify shape documented below. Not done; a
deliberate open item, not a forgotten one.

## Rates and denominators

The most dangerous number on this site is a percentage.

`outcome` (paid / refused / pending / na) answered what happened to the DEMAND.
It could not answer whether the citizen ended up with the service, so the two
were split into orthogonal columns in `0014`:

```
                | nothing | runaround | refused | money | other
  received      |  CLEAN  |           |    *    |       |
  pending       |         |           |         |       |
  denied        |         |           |         |       |
  abandoned     |         |           |         |       |
```

`CLEAN` is "served, at the printed fee, in one visit, having handed nothing to
anybody". The starred cell answers the question ghush.site raises and cannot
settle: does refusing actually work.

**The denominator was the real problem.** A share computed over `reports` is a
share of a complaint box. Nobody files a complaint when the trade licence takes
an hour at the printed fee, so that share runs near 100% and describes nothing
about Bangladesh. Both benchmarks this project will be measured against choose
their denominator deliberately and neither uses complainants:

- **SDG 16.5.1** is the proportion among persons who had at least one CONTACT
  with a public official.
- **TIB's national household survey** reports among households that SOUGHT A
  SERVICE: 81.6% met corruption in at least one sector, 63.6% were forced to pay.

`service_logs` is our version. It is a separate table, not a flag on `reports`,
because `reports` requires a counted unit, a category and a 40-character
narrative, and because a visit that went fine must not inherit the flag,
severity and petition machinery attached to an accusation. `service_ledger`
unions the two and is the denominator.

It is still self-selected. It widens the pool from complainants to volunteers,
not to the population, and three rules in `components/ServiceOutcomes.tsx` exist
to stop it being read as more than that:

1. The N renders beside every percentage, not under a heading where a screenshot
   can crop it off.
2. `denominatorNote` prints in full and names TIB's figures, so the reader can
   see what a population rate looks like next to ours.
3. Below `MIN_FOR_RATE` (20) no percentage is drawn at all. The counts still are.

`lib/model/service.ts` has no function that returns a bare percentage. `rate()`
returns `{ n, of, pct }` so a caller cannot render a share without holding its
denominator.

**Causes overlap.** `categories` is multi-select 1..6, so `denial_by_cause`
counts a report under every cause it names and the rows do NOT sum to the total.
Every row carries `total_not_received` for that reason: a component holding the
correct denominator cannot accidentally draw a pie.

## The Citizen's Charter gap

Every public office in Bangladesh is required to display a সিটিজেন চার্টার
naming, per service, the official fee and the official number of days.
`official_fee` already captured the money half and `taka_lost` is the money gap.
`charter_days` captures the time half, so `days_counted - charter_days` is the
time gap: "promised ৭ দিন, took ৪৫".

Reporter-stated, exactly like `official_fee`. There is no machine-readable
charter registry to join against, and a dropdown built from guesses is worse
than the citizen's own reading of the board on the wall.

`charter_gap` groups by office and carries a separate N for each half, because a
 reporter may know the printed fee without knowing the promised days. **An office
absent from that view is UNMEASURED, never compliant.** `dayGap()` returns null
rather than 0 for the same reason: collapsing the two would make the offices
nobody has checked look like the ones that kept their word.

## Keeping the fee pages honest

The `/fee/[service]` pages cite an exact government page and the date it was
read, and the registry's rule (rule F2 in `lib/registry/charter.ts`) is that a
fee is never a memory, a blog or a news link. But a cited page goes stale the
moment the authority edits it, and nothing re-checks. `scripts/watch-sources.mjs`
(`npm run watch:sources`) is that re-check: it re-fetches every `SERVICES[].source.url`,
fingerprints each page's PDF/notice links and date-like strings, and diffs
against `outreach/source-watch.json`. A difference means the authority updated
its own page — the exact moment "auto re-update" has to happen — and the printed
retrieval dates stop claiming to be true by assuming it. The signature is
content-based so an a2i template change (a new nav item, a version stamp) does
not trip it; only links and dates moved do. The first run takes a baseline
(`NEW`, recorded), later runs report only `CHANGED` or `FAILED`; `--only-changed`
prints the deviations alone for a cron or a hand check. Some `.gov.bd` hosts
reject Node's `fetch` (undici) with an empty reply, so the fetcher falls back to
`curl`, which is what every scrape round already used.

## The evidence watermark needs a font, and the runtime has none

`lib/evidence.ts` builds the mark as an SVG `<text>` and composites it with
sharp. sharp carries its own fontconfig, pango, harfbuzz and freetype, so the
call succeeds and returns an image on any platform. What it does not carry is a
font FILE, and **Vercel's serverless runtime has none either**. Every glyph fell
back to `.notdef`, so the burned-in provenance mark was a row of tofu boxes on
everything uploaded through production for six sessions, while every check that
was being run reported success. The images already stored cannot be repaired:
only the processed copy is kept, by design.

Three things changed, and each one closes a different half of the failure:

1. **A font ships with the code.** `assets/fonts/NotoSans-ascii.ttf`, Noto Sans
   subset to printable ASCII, 15 KB. `next.config.ts` force-includes it through
   `outputFileTracingIncludes`, because nothing imports it and the tracer cannot
   see a file that is only ever read by a native library.
2. **fontconfig is pointed at it at first use**, by writing a `fonts.conf` into
   the temp directory with the absolute path baked in. It has to be written at
   runtime: `<dir>` takes an absolute path, and the absolute path is not known at
   build time. Note that `lib/evidence.ts` exports a function called `process()`,
   which shadows the global inside the module, so `cwd` and `env` are imported
   from `node:process` rather than reached for.
3. **The renderer is checked on the pixels, not on the file.** `watermarkAvailable()`
   draws an `i` and an `m` and compares how much ink each leaves. Every `.notdef`
   box is the same box, so under tofu the two are within a hair of each other,
   while a real font draws an `m` several times heavier. If the check fails the
   mark is SKIPPED rather than burned in: a bar of boxes looks like provenance
   from across the room and carries none, and a reader who trusts it is worse off
   than one who sees nothing and falls back to the published SHA-256.

`npm run verify` does not cover this, because macOS pango uses CoreText and
ignores fontconfig entirely: locally the mark renders whether or not the bundled
font is present. `node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/watermark-verify.mjs`
draws a sample to `/tmp` for eyeballing, and the cold-start self-check is what
speaks on the runtime that actually serves.

**The only convincing proof is the pixels of an image that went through Vercel,**
and `scripts/evidence-check.mjs` is how that is checked. It downloads the newest
processed image from the private `evidence` bucket, crops the mark box with the
same geometry `lib/evidence.ts` uses, and compares its column-ink profile against
a reference rendered here with the bundled Noto Sans. Tofu and real text are
told apart the same way the self-check does: every `.notdef` box is the same box,
so a tofu mark has a near-uniform, near-saturated column profile, while real
glyphs spread their ink. Reported against the pre-fix `c861c4` image the stored
mark read `inkRatio≈0.99` with a low spread, versus `≈0.89` and a visibly wider
spread for the local reference; run it again after any upload through the live
site and the two should sit within reach of each other. Callers pass nothing to
inspect the newest image, or a report id to inspect one specifically.

## Upazilas: the level below the district

The district became a closed registry early, because free text split one place
into four spellings and made every aggregate over it fiction. Upazila stayed free
text for one reason only: there was no vetted list in the repo. That gap was
carried in the schema comment for six sessions, and it meant "Sarail", "sarail"
and "সরাইল" were three places.

`lib/registry/upazilas.ts` closes it: 494 upazilas with both scripts, plus the 15
thana election offices of Dhaka, which no upazila list contains and without which
a complaint from Dhanmondi had nowhere to land. Ids are `district-name`, because
Sadar, Kotwali and Nawabganj each occur in several districts.

**Where the names did NOT come from.** The Election Commission's own list of 514
upazila and thana offices is the natural source and is unusable as one: the
published PDF has been through a global find-and-replace of "th" with "Thana", so
it reads SalThanaa for Saltha, PaThanaorghata for Patharghata and JhalokaThanai
for Jhalokathi. Its two-column table also does not survive text extraction in
row order. It is a good census of which offices exist and a bad source for what
they are called, so it was used to confirm the metropolitan thanas and for
nothing else.

Both schemas refuse an upazila that does not belong to the submitted district,
and both do it in Zod rather than trusting the form, because the form is not the
only way in. Rows filed before the registry keep their free text and still
render: `upazilaLabel()` falls back to the stored string, so history is not
blanked to make new data tidy.

**Upazila and thana are two fields on the form, and one column in the table.**
They were one combined list, and that list asserted a hierarchy that does not
exist: Savar and Dhanmondi appeared in the same column as though a thana were
something inside an upazila. They are peers, the rural and the metropolitan name
for the same administrative tier, and a place is one or the other, never both.

So `WherePicker` renders two dropdowns, upazila first, thana second and optional.
Choosing in either clears the other, because there is exactly one place being
named. Only one hidden `upazila` field is submitted, so the column, the Zod
refinement, the aggregates and every stored row are untouched: **no migration.**

The thana field is rendered only where thanas exist, which today is Dhaka alone
(5 upazilas, 15 thanas). Sixty-three districts do not get an empty control to
wonder about, and the day another metropolitan list is entered the field appears
there by itself.

## Liquid glass

Four layers, in `app/globals.css`, and all four are load-bearing: a blurred and
saturated backdrop, a translucent tint so text keeps contrast, a hairline border,
and a specular sheen (`.glass-sheen`) along the top edge.

**The bar is locked to the top, and one CSS keyword decides whether it is.**
`overflow-x: hidden` on `html` or `body` turns the element into a scroll
container, and a scroll container ends every `position: sticky` inside it, so the
header scrolled away with the page for as long as the mobile overflow fix said
`hidden`. It says `clip` now, which cuts the same horizontal overflow without
becoming a scroll container. The rejected alternative was keeping `hidden` and
making the header `fixed`, which buys a body offset that has to be kept in sync
with the bar's height at every breakpoint.

`.glass` is for surfaces over the page. `.glass-soft` is for panels inside it,
and it is deliberately different: on a white ground a white border is invisible
and a translucent fill has nothing to blur, so the panel dissolves. Its edge is
inked rather than lit and its fill is a faint warm gradient.

**Never animate a transform on an element carrying `backdrop-filter`.** Chrome
re-samples the backdrop every frame, and re-sampling a surface that is
simultaneously being scaled produces subpixel drift. That is what made the report
overlay appear to shake. Three rules fix it, all in `components/ReportPeek.tsx`:

1. The entry animation lives on an OUTER wrapper with no filter of its own, so
   the filtered surface is never transformed.
2. The animation moves and fades. No scale.
3. **The blur is not applied until the animation is over.** Rules 1 and 2 were
   not enough, and the reason is worth writing down: Chrome re-samples a
   filtered surface against a MOVING ANCESTOR even when the filtered element
   itself never moves. So the panel wears `.glass-still` for the first 340ms and
   `.glass` after that. `.glass-still` is the same card with an opaque fill and
   no filter, so the swap is invisible; nothing is filtered while anything is in
   motion, so there is nothing to re-sample.

   The swap is driven by a timer, not `onAnimationEnd`. `prefers-reduced-motion`
   cancels the animation, and that event would then never fire, leaving the
   panel permanently unglassed.

The live badge in `LiveFeed` also stops its `animate-ping` while the peek is
open, for the same reason: a loop running behind glass forces the blur to
repaint forever, which reads as a shimmer.

### CSS layers are not optional here

Tailwind v4 emits utilities inside `@layer utilities`, and **unlayered CSS beats
layered CSS regardless of selector specificity**. An unlayered
`h2 { font-size: ... }` therefore overrides every `text-sm` and `text-2xl` in the
codebase. That happened the first time the type scale was added: every small-caps
section heading on the site rendered at display size. Element rules live in
`@layer base`, component classes in `@layer components`.

## The peek: facts and proof side by side

The panel answers a reader's two first questions at once, which are "how much
did this cost" and "is there anything backing it up". Those are the two columns.
The gallery used to sit below the narrative, which buried the second question
under a screen of text, and a lone figure tile next to a chip row was what made
the whole modal read as unorganised. One row, two bordered panels, one padding
scale.

Below `sm` it collapses to a single column: two columns of about 150px each
would be worse than either arrangement.

### The panel is top-anchored, and it is not decoration

On desktop the panel sits at `sm:items-start` with a `6vh` offset, not centred.
A centred panel answers every height change by moving half of it upward, and
this panel grows twice after it opens: the narrative arrives from one fetch and
the photographs from another. Centred, the title slid under the reader's eye
twice while they were trying to read it, which is what "the card is shaking"
actually described. Anchored, it only ever grows downward.

The second half of the same fix is that **the evidence column is claimed on the
first frame**. `hasEvidence` is already on the feed row, so the panel knows there
are photographs the moment it opens and does not wait for a signed URL to find
out; a pulse holds the exact shape the photograph will take. Without it the
panel drew one column wide and then a second column landed a second later and
shoved everything sideways. The tile keeps the pulse until `onLoad` fires and
fades the image in, because the src is a per-request signed URL and there is
always a round trip before the first pixel. A blank white rectangle for the
length of that round trip reads as a broken image.

**A photograph opens in a lightbox, not below the panel.** Sending the reader to
`/r/[id]` to look at an image loses them at the click, for exactly the same
reason the complaint itself opens over the front page rather than on its own
route. `components/Lightbox.tsx` gives it full size, arrow and swipe navigation,
a keyboard-driven index, an `n / total` counter and a thumbnail strip.

It renders through a **portal into `document.body`**, and that is load-bearing.
`position: fixed` resolves against the viewport only while no ancestor carries a
transform, filter or backdrop-filter. The peek panel has all three, so a
lightbox rendered in place would be positioned against the panel and clipped by
its scroll container, which is the "image appears below" behaviour it replaces.

Its Escape handler runs in the **capture phase** and stops the event, so closing
a photograph never also closes the panel underneath and loses the reader's place
in a long complaint. It does not touch `body.overflow` either: the panel already
locked it, and two components racing to restore it leaves the page unscrollable.

**One brand-edged block, not two white cards.** Two cards on a light glass panel
was three nested boxes deep and still could not fill itself: a single photograph
in a fixed half-column leaves the rest of that column empty however the tiles
are sized. The chrome came off, the block took the brand edge, and a brand
hairline does the dividing that two borders were doing.

**The column was empty because it held nothing.** It carried a chip and a single
figure, which is why the space kept reading as wrong however the layout was
rearranged: empty space cannot be designed away, only filled. It now carries the
facts a reader checks before believing any of it, the office, the full location
and the date, the same set the report page leads with.

The dead space was then fixed at its cause rather than trimmed. **The tile grid
follows the photograph count** (2 go side by side, 3+ tile as squares), and **a
single photograph stretches to the row height instead of holding a ratio.**

That last part is the one that actually settles it. Whichever column is taller
drives the row, so any fixed ratio on the other one leaves a gap beneath it, and
chasing that with a different ratio just moves the gap to the opposite side.
Letting the lone photograph fill whatever height it is given ends the see-saw.

Both the thumbnails and the expanded image bypass Next's image optimiser
(`unoptimized`, and a plain `<img>` for the large one). The `src` is a signed
URL that expires within the hour, so the optimiser would cache a link that is
dead by the time the next reader arrives and then serve a broken image to
everyone.

### Every approved file, not only the photographs with thumbnails

The panel used to reduce its evidence to `kind === 'image' && thumb`, and that
one filter dropped two classes of approved file without saying so.

`evidence_kind` is an enum of `image | document` (migration `0006`), so **no PDF
has ever been rendered in the peek**. A reporter could upload the receipt that
proves the whole complaint, have it approved, and find the panel showing nothing.
The complaint page at `/r/[id]` rendered it correctly the entire time, which is
why this survived: the two surfaces disagreed and only one of them was looked at.

The second was quieter. A photograph whose thumbnail was never generated comes
back with a valid `url` and a null `thumb`, and `&& thumb` discarded it as though
it did not exist.

So the split happens at the render, not at the fetch. `images` takes anything of
kind `image` with either source and falls back to the full copy when the
thumbnail is missing; `docs` takes the rest and gets a row that opens in its own
tab, the same treatment `EvidenceCard` already gave it. The lightbox is indexed
over `images` alone, because a PDF has no frame to step onto.

For a site whose entire claim is "here is the proof", silently not showing the
proof is the most expensive class of bug available, and it was invisible because
the failure looked exactly like a report that had no evidence.

### Three waits in series, removed

Opening a report was slow for three independent reasons, and fixing one without
the others would have moved nothing a reader could feel.

**One signing call, not two per file.** `evidenceFor()` awaited the full URL and
then the thumbnail inside a per-row async map. Four photographs meant eight
serial round trips to storage before the browser could request a single pixel. It
is now one `createSignedUrls()` over every path on the report, full copies and
thumbnails together, matched back by path because the order of the answer is not
promised. This is the same shape `evidenceThumbs()` already used for the feed;
the per-row version predated it and was never revisited.

**The fetch starts before the panel exists.** `prefetchEvidence()` in
`ReportPeek.tsx` holds a promise per report, and the feed card calls it on
approach. The panel subscribes to that promise instead of starting one, so the
signing round trip and the image download stop running back to back after the
reader has already committed to looking. Entries expire at 20 minutes, inside the
30 minute signature, or a reader who leaves a tab open would reopen a card onto
dead URLs. A rejected fetch is deliberately not cached: one bad round trip would
otherwise leave a report pictureless for the life of the tab.

**The first tile is eager.** It sat behind `next/image`'s default lazy loading,
which costs an intersection-observer tick on a panel that is already on screen.
It carries `priority` and `fetchPriority="high"`; the rest stay lazy.

## Square corners, and the one exception

Every surface on the site has a hard corner: cards, panels, chips, badges,
buttons, inputs, tiles, the peek, the lightbox, the dropdowns, the meters. 173
`rounded-*` classes came out across 34 files.

This is not a taste preference, it is the same argument as the spine. A rounded
surface with a soft shadow is the visual grammar of a product tile, and this site
publishes filed complaints against government offices. It should read like a
document, and the previous state was not even consistently rounded: a chip was a
pill in the feed and a pill again in the peek while the card holding both had a
different radius on one side.

**What stays round is what is a circle rather than a corner:** the radio rings
and their dots on `/report` and `/served`, where a square control reads as a
checkbox and changes what it promises; the live-count ping and its dot; the
outcome dot inside `ResultChip`; and `.glass-bloom`, a 48px-blurred colour blob
with no visible edge at all. `.doc-frame` keeps a 1.5mm radius on the printed
PDF's border, which is print-only and was left alone.

A mechanical sweep over class strings is worth one warning: the pass that removed
these also collapsed the leading indentation of every line it rewrote, because
the same regex that squeezed doubled spaces inside a class list squeezed the
indent in front of it. It was repaired by matching each damaged line back to its
`HEAD` original. If this is ever repeated, anchor the substitution inside the
quoted class string.

## Evidence integrity, and where the hash goes

The sha256 used to be printed across the face of every evidence card, which put
32 characters of hexadecimal where the caption belongs and made a page of
photographs look like a debugging view.

It is a verification tool for the rare reader checking a circulating copy, so it
now lives behind a disclosure in `components/EvidenceCard.tsx`: still complete,
still copyable, not shouted at everybody else. The watermark burned into the
pixels already carries provenance for every other reader, which is what that
control is actually for.

## AI, and the boundary it is held to

The decision that shaped everything else: **the free tier trains on what you send
it.** Google's pricing page says so for every free-tier model, in a row headed
"Content used to improve our products: Yes". There is no paid tier here, by
instruction, so the boundary could not be "use the private tier for sensitive
work". It had to be a boundary on *data*.

| | Public documents | Anything a citizen submitted |
|---|---|---|
| Examples | ministry PDFs, EC lists, citizen charters, the office registry's own names | complaint narratives, evidence photographs, contact details |
| Runs from | `scripts/`, by hand | nowhere, today |
| Key | `GEMINI_KEY_PUBLIC_DOCS_ONLY` | never this one |

A ministry's own PDF is already public and training on it costs nobody anything.
One line a reporter wrote about an official who took money from them is precisely
what `/privacy` makes a promise about, and sending it to a tier that trains on it
would make that page false. Runtime AI over citizen text needs a model we host
ourselves; Gemma 4 has open weights and is the intended path, and until it is
actually hosted the honest state is *not built*.

**The boundary is enforced, not remembered.** `scripts/key-guard.mjs` fails the
build if `GEMINI_KEY_PUBLIC_DOCS_ONLY` or `scripts/ai.mjs` appears anywhere under
`app/`, `lib/` or `components/`, and it runs inside `npm run verify`. This is the
same instinct as the overcharge rule living in both Zod and Postgres, and as
`i18n-check.mjs` scanning for Bangla codepoints in English values: a rule that
must not break gets a second enforcement that does not depend on anyone
remembering it. The failure it guards against is not malice, it is a future
session adding a "summarise this complaint" button without reading this file.

**Documents are converted before the model sees them.** anydoc is pure Rust,
runs locally, opens no socket and does no OCR. A page as text and tables costs a
fraction of the same page as an image, and a rerun feeds the model byte-identical
input, which is what makes an extraction reproducible. A scanned PDF fails with
`NeedsOcr` and the run **stops** rather than falling back to hosted OCR, because
that fallback would ship the file to a third party to save a step.

**Model ids are pinned.** Never `gemini-flash-latest`. Google repoints aliases
without notice, which would change extraction behaviour with no deploy and no
commit to point at. Measured on 2026-08-27: `gemini-3.7-flash` is the first
choice and returns 503 under load, `gemini-3.5-flash` is the pinned fallback and
answers in ~15s, and `gemini-2.5-flash` / `-lite` return **404, not served to
this project**. They were in an earlier draft of this file on the strength of
recall alone, and the live check is the only reason they are not still there.

**Free-tier capacity is a design input, not an incident.** The first office audit
lost all five batches to 503, printed "0 issues" and exited 0, which is
indistinguishable from a clean audit. `ai.mjs` now carries a per-run circuit
breaker (a model that has failed is struck off, so later batches do not each pay
three minutes rediscovering it), and any run with a failed batch prints *this is
not a complete audit* and exits non-zero.

**The verifier comes before the model.** `search-eval.mjs` is 51 queries a
citizen would really type, including romanised Bangla (`dudok` → ACC, `namjari` →
land office), and the office each one means. No model, no network, no key.
Baseline **44/51, 86.3%**. Only then does `alias-fix.mjs` let a model do one
narrow job, propose alias strings, with every candidate accepted only if it
fixes its own query and breaks none of the other 50. It mirrors production's
`rank()` to test candidates, and `checkMirror()` refuses to certify anything
until that mirror agrees with the real `searchOffices()` on every golden case.
That guard immediately caught its own `norm()` missing production's punctuation
substitution, before it could bless a single alias.

**Nothing extracted reaches `lib/registry/` automatically.** Every run writes
JSON to `out/ai/` for a human to check against the source document. A registry
that a model can write to unattended is a registry nobody can cite.

## Every kind of wrongdoing is a page

The taxonomy is 43 kinds across 8 branches, and for ten sessions it was a list
that went nowhere: the longest list on the site and the only one a reader could
not act on. Someone who recognised what had happened to them had no route from
the word to the complaints filed under it.

`/c/<id>` is that route. Three decisions inside it:

**The registry id, not a slug and not a query string.** `/c/ghush` is stable and
citable no matter how the front page is laid out, and it prerenders: all 43 in
both languages, 86 static pages, because the set is a compile-time constant.

**An unknown id is a 404, never an empty list.** A filtered page that renders
"no complaints" for a kind that does not exist tells the reader that nothing has
happened, when what happened is that they mistyped. This is the same rule the
peek broke with its evidence filter: a missing thing must never look identical
to an absent thing.

**`contains`, not equality.** `categories` is a `text[]` and most reports carry
two or three. `fetchReportsInCategory` uses `.contains('categories', [id])`; an
`eq` filter would have matched only the single-kind rows and been wrong in a way
that produces plausible-looking output.

The Bangla `hint` field prints on the Bangla page only. There is no English
`hint`, and putting untranslated source copy under an English heading is worse
than leaving the line out. Same rule as everywhere else here: English is its own
copy, never a translation.

## The taxonomy lives in the footer

It was a section at the bottom of the front page, which meant 43 ways into the
site existed on exactly one page, the one page that already carries fourteen
other things. As `components/KindDirectory.tsx` in the layout it is in the
footer of every page: all 43 category pages, every complaint, every form. That
is where a reader is most likely to want a different kind than the one in front
of them.

**Chips, not columns of stacked text.** The branches hold between two and ten
kinds, so a column per branch leaves তথ্য ও স্বচ্ছতা as a two-line stub beside a
ten-line সেবা ও ঘুষ. The only way to level that row is to truncate, and the
front page did exactly that: six per branch, which was harmless while the list
was decoration and wrong the moment it became navigation, because four of the
ten service kinds then had no link anywhere. Chips wrap. A branch is as wide as
the row and as tall as it needs to be, all 43 fit, and the count underneath
finally describes what is on the screen.

**A border, not a hover underline.** Every one of these is a link, and a
bordered box is a target a thumb can hit before the pointer arrives. A rule
drawn under one item at a time, in a list this long, reads as an error state.

**The sections are packed into columns, and a grid of aligned rows was tried and
reverted.** The grid's argument was that a heading partway down a column reads as
a continuation of the list above it, so every heading should sit on the baseline
of its neighbours. It is wrong about how these are read: a heading is ink and
semibold above a run of muted links, and that contrast is what separates two
sections, not their altitude. Nobody scans a footer along a row. What the grid
costs is a row as tall as its tallest section, so a ten-item group beside a
two-item one leaves a hole under the short one, and ten sections of very
different lengths make several. The packer in `SiteFooter.tsx` partitions them
into contiguous runs by binary search on the tallest column, which is why adding
a forty-fourth kind rebalances the footer with nobody deciding anything.

## The report form is six steps, and every step stays mounted

> **Superseded since session 29.** The form is now **one page of eleven required
> questions in labelled `<section>`s**, optional fields behind closed `<details>`
> that keep their children in the DOM so one `FormData` still collects
> everything. The constraints below are why the current page still works — most
> of all the `noValidate` rule, which survives because `categories` and
> `officeId` leave in hidden inputs that browsers exempt from constraint
> validation. The current shape is described in "The one-page form and the
> two-minute record" at the end of this file.

The form asked twenty-odd questions in one column, roughly six screens tall, and
admitted it: a panel halfway down read "choose a kind above and the figure boxes
will appear here", which is a form apologising for being too long to see. It
gave no indication of how much was left.

Six steps now, with a rail: kind, office and place, what happened, the figures,
evidence, submit.

**Panels are hidden, never unmounted.** `hidden` on the container, so
`new FormData(form)` still collects the whole report from the last step.
Unmounting would have meant lifting every field into React state and rewriting
the server action's contract in order to change a layout. The form is the most
load-bearing surface on the site; a layout change must not reach the action.

**Which is why the form carries `noValidate`.** `subject`, `narrative` and
`occurredOn` are `required` and sit inside a `display:none` panel by the time
submit is pressed. A browser refuses to submit a form holding an invalid control
it cannot focus, and it does so silently, with no error visible anywhere. So
constraint validation runs per step on the way out of it, where the field is on
screen and `reportValidity()` can point at it, and the action's Zod schema stays
the authority it already was. Client validation here is a courtesy; the server
schema is the contract.

**A rejected submission lands on the step holding the first error.** `STEP_FIELDS`
maps the action's error keys to step indices. "Please fix the errors" while the
offending field is two steps away is a failure with no way to act on it.

It is adjusted **during render**, against the last result seen, not in an
effect. An effect paints the final step and then jumps, and
`react-hooks/set-state-in-effect` rejects it outright. This is React's own
pattern for deriving state from a changed input.

**Step one will not release you without a category**, which deletes the dead
zone the apologetic panel existed to cover.

**The rail fits a phone.** Six Bangla labels do not go on one line at 320px, so
labels appear from `md` up; below that the dots shrink and the step is named in
a line of text underneath, `ধাপ ৩ / ৬ · ঘটনা`. Re-laid out, not truncated. The
dots are circles in a codebase where every surface is square, for the same
reason the radio rings are: a control showing state is not a panel, and squaring
it would read as a row of checkboxes.

### Which step loses people is measured, not guessed (0029)

20 people have opened this form and **none has finished it**. Three counters
(`land`, `report`, `filed`) could not say whether they read the first question
and left or wrote the whole account and balked at the upload, and those two need
opposite fixes. So migration `0029` adds one counter per panel.

Three properties are load-bearing:

- **Once per tab.** The rail lets a reporter page back and forth freely. A
  counter that rose on every visit would report the most *re-read* step as the
  most successful one.
- **`sendBeacon`, not `fetch`.** It survives the tab closing, which is precisely
  the moment worth recording. It also cannot be awaited or read, which is the
  right shape for a request that must never slow down or break a report.
- **No visitor identity, and none derivable.** `campaign_daily` is keyed
  `(day, src, step)` and holds counts. A funnel here is a **ratio between
  independent counters**, never a path someone walked. A per-person trail
  through a corruption complaint form is the one record this project must not
  keep, so the schema cannot express it rather than the code declining to write
  it.

The cost is that the counters cannot distinguish one person reaching five steps
from five people reaching one each. That is accepted deliberately; see
`npm run funnel`, which prints the caveat rather than hiding it.

### The office field does not guess, and what it offers first is a claim

The field used to pre-select the union land office. A default on a **required**
field is not a convenience — it files a report against an office the reporter
never named, and the schema cannot tell a deliberate answer from an untouched
one. It now starts empty.

That has a mechanical consequence worth knowing: the chosen id leaves in a
**hidden input**, and browsers exempt hidden inputs from constraint validation.
So `stepValid()` cannot catch an unanswered office through `checkValidity()`,
and both stepped forms carry an explicit emptiness check. Without it the
reporter sails past the question and is thrown back to it from the submit button
five steps later — the multi-step version of an error with no way to act on it.

`COMMON_OFFICES` is the list shown before anyone types, and `rank()` promotes
anything on it a whole tier, so **it decides what is found as well as what is
browsed**. It led with the two land offices and had no NID counter on it at all.
Reordered 2026-09-11 against three independent sources: TIB's June 2026
household survey ranks passport and BRTA above land for bribery, the largest
single-service citizens' group in the country is a 435K-member passport group,
and `নামজারি` / `AC Land` / `land mutation` return **zero hits** across every
Bangladeshi Reddit room, where NID, passport, birth certificate, trade licence,
holding tax and driving licence are the live vocabulary.

Aliases were the other half. No office answered to `জন্ম নিবন্ধন`,
`ট্রেড লাইসেন্স`, `হোল্ডিং ট্যাক্স`, `ড্রাইভিং লাইসেন্স` or `NID`, so someone
searching for their own problem in their own words got an empty list with no
hint the office was in the registry under another name. Land stays on the
list — it is a real grievance and the ledger is built for it — it is simply not
what a first-time reporter arrives holding.

## One ramp, brand first

Two sessions ago the segmented bar's ramp was reordered to run darkest first,
because every chart here draws its parts largest first and the palest tone was
landing on the biggest share. That fixed the order and left the second half of
the same bug in place: there were still **two** ramps. The categorical charts
drew in brand orange and the segmented bar drew in a separate desaturated set,
so `/explore` carried a brick-red bar sitting directly above a brand-orange
donut. Two ramps on one page do not read as restraint. They read as a stale
chart, or as a component someone pasted in from a different site.

There is now one ramp, in `components/Charts.tsx`, used by all four chart types:

```
#ff3d00  #ff6a3d  #ff9270  #ffb69f  #ffdccd
```

Sequential, one hue, stepping light-ward from the brand. Largest share takes the
full brand and every part after it is paler, which is where the restraint now
comes from: the old ramp bought it with desaturation and paid for it in
inconsistency, and the steps buy it for free.

The desaturation argument was not wrong, it was just outweighed. A bar of five
saturated oranges does assert more confidence than this data has. But this is a
ledger, and its whole claim is that the number on the front page is the same
number on the export and on the district page. A palette that changes between
two charts on one screen quietly undermines that, and it undermines it in the
one place a reader is comparing figures side by side.

**The N=1 case is the one that mattered.** A young ledger is mostly
single-category charts. Under the old order the donut drew a nearly white ring and the
bar a nearly white slab, at exactly the moment the chart is trying to say *this
is all of it*. A chart that looks empty when it means "everything" is worse than
no chart.

**Label ink is `#2b0d04`, and it was computed rather than chosen.** White on
`#ff3d00` is 3.55:1 and fails. The obvious dark brown `#40170a` is 4.40:1 and
also fails, which is the kind of near-miss that ships. `#2b0d04` is 5.08:1
against the brand fill and clears every paler step by a wider margin. It is
applied from each segment's own luminance, not from a `neutral` flag, so a
future recolouring cannot silently lose its labels.

Green, red and blue stay out of this file for the reason they stay out of
everything here: all three are Bangladeshi party palettes.

## Every figure can leave with its source on it

A ledger nobody can quote is a ledger nobody cites, and a chart that travels
without attribution stops being evidence and becomes a claim somebody made on
the internet. The problem is that a figure from a site like this reaches an
argument in exactly three ways, and each one strips a different thing.

| How it travels | What survives | So the attribution is |
|---|---|---|
| Reopened in a spreadsheet | the file's own bytes | three comment lines at the head of the CSV |
| Exported as an image | the raster | the date and the wordmark rasterised into the PNG's own foot |
| Screenshot of the page | the pixels inside the chart's box | **nothing, since session 19** |

The third row used to be covered by a wordmark drawn inside the SVG, hidden on
screen and revealed on the clone at export time, so it survived a crop. It moved
to the document's foot on request. The trade is named here rather than buried:
crop an exported figure down to the ring alone and it is unattributed, where
before it was not. `Watermark` and the `[data-mark]` reveal were deleted rather
than left unreferenced, because a hidden element nothing reveals is a trap for
whoever finds it next.

### The exported figure is laid out like a figure

```
                 the chart                      centred
                              colour key        right, 10px
        Title                                   the legend: centred, 13px, black
        scope                                   how the reader narrowed it
   ------------------------------------------
   2026-08-29                    somossha.me    date left, signature right
```

Three things in that layout were bugs before they were choices.

**The width is measured, not assumed.** `fillText` with a `maxWidth` does not
wrap, it CONDENSES, so a caption longer than the chart came out horizontally
squashed and looked broken. The document is widened to whatever the type actually
measures, floored at 380 so a 260px donut still has room to be captioned and
capped at 880 so one long Bangla title cannot turn it into a billboard.

**The colour key is read off the page.** A donut's slices are an SVG and its key
is an HTML list beside them, so the key was simply absent from every exported
donut: fine at one slice, useless at five, and it is five that gets quoted. The
chart declares it with `data-legend` / `data-key` / `data-fill` / `data-value`
attributes rather than the exporter scraping text out of the markup, so
restyling the list cannot silently empty the legend in the file.

**No URL in the foot.** The wordmark says the domain and a second copy spelled
out as a link adds nothing to an image nobody can click. What the pair carries is
WHEN, and every figure here is live and returns a bigger number tomorrow, so the
date is what makes the image checkable. The full citation with the reproducing
URL is one tap away on the page.

**The citation is behind the button, not printed under the chart.** It used to be
set out in full beneath every figure, three lines of machine-shaped prose under a
figure that had just finished making its point, on a site whose readers are on
phones and paying for the pixels. Almost nobody quoting a chart wants to read the
sentence, they want it on their clipboard, so the control is one small icon, it
copies, and it reveals the sentence at the same time. The reveal is not a second
feature: it is the fallback for exactly the readers the clipboard call fails for,
an insecure origin, a locked-down browser, a WebView with no permission, who
otherwise get a button that silently did nothing.

**And the citation names the view, not the page.** A chart here can be narrowed
before it is quoted, and a citation that names only the chart cites a table the
reader never saw. `citation()` takes a `scope`, the transparency grid builds one
from its filters, and the URL carries the same narrowing as query parameters
(`parseView` / `viewQuery` in `lib/model/places.ts`). The page parses them on the
server, so the link in a citation reopens the table the sentence describes rather
than correcting itself after a paint.

**The wordmark inside the chart is the branded one**, the name in ink and the
domain in brand orange, with a margin off the frame. It was flat grey four pixels
from the edge, with the donut's baseline on the last row of its viewBox so the
descender was clipped. This is the copy of the mark a stranger sees, on a
screenshot, with no page around it.

**The image can be copied as well as downloaded**, because the destination is
usually a message rather than a folder, and a file that has to be found again
before it can be pasted is a step the reader did not need.

**`app/data/[set]/route.ts` is keyed and no longer published.** It serves five
sets, one per published figure:
`districts`, `categories`, `offices`, `transparency` and `petitions`. They are
`force-dynamic` with `cache-control: no-store`, so the retrieval date printed in
the citation means what it says. `?lang=en` switches the column labels and the
place names; `transparency` also takes `?level=district|upazila`.

Two details that are not stylistic. **The BOM is load-bearing**: without
`\ufeff` at the head of the file, Excel reads it as Windows-1252 and every Bangla
name in it becomes mojibake, which makes the export useless to most of the people
it exists for. And the transparency set builds its columns through the same
`cellValue(u, r.id, r.kind)` the grid draws from, so a column in the download and
a cell on the page cannot disagree; an unmeasured row exports **blank, never 0**,
which is the same rule `dayGap()` follows and for the same reason.

**`proxy.ts` is why `/data/x.csv` works at all.** Its matcher excludes any path
containing a dot, so these URLs skip the bn/en rewrite and reach the handler
unmolested. That is an accident of a rule written for static assets, and it is
worth knowing before somebody tightens the matcher.

**Why it stopped being a link.** What a whole-table download mostly enables is a
mirror: somebody else's copy of a ledger about live government misconduct, no
longer changing, no longer correctable, and no longer carrying the guard that
says an unmeasured place is not a place that scored zero. The reader quoting a
figure needs the figure and a sentence, and both are on the page. So the route
now wants `SOMOSSHA_EXPORT_KEY`, as `?key=` or an `x-export-key` header, compared
in constant time; a wrong key and a missing variable both get **404 and not 403**,
because a 403 tells a stranger a door exists and is worth pushing on. With the
variable unset the route is shut, which is the same fail-closed rule
`lib/model/contact.ts` follows for the reporter contact.

**The operator's export is a script, not a page.** `npm run export`
(`scripts/export.mjs`) writes every table to `exports/`, gitignored, from the
operator's own machine using the service-role key. There is no admin login and
there should not be one: a login is a credential that can be phished, reused or
subpoenaed, and it turns *the operator can read this* into *whoever holds the
password can read this, from anywhere*.

Its `--contacts` flag is the one bulk decrypt in this codebase, and
`lib/model/contact.ts` says in as many words that a loop over `unseal()` is the
failure mode the sealing exists to prevent. The flag exists because it is the
operator's data and the operator's key, and the rule was never *the operator may
not read it*; it is that a plaintext column of people who reported the government
is a target list for whoever ends up holding it. So the flag is what makes that
decision explicit, it is off by default, `contact_hash` is dropped under every
flag because it is an offline dictionary attack against every address in the
country, and the file it writes is worth deleting once it has been used.

**Cost to a reader who never exports: nothing.** Only the citation and image
controls are client work, and the image ones exist on the two SVG charts alone,
because
`BarList` and `SegmentBar` are HTML and a canvas export of them would silently
produce an empty image. Rasterising the SVG needs an explicit `width` and
`height` set on the clone: a viewBox-only SVG draws to nothing on a canvas, with
no error.

**The clipboard write is issued before the raster exists, and that ordering is
load-bearing.** `ClipboardItem` accepts a promise per type precisely so the write
can be handed a picture that has not been drawn yet, and the first version of
this code threw that away: it awaited `render()` and then passed the finished
blob through a `Promise.resolve`, which buys nothing. Rasterising costs about a
second on a desktop and considerably more on the phones this site is built for,
and all of it was being spent out of the roughly five seconds of transient user
activation that `navigator.clipboard.write` requires. Past that point the
browser's behaviour splits in a way that hid the bug for two sessions: with the
document unfocused the write rejects in about ten milliseconds, which looks like
an ordinary permission failure and is handled, but with the document focused and
activation expired it neither resolves nor rejects. It simply never settles. The
`finally` that clears the lock therefore never ran, and because one `busy` flag
guarded both image controls, a single stalled copy left the copy button and the
download button disabled together until the reader reloaded the page. The fix is
three things that each stand alone: the write is issued first so the raster
happens inside the activation window, the lock is split so the download fallback
cannot be held down by a failed copy, and the write is raced against a ten second
backstop so a hung promise can never outlive the lock that a hung promise created.

The whole site sets `user-select: none` and cancels the `copy` event
(`CopyGuard.tsx`), which would have swallowed the one string on the page that
exists to be copied. Citation text carries `.selectable`, exempted in the CSS,
in the guard's field list, and in its keydown handler, which needs its own check
because during a text selection a keydown's target is the body, so Ctrl+C would
be cancelled before the exempted `copy` event could fire.

## Petitions count live, and the threshold is the petitioner's to set

**The count polls; Realtime is not used.** Same reason report data does not use
it, recorded in `lib/db.ts`: a socket subscription on a table that carries sealed
reporter contact is a larger surface than a 20 second read. `PetitionMeter.tsx`
holds one module-level cache, one interval and one listener set, exposed through
`useSyncExternalStore`, so **every meter on a page shares a single request**. A
list of fifty petitions costs what a list of one costs. The server's figures are
the first paint and the poll only moves them, so the page is correct with
JavaScript off and merely static.

**The threshold is any number from 5 to 10,000.** The six presets were a guess
about somebody else's village. A union parishad ward is a few hundred households
and twenty-five signatures is a real bar there; a city corporation ward is tens
of thousands and twenty-five is nothing. The person starting the petition knows
how many neighbours they can actually reach and nobody here does. The database
has accepted this range since migration `0007`; only the form was narrower than
the schema.

The dropdown carries no `name`. When "my own number" is chosen the sentinel
`_custom` is not the answer, and posting it would post a word where the schema
wants an integer; a hidden input carries the resolved value instead.

**`num()` in the petition action was the real bug here.** The threshold went
through a bare `Number(form.get('threshold') ?? 25) || 25`, and `Number('২৫')`
is `NaN`, so anyone typing their own number on a Bangla keyboard got a silent
fallback to twenty-five with no error and no way to tell it had happened. The
same parser that already served the signature figures now serves the threshold,
and the range failure gets its own message, because "fill in every box
correctly" is no help to somebody who typed 3.

## An invitation is a link, not an account

`SharePetition.tsx` hands out `?invite=1#sign`. The fragment scrolls the reader
to the signing form with **no JavaScript**, and the flag renders a line above it
naming what they are being asked to vouch for, with a link to the complaint the
petition came out of. Somebody arriving from a forwarded link is being asked to
put their name behind something specific, and the first question they will have
is what actually happened to whom.

Channels are WhatsApp, Facebook, SMS, the native share sheet and the clipboard,
which is how a link actually moves in Bangladesh. `sms:?body=` and not
`sms:&body=`: Android drops the second form. The native sheet is read through
`useSyncExternalStore` rather than an effect, which keeps it out of
`react-hooks/set-state-in-effect` and out of a hydration mismatch at once.

**There is no per-sender tracking token in the link.** It would be the obvious
growth instrumentation and it is exactly the record this project exists not to
keep: who recruited whom into signing a complaint against a local office is a
list, and a list is the thing that gets a signer visited.

A report that already has an open petition offers **signing that one** rather
than starting another (`fetchPetitionsForReport`). Two petitions about one office
splitting forty signatures is twenty and twenty, which is nothing; forty is a
letter an authority has to answer.

## Small surfaces that had to agree

**The complaint number.** Brand-coloured and medium weight on the complaint
page, its sidebar and the peek. It was ink-soft grey under a grey label, which
made the one string on the page worth writing down look like the least important
thing there.

`CopyId` gained two props rather than a second implementation. `label` turns it
into an explicit button that says "copy" with the icon always visible;
hover-to-reveal is right beside a number the reader has already seen and can
return to, and wrong on the confirmation screen, where the number is issued
once, is the only route back to the complaint, and an affordance nobody notices
is an affordance nobody has. `what` supplies the accessible name, which was
hardcoded to "copy the complaint number" and is wrong the moment it copies the
privacy page's address. A second component is how two surfaces start disagreeing.

**The dropdown list.** Flush against its field with the shared edge unbordered.
Six pixels of daylight made it read as a separate surface hovering over the
form rather than the field's own list. The chosen option is a solid brand fill;
it used to be a tint one shade from the tint the keyboard cursor paints, so a
list open on its own value could not answer "which one is set".

**The where row.** `sm:grid-cols-3` was fixed while the field count is not:
where thanas exist, which is Dhaka and therefore the form's default, the fourth
dropdown dropped onto a second row alone, and one box under three reads as a
separate question. The column count follows the field count. বিভাগ and জেলা also
carry their own accessible labels; both announced "কোথায়?", and on the Dhaka
default they announced it twice over the same word.

**The home page below the ledgers.** Bordered panels rather than bare headings
separated by whitespace alone, matching the ledger cards at the top so the page
is made of one object. Side-by-side panels stretch to a shared height; they had
been faking alignment with `lg:min-h-10` on the note, which held only while both
notes happened to wrap the same way.

## Light, dark, or the device

Added session 19, and it is **the fourteen colour tokens and nothing else**.
Every colour on this site was already one of the names in `@theme`, and the two
glass surfaces are `color-mix` over `--color-paper` and `--color-ink`, so
redefining the names is the whole theme. There is no `dark:` variant anywhere in
the tree and there should not be: a second class on every element is a second
thing to forget.

`color-scheme` is not decoration. It is what turns the scrollbars, the form
controls, the focus rings and the native pickers dark; without it a dark page
renders a white scrollbar down its side.

**Three states, and system is the default.** A two-way toggle has to pick a
starting side, and whichever it picks it is wrong for half the readers and stops
following the phone the moment anybody touches it. System is the **absence of an
attribute**, not a value of one: `data-theme` is removed and the
`prefers-color-scheme` block decides, so the theme still works with JavaScript
off. That is the only reason the palette is written twice, once inside the media
query and once under `:root[data-theme='dark']`; CSS cannot share a declaration
block across that boundary. Resolving "system" in JavaScript and emitting a
single attribute would be simpler and would take the theme away from exactly the
readers this site is built for.

A four-line blocking script in `<head>` applies an explicit choice before first
paint. It writes only what the reader chose, so it does nothing at all for most
readers. Its `localStorage` key is duplicated in `components/ThemeSwitch.tsx`
and the two must agree or the page paints one theme and the control marks
another; it has to run before React exists, so there is nowhere shared to put it.

`ThemeSwitch` reads through `useSyncExternalStore`, because `localStorage` is an
external store and that is the case the API exists for. The server snapshot is
`system`, so the first client render matches the server's markup instead of React
discarding the tree, and cross-tab sync comes free with the `storage` event.

**The switch is at the foot of the page**, not in the masthead. A reader sets it
once or never, and a control up there competes with seven nav items and the
button that files a complaint.

### What had to move, and what deliberately did not

| Surface | Decision |
|---|---|
| Chart axes, labels, gaps, centre figures | classes (`.chart-ink`, `.chart-mute`, `.chart-grid`, `.chart-gap`, …) that repaint **on screen only** |
| The literal `fill` / `stroke` attributes on those same elements | stay LIGHT, always |
| The unmarked remainder of a segmented bar, the hatch behind an unmeasured cell | became tokens (`--color-nodata`, `--color-hatch-a/b`), because they are backgrounds rather than data |
| The chart ramp, the transparency ramp, label ink | unchanged: ink on its own ground |
| Every printed sheet | the `@media print` block resets all fourteen tokens to light |

The chart duplication is load-bearing. The literal attributes are what
`ChartCite` serialises when a reader exports a figure, and that file lands in
somebody else's document on a white page whatever theme this site was in. A CSS
rule cannot travel with a serialised SVG, which is exactly why it is the right
tool: the rules repaint the chart on screen and are absent from the copy that
leaves. Verified by exporting a donut in dark mode and reading the pixels back:
white ground, black centre figure, grey caption.

Paper is always light for the same class of reason. A reader who set dark and
then printed an evidence document would otherwise hand a government office a
sheet of black toner, which is unreadable, unaffordable and will not survive a
photocopier.

## Who runs this, and how to ask

`/team` exists because every other page asks a reader to trust a record and this
one asks them to trust the people keeping it, while telling them those people
will not give their names. It argues from **safety, not risk**: nobody is at
risk on any side of it, it is anonymous AND controlled so accuracy rests on
mechanism rather than anyone's good faith, and it is supported by citizens for
citizens. It lists four **jobs**, never four posts, because a post implies a
person and a person can be found.

Its mark (`components/ThreadMark.tsx`) is three nodes and the threads between
them, which are the only three parties this ledger has: the person who waited,
the office, and the record between them. SVG geometry and one CSS keyframe on
`stroke-dashoffset`, about a kilobyte, no library and no JavaScript, and under
`prefers-reduced-motion` it stops on the finished picture rather than an empty
one.

The address is **never labelled contact or email**. Those are furniture and a
reader's eye skips them, because on most sites they lead to a form that goes into
a queue. The intended reader has just read a complaint about their own union
parishad and has a question, so the label is the question and
`somossha@somossha.me` is the answer. It is both a mailto and a copy: tapping a
mailto is right on a phone with mail set up and wrong on a shared desktop, and
somebody who does not yet trust the site will not hand it their mail client at
all.

## Caching, and the one default that must not move

`lib/rest.ts` set `cache: 'no-store'` on every read. That opts a route out of ISR
entirely, so all fourteen `export const revalidate = 60` declarations in this
codebase were **dead**, and the front page made seven separate Supabase round
trips per visitor. Eight sequential requests to production measured between 0.47s
and 7.6s, with one person testing.

Caching is now **opt in per call site**, `CACHE_SECONDS = 60` in `lib/db.ts`, and
only the aggregate reads take it. Three things about that shape are deliberate.

**The default stays `no-store`.** Three client components import readers from
`lib/db` and therefore run them in a browser: `LiveFeed` polls for new
complaints, `ReportPeek` opens one in place, `TransparencyGrid` re-reads on
filter. A cached read there hands back a page from before the last report was
filed, which on a ledger is not a stale cache, it is a wrong number. So
`fetchRecentReports`, `fetchReport` and `fetchPlaceRows` are excluded, and the
exclusion list lives in the comment above the constant rather than in anyone's
memory.

**Opt in rather than opt out, because of a trap.** Next 16's segment
`revalidate = 0` "leaves fetch requests that use a positive revalidate as is".
`/transparency` declares 0 precisely so its citation names the exact table the
reader narrowed, and it would NOT have been protected by its own declaration
against a default set in `rest.ts`. `force-dynamic` does force `no-store` on
every fetch, which is why the `/data` routes were safe either way. Opt-in is the
only shape that cannot get this wrong by accident.

**A number here is a promise about how wrong a figure may be.** Sixty seconds on
a district total is invisible. Sixty seconds on "did my complaint publish" is a
bug report. That is the test to apply before adding a call site to the list.

Result: `/explore`, `/offices`, `/flagged` and `/privacy` moved from dynamic to
prerendered, and `x-vercel-cache` reads HIT with a TTFB near 0.11s. `/` stays
dynamic on purpose, because the live feed's initial rows are in its HTML and that
is worth one uncached read: a feed that renders empty and fills in on mount has
nothing in the document for a crawler to see.

## Being findable

Three separate failures, all silent, all fixed together. The reasoning is in
README under "Being found"; what belongs here is the one framework behaviour that
will waste somebody's time again.

**Next 16 streams metadata.** `generateMetadata` does not block rendering for
clients that execute JavaScript; its tags are appended to `<body>` when the
promise resolves. Only HTML-limited bots, `facebookexternalhit` among them, get
blocking metadata in `<head>`. So `curl … | grep '<title>'` returns the LAYOUT's
title and looks exactly like a page's `generateMetadata` being ignored. It cost
half an hour and three probe builds to find, including one wasted lead where
three stale `next start` processes were serving an old build on the same port.
Verify metadata with `-A facebookexternalhit`, and check `lsof -ti:3000` before
believing any local result.

**`author` on a complaint's structured data is the organisation, never the
reporter.** Structured data is published content, and the content rule that
nothing published here names a person applies to a JSON-LD field exactly as it
applies to a paragraph. The `Organization` entry carries no address, founder or
employee for the same reason: every optional schema.org field there is one that
would link an anonymously operated ledger to a person, and none of them is needed
for a search engine to understand the site.

**The `Dataset` declares no `distribution`.** The CSV routes are keyed and answer
404, and advertising a download that does not exist is a broken promise to a
crawler as much as to a person.

## Decisions not to relitigate

**Three ledgers, never summed.** If one headline number is ever wanted, it is a
*count of reports*, not a sum of taka.

**Every rule enforced twice.** Zod for the form, a table CHECK for the API.
Derivations are generated columns, so the headline cannot drift from the rule.

**Taka counts only the overcharge.** The fee was owed.

**The counter fails closed.** Zeros and an honest banner beat an unsubstantiated number.

**Column-level grants.** They fail closed for columns added later.

**Charts are server-rendered SVG.** Zero client JS, works without JS, prints as vector.

**No copy-protection.** Client-side blocking is defeated by View Source or a phone
camera and breaks screen readers, and a public ledger is *for* being quoted.
The drag and context-menu blocks on evidence images are the one exception, and
they are described as friction everywhere they appear, never as protection.

**Reads are live by default and cached by exception.** The exception list is in
`lib/db.ts`. Adding to it means deciding how wrong a figure may be.

**Structured data obeys the content rules.** No names, no addresses, nothing that
links the operator to a person, and no advertised download that 404s.

**Pulled is not deleted, and there is a tool that proves it.** No migration
contains a delete against `reports`, and the cascades can only fire if a report
row is removed, which nothing does. `npm run flags -- --pulled` is the archive.

**The theme is the tokens.** No `dark:` variant, ever. If a colour cannot be
expressed as one of the fourteen names it does not belong in the page chrome.

**A figure exports light whatever the page is.** Screen theming for charts is
CSS classes; the serialised attributes stay light.

**Time is hours, and the parts never sum into the whole.** Components describe a
total; they are never added to it. A CHECK enforces it so no future form can
undo it by accident.

**Leave days are counted outside the hours.** Same time, different account.
Adding them would double every reporter who answered both questions honestly.

**A measurement that is absent prints nothing, never zero.** "0 days" under a
real loss reads as a claim that no time was lost.
Provenance instead: watermark, published hash, QR trail, private bucket.

**District populations are absent.** Per-capita is the right denominator, but 64
invented numbers to make a chart work is how a ledger loses the right to be
believed. The field and code path exist; import BBS 2022 when available.

**Upazila is a closed registry, and thana is its own field.** They are peers, not
a hierarchy; one column stores whichever was chosen. Recombining them into one
list would reassert a nesting that does not exist in Bangladeshi administration.

**Surfaces are square.** A hard corner everywhere except things that are
genuinely circles. A rounded card with a soft shadow is product-tile grammar and
this site publishes filed complaints; it should read as a document. Reversing it
means putting a radius back on 34 files, so it is a decision, not a default.

**The feed card carries no photograph.** The front page is an index, not a
gallery, and thumbnails on cards cost a batch signing call on every 30 second
poll for images nobody asked to see. `evidenceThumbs()` is kept with no caller so
this is one line to undo if the judgement changes.

**Evidence is never filtered by what is convenient to render.** The peek showed
photographs with thumbnails and silently dropped documents and thumbnail-less
images. Any surface that displays evidence shows every approved file or says why
it cannot; a missing file must never look identical to a report with no evidence.

**The live feed polls; Realtime is not used for report data.** Presence is
memoryless and safe to push; `reports` rows are not.

**The report form submits from `onSubmit`, not `action=`.** React resets an
uncontrolled form on every action dispatch. Reverting this silently deletes
reporters' work on any validation failure.

**Validation messages are i18n keys.** A sentence hard-coded in a schema is a
sentence shown in the wrong language to half the readers.

**Icons and share images are raster, committed, and font-baked.** Anything that
shapes Bangla at request time or on the viewer's machine will eventually show
boxes where the brand should be.

**One nav list.** The header, footer and mobile menu read `lib/nav.ts`. They each
kept their own copy until one of them silently lost দপ্তর.

**Service result and service cost are two columns, never one.** Conflating them
is what made "refused to pay and still got served" unrecordable, and that cell is
the most useful one in the dataset.

**Service logs live in their own table.** Not a flag on `reports`. A visit that
went fine has no category, no narrative and no counted unit, and it must not
inherit the flag and severity machinery that an accusation carries.

**No function returns a bare percentage.** `rate()` hands back its denominator
because a share detached from its N is how a register statistic becomes a claim
about a country.

**`MIN_FOR_RATE` is 20.** A panel showing plain counts for the first few weeks is
correct behaviour, not a gap to fill. "17% off six observations" is indefensible
in a way that "1 of 6" is not.

**An unmeasured office is not a compliant office.** `charter_gap` omits offices
nobody has checked, and `dayGap()` returns null rather than 0.

**A good outcome is not green.** Green, red and blue are the three Bangladeshi
party palettes and the brand stays out of all of them, so "served cleanly" is
rendered unmarked and only the bad outcome takes brand orange. Receiving the
service you are entitled to is the baseline, not an achievement worth a badge.

**The evidence hash is behind a disclosure, not on the card.** See above.

**No native `<select>`.** Its list is drawn by the OS, over the control, hiding
the question being answered. Every dropdown is `components/Dropdown.tsx`, which
opens below the field and keeps the full keyboard contract.

**The free tier is for public documents only.** Not a convention, a build guard.
Reverting `key-guard.mjs` to ship a runtime AI feature would break the promise
`/privacy` makes, and would do it silently.

**A model change is judged by `npm run eval:search`, not by reading its output.**
A number that moves, or the change does not land.

**One ramp for every chart, brand first.** Two palettes on one page read as a
stale component, not as restraint. The restraint comes from the steps: only the
largest share is the full brand.

**Label ink is computed from luminance, not chosen by eye.** `#40170a` on the
brand fill is 4.40:1, which fails, and looks fine. Anything that ships a colour
pair here runs the arithmetic.

**Attribution is applied three times, because a chart travels three ways.** In
the SVG, in the CSV header, and in the PNG. Removing any one of them leaves a
common path uncredited, and they are not redundant with each other.

**The CSV is a server route reached by a plain anchor.** A reader who never
exports pays zero bytes for the export. Any redesign that routes it through
client JavaScript is a regression for the people this site is built for.

**A CSV of Bangla without a UTF-8 BOM is a broken file.** Excel reads it as
Windows-1252. This is not a preference and it is not optional.

**An export cell and a page cell read the same function.** The transparency
download builds through `cellValue()`, so a column and a grid square cannot
drift apart. Unmeasured exports blank, never 0.

**Petition counts poll; Realtime is not used.** Same reason as the feed: a
socket on a table carrying sealed reporter contact is a larger surface than a 20
second read. One poll is shared by every meter on the page.

**The petition threshold belongs to the petitioner.** Presets are a guess about
somebody else's ward. The database has allowed 5 to 10,000 since `0007`.

**Every numeric field parses Bangla digits, everywhere, on both sides.**
`Number('২৫')` is `NaN`. A silent fallback to a default is worse than an error,
because nobody can see it happen.

**An invitation link carries no per-sender token.** It is the obvious growth
instrumentation and it is precisely the record this project exists not to keep:
who recruited whom into signing against a local office is a list, and a list is
what gets a signer visited.

**A report with an open petition offers that petition, never a second one.**
Twenty and twenty is nothing; forty is a letter an authority has to answer.

**The admin dashboard cannot moderate.** It reads traffic, reports and
outreach figures and nothing else. Hide/unhide/edit stays on `npm run
flags`, with no login at all, on purpose -- see "The admin portal" above.
Adding a moderation action there later is a security-model decision, not a
feature request.

**No address on a public sign-in page.** `login`, `verify/waiting` and
`verify/invalid` are reachable without a token by anyone, and `ops@somossha.me`
is never printed on them. Now that both links go to that one address the A/B
labels matter more rather than less: the diagram's two nodes are two tokens, not
two inboxes, and labelling them would announce that a single mailbox is the
entire gate.

## Infrastructure

**Apex CNAME, not an A record.** `somossha.me` and `www` are CNAMEs to
`cname.vercel-dns.com`; Cloudflare flattens at the apex. Both are DNS-only because
proxying blocks Vercel's cert issuance, re-proxy after the cert exists and move SSL
to Full (strict) in the same pass.

**`xtx` is the same shape as `www`.** A DNS-only CNAME to `cname.vercel-dns.com`,
added to the same Cloudflare zone under a narrowly-scoped token
(`Zone:DNS:Edit`, this zone only), then added as a domain on the somossha-web
Vercel project by hand -- Vercel issues its own cert once both are in place,
which took a few minutes and, the first time, briefly read as
`ERR_CONNECTION_CLOSED` rather than a DNS error: that is what Vercel's edge
does for a hostname whose DNS resolves to it but that isn't yet registered as
a domain on any project there.

**Send and receive coexist at different names.** Resend owns MX on
`send.somossha.me`; Cloudflare Email Routing owns MX at the apex. DMARC aligns
because DKIM is published at the apex.

**Accounts created from `ops@somossha.me`, in that order.** Mail was stood up first
so Vercel and Supabase could be registered from a domain address. They are the only
two pieces of this stack with no real-name tie.

**A push to `main` is a deploy.** The Vercel project is connected to the GitHub
repository with `main` as its production branch, so a release needs no token in
GitHub secrets and nobody to remember a command. `.github/workflows/checks.yml`
runs i18n parity, the key guard and the QR round-trip in parallel and **gates
nothing**: Vercel builds on its own trigger, so a red run marks the commit
rather than holding the release. Gating it would mean routing the deploy back
through GitHub, which puts a Vercel token in a second place that rotates.
Earlier docs in this repo say *a push is not a deploy*; that was true until
`29e817e`.

**The GitHub remote is private, and stays private.** `git@github.com:AkramSid/somossha-web.git`.
The earlier position here was *no remote at all*, for a real reason: the account
is real-name, and a public repo under it links this domain to that identity
through the account graph. A private repo keeps the backup without publishing the
link. Making it public is the thing not to do casually: it is the same exposure
class as the shared Cloudflare nameservers described in `SESSION_CONTEXT.md`.

**Analytics is coupled to the privacy page, in the same commit.** `@vercel/analytics`
mounts in `app/[lang]/layout.tsx`. Before it was added, `/privacy` promised "no
analytics scripts" in both languages, so that section was rewritten in the same
commit rather than a later one. The privacy page is written as a *description of
the build*, and its own docstring requires that any statement which stops being
true changes alongside the code that broke it. A privacy claim that lags the code
by even one deploy is a contradiction anyone can find in devtools, on a site whose
readers have concrete reason to distrust promises.

The wording keeps "no third-party trackers", and that stays true on a technicality
worth recording: in production the beacon is served **first-party** from
`/_vercel/insights/script.js` by the company already hosting the site, so no new
party observes a visit and the CSP needs no additional host. Only the dev build
loads `va.vercel-scripts.com/v1/script.debug.js`, which the CSP blocks, expect a
console error locally and no failure in production. The IP sentence is deliberately
tied to the existing abuse-prevention section, because Vercel derives a
daily-rotating visitor digest, which is the same construction the rate limiter
already describes.

Note there are now **two** view counters: this one and the pre-existing
first-party `POST /hit` beacon at `app/[lang]/layout.tsx:119`. Whether `/hit` still
earns its request is open.

**Open tracking stays off, deliberately.** Resend reports `open_tracking: false`
on `somossha.me`, so the outreach campaign has no open data and the zeros mean
nothing. Turning it on means embedding a pixel that reports when a government
office reads its mail, on a site whose pitch is that citizens need no account,
name or phone number. Instrumenting the recipients cuts against the product.
Delivery state is measured instead, which needs no pixel.

**Delivery is verified from the provider, never inferred from the tracker.** A
tracker row means the API accepted the message, not that it arrived. Sweeping all
190 Resend sends for `last_event` found **10 bounced**, so reach is 470 of 488,
not 480. The tracker records all ten as `sent`, which means the idempotency guard
will skip them forever and nothing in the current setup will ever surface them
again. The 290 sent via ZeptoMail cannot be checked at all: the token is a
send-only key and the trial is closed, so if ~5% bounced there too, another ~15
offices are silently missing.

**Replies are not observable from the codebase.** There is no `app/api` directory
and no inbound webhook; nothing populates `repliedAt`, and it is null on all 480
rows. Replies arrive at `ops@somossha.me` through Cloudflare Email Routing into a
Gmail inbox, so reply state is a human check, not a query. Any future reply rate
that claims to be measured needs an inbound path built first.

**The Dataset carries a licence, scoped to the compilation.** Search Console flags
a `Dataset` with no `license`. It is CC BY 4.0, and the comment scopes it to *this
compilation*, the ledger as an assembled set of dated rows, not to copyright in
any individual submission, which no citizen was asked to reassign. You can license
a compilation you built without owning the contributions in it. Attribution is
load-bearing rather than decorative: a figure lifted with no link back becomes an
unsourced claim about a named public office.

**The outreach letter lives in the repo, not `/tmp`.** `outreach/letter-c861c4.pdf`.
Both send scripts previously read it from `/tmp`, which empties on reboot, and the
resulting failure is quiet and misleading, the script throws before the first
send, which looks exactly like the provider quota that has been blocking this
campaign. The file is committed rather than regenerated because it must stay
byte-identical to what the 480 already-contacted offices received; it was
hand-printed from the report print route, not produced by a script, so there is no
generator to re-run. Verified by sha256 before the move.

**The Resend account is shared with `pliho.com`, and this is a firewall
violation.** `GET /domains` returns both `somossha.me` and `pliho.com` verified
under one account, one API key, one billing record. Both providers log recipient
addresses. Per the project's firewall rule, a shared account or email address
between Somossha and a real-name-registered project de-anonymises the operator,
and this is the same exposure class as the shared Cloudflare nameservers.

**The code path is closed as of 2026-09-03; the account is not.** The worse half
of this was that `ADMIN_FACTOR_EMAIL` hardcoded `developer@pliho.com` and printed
it into the body of an outgoing message, so every admin sign-in mailed a
real-name domain through this project's own provider. That address is now
`ops@somossha.me`, so no `pliho.com` recipient is generated by this codebase.

**It is not a second factor any more, and calling it one was the mistake worth
recording.** The first replacement was `admin@somossha.me`, which forwarded to
the same mailbox as `ops@` — the appearance of a second inbox without the fact
of one, plus a hand-made Cloudflare route that would have made sign-in
impossible if anyone forgot to create it. Collapsing it to `ops@` removed a
moving part and changed the security not at all, which is the tell that the
extra address was never buying anything.

What survives is worth stating exactly, because it is not zero: two distinct
30-minute tokens, so a single link leaked on its own is not a session, and a
stolen session cookie still expires into a fresh pair of clicks. Against anyone
holding the mailbox it buys nothing. An anonymity leak is permanent; a weakened
gate on a **read-only** dashboard that cannot moderate is not. Restoring a real
factor needs a mailbox that is genuinely independent *and* on separately
registered anonymous infrastructure — until then, do not spend a route on the
illusion.

**Moving the sign-in to `ops@` surfaced a live token leak that predated it.**
Mail to `ops@` is recorded by the inbound worker into `mail_inbound.body_text`,
so a sign-in link mailed there was written to the database verbatim — breaking
the rule that only a SHA-256 is ever stored. The same path had been leaking
something worse and for longer: an office replying to a right-of-reply notice
usually quotes the original underneath, and that original carries the reply
token, which is single-use and **never expires**. Both are stripped now by
shape (`?t=` followed by 43 base64url characters) in `workers/inbound-email.js`
and again in `app/api/inbound/route.ts`, because the worker is pasted into a
Cloudflare dashboard by hand and its deployed copy may be older than the repo.

The generalisable part: "the raw value exists in exactly one place" is a claim
about every path that *writes*, not only about the path that *mints*. Mailing a
credential to an address the system also ingests closes that loop silently.

**Still unresolved: the account itself.** One Resend account, one API key and
one billing record still cover both domains, which is why the ~200/day ceiling
is shared (see *Mail* above) and why `lib/model/admin-mail.ts` can list the
other project's mail. Splitting that needs a new provider account paid for
separately, not a code change.

## The admin dashboard is one payload and no round trips

`app/xtx` is a sibling of `app/[lang]`, on its own host, with its own root
layout forced to `data-theme="light"`. Light because this surface is read next
to the exports it produces and the letters it sends, and both of those are ink
on paper.

**Every control is client-side over rows the server already sent.** The
overview's range picker, metric selector and nine breakdown panels all recount
one array held in memory, so a filter is instant and shows no spinner.
`lib/model/admin-panels.ts` flattens the report inventory the page already loads
into one `Fact` per report and adds a single query for `(day, country)` out of
`visits`. The tell for when this stops being right is the paint, not a metric:
at tens of thousands of reports it moves behind a query.

**Labels are resolved on the server.** `registry/offices.ts` and
`registry/upazilas.ts` are the two largest tables in the repo, and a client
component that imports them to turn `dhaka_sadar` into "Dhaka Sadar" pulls both
into the bundle. A `Fact` carries the name it will be drawn with.

**No `useMemo` in `ui/Analytics.tsx`.** The React Compiler memoizes the
component and refuses to compile past manual memoization it cannot prove it
preserves, which is every hook there, because they all read `filters[dim]`
through a computed key. Hand-written dependency arrays would cost the compiler's
optimisation of the whole file to re-derive what it already does.

**Traffic and reports are two streams and the page says so.** Vercel can
cross-filter country against everything because its whole dashboard reads one
event stream. Here a reader is deliberately not linkable to a filing, so a
country filter narrows the visitor chart and nothing else, and the Countries
panel carries that sentence rather than appearing to do something it cannot.

**Devices, browsers and operating systems are absent, not missing.** This site
does not read a User-Agent and should not start; migration 0020 explains why
`visits` holds a daily-rotating hash and a coarse country and nothing else. The
panels count axes that already exist.

`ui/Table.tsx` is the one table. Reports, Outreach and Mail want the same four
things done to different row shapes, so they share it rather than drifting: a
three-state sort header, facet groups that are exclusive or stacking depending
on what the column means, an expandable detail row, and a window that grows on
request rather than paging, the count above always reports the whole match, so
a filter never hides a row behind a page number nobody clicked to. Each page
declares its own columns in a client component, because `render` and `sort` are
closures and a closure cannot cross the server/client boundary as a prop.

### Provider timestamps are normalised at the edge

Resend returns `created_at` as a Postgres `timestamptz`
(`2026-08-31T02:20:56.449000+00`), not ISO 8601: two-digit offset, six-digit
fraction. V8 refuses it, so `new Date(x).toISOString()` throws `RangeError`
rather than returning something merely wrong, and one throw inside one table
cell took down the entire `/mail` render for every signed-in request.

Fixed in two places on purpose. `lib/model/admin-mail.ts` normalises at the
edge, because it is the only place in the codebase that reads a timestamp out of
a third party and so the only place that should have to know the provider's
format is not ours. And `when()` in `ui/bits.tsx` can no longer throw at all: a
formatter that a single bad row can weaponise into a blank page is the wrong
shape whatever happens to be feeding it.

## An identity a client can choose is not an identity

`apply_flags` pulls a report when one reason reaches its threshold in **distinct**
`flagger_hash` values, and `names_person` and `shows_face` trip at 2. The hash is
derived in the server action from the client address under a daily-rotating
pepper, but migration 0010 granted `insert (..., flagger_hash)` to anon, and the
policy checked the report's state and nothing about who was flagging.

The anon key ships in every page's JavaScript. Two POSTs to `/rest/v1/flags` with
two invented hashes removed any published report from the ledger. On a site that
exists to publish allegations against government offices, that is the worst thing
in the threat model. `corroborations.voter_hash` and
`petition_signatures.signer_hash` were the same shape one step down.

**No RLS policy can fix this**, because none of them can verify an HMAC over an
IP address the database never receives. So migration 0022 moves the write instead:
anon loses `insert` on all three tables and the three server actions insert under
the service role, which means the identity column is only ever set by the code
that derived it. Reading stays public, flags are meant to be visible.

Dropping those policies also removed conditions they were quietly enforcing:
*only a visible report may be flagged or corroborated*, *only an open petition may
be signed*. The service role bypasses RLS, so those live in the actions now,
carried over verbatim. A fix that traded a censorship bug for a quieter one would
not have been a fix.

### A rate limit in the application is not on the path that matters

`lib/ratelimit.ts` runs inside the server action. `reports` is anon-insertable by
design, so a client can skip the action and POST straight to PostgREST where
nothing counts: RLS constrains the *shape* of a row, never how many arrive. 0022
adds a before-insert trigger calling `rl_hit` at 20/minute and 300/hour.

It is a ceiling on the table rather than a per-client limit, because the database
cannot identify a client, no address ever reaches it, on purpose. The numbers are
deliberately loose: a legitimate surge hitting this ceiling is a worse outcome
than a flood getting through, so it wants watching rather than tightening.

## An open letter is set as a letter

`lib/email/awareness.ts` renders the awareness drafts as correspondence:
letterhead, dateline, salutation, close-set justified paragraphs, signature.
The shape is the argument, the message goes to people who did not ask for it,
and a reader decides whether they are holding a letter or a circular before
reading a sentence.

Three things in it are load-bearing and none are obvious:

**The serif stack is per-language.** The Bangla faces carry Latin glyphs of their
own, so a shared stack led by Noto Serif Bengali sets the *English* letter in
Kohinoor's sans Latin and never reaches Georgia. The bilingual builder composes
two `renderBody()` calls rather than concatenating blocks, which makes that
unrepresentable rather than merely fixed.

**`linkify` is one regex in one pass.** Chained `.replace` calls re-scan markup an
earlier call emitted: replacing the bare domain first produces
`href="https://somossha.me"`, which the URL pattern then matches *inside* the
attribute and wraps again, spilling raw HTML into the body. A single alternation
consumes each match once and never sees its own output.

**Paragraphs flow, they are not pre-wrapped.** The drafts are hard-wrapped at 72
columns, which is right for a text file and wrong for a screen. A block whose
lines are all short is left alone, because there the breaks are the meaning, a
salutation, a signature, not an artefact of the wrap.

## The site can hear back

For most of this project's life the mail was one-directional. It sent 3,197
letters and had no way to learn what happened to any of them beyond what one
provider volunteered, and no way at all to see what came back. Both halves are
now closed, and the shape of each fix is worth keeping.

### Delivery state came from one provider, which knew about one provider

`lib/model/admin-mail.ts` learns delivery state by listing Resend's own mail.
That is complete for Resend and blind to everything else, and once ZeptoMail
became the primary sender it covered **581 of 3,197 campaign letters**. The
dashboard reported the 581 as though it were the campaign.

That was honest about the API and wrong about the provider. ZeptoMail cannot be
*asked*, opaque ids, a send-only token, but it can *tell*: it pushes hard and
soft bounces, deliveries and feedback-loop reports to a webhook, keyed on the
same `request_id` that `scripts/baira-send.mjs` already records. The join
existed; the receiver did not.

`/api/mail-events` takes both providers into one table, because a bounce is a
bounce and which company noticed is a column rather than a schema.

**Resend is verified with a full Svix implementation**, including the replay
window, because a signed request captured once is otherwise replayable forever
and every replay writes a row. **ZeptoMail is not**, and that is deliberate: its
`producer-signature` encoding is not documented well enough to implement without
guessing, and a MAC check that passes whatever it happens to compute is worse
than no check at all. It authenticates with a header secret, and the route
stores every header it receives so the real scheme can be implemented from a
real callback rather than from a guess.

**Its documented payload is not its actual payload.** `event_name` is an array,
`event_message` is an array, `event_data` is nested inside each entry and is
itself an array, `details` is an array with one entry per affected recipient,
and `request_id` hangs off `event_message[n]` rather than the root. A parser
written from the documentation stores rows with empty columns and no error.

**The endpoint answers 200 to an unauthenticated caller and writes nothing.**
ZeptoMail refuses to save a webhook whose endpoint does not return 200, and its
verification probe may not carry the header it is about to configure, so a 401
made the webhook unsaveable, which would have cost every future delivery event.
The security boundary is the write, not the status code. Verified against
production: a forged unauthenticated event returns 200 and inserts nothing.

**Neither webhook is retroactive.** The 3,197 letters went out on 1 September
and their bounces landed before anything was listening.

### Replies existed only in one person's inbox

Right-of-reply is printed on every report page as a promise. Mail to `ops@` and
`somossha@` routed through Cloudflare into a personal Gmail account and stopped
there, so the answers from 486 offices and 2,711 agencies were visible to
exactly one person remembering to look. A promise whose answers are invisible to
everyone but the mailbox owner is not an accountable one.

A Cloudflare Email Worker now posts each message to `/api/inbound` as well as
forwarding it. Forwarding is **additional**, never replaced: a correspondence
path that depends on this site being up is a path that loses letters during a
deploy.

**Read the raw message before forwarding.** `message.raw` is a stream that can
be consumed once and `forward()` consumes it, so reading afterwards throws, the
catch swallows it, and mail reaches the mailbox while silently never reaching
the site. That is precisely what the first deployment did: Gmail received
everything, `/xtx/replies` stayed empty, and nothing anywhere reported an error.

**The worker reports whether its own forward succeeded**, because the forward
sits in its own try/catch so that a failure cannot stop anything else, which
makes a broken forward silent by construction. Within an hour of that column
existing it caught Gmail refusing outright with `421 4.7.28 unusual rate of
unsolicited mail`. A message had reached the site and never reached the mailbox,
and under the previous design nobody would have known.

`forwarded` is three-valued: true, false with the provider's words, and null
meaning not reported. Null is never rendered as a failure, the same rule
`opened` follows.

### Machine mail is routed away from the human, not filtered out

Two of the first three messages to arrive were DMARC aggregate reports. Those
come daily, from Google and Microsoft and Yahoo, for as long as this project
sends mail, and they were both burying real correspondence and spending a
forward budget Gmail had already begun refusing.

The worker classifies from headers and forwards only `reply`. Everything is
still recorded whatever its kind: this routes, it does not filter, and nothing
is discarded. `Waiting` on the dashboard counts human replies only, because a
DMARC report is not something anybody has to answer.

**The classifier is deliberately timid, and the asymmetry is the design.** A
false positive means a letter from a government office is recorded but never
reaches the person who must answer it. A false negative means one report lands
in an inbox. Those costs are nowhere near equal, so anything not positively
identified as machine mail is a reply and gets forwarded. Only signals a machine
sets about itself are used, `Auto-Submitted`, `multipart/report`, RFC 7489's
mandated subject, `application/tlsrpt`, `MAILER-DAEMON`. `Precedence: bulk` is
deliberately not one of them, because ordinary organisational mail sets it.

### The queue filled back up with this project's own post

A day after the classifier shipped, the reply queue held **30 messages and not
one of them was from a person**. Twenty-seven were outreach previews. Every
custom letter is mailed to `ops@` for review before it ships, `ops@` routes
through this worker, and a preview sets no machine-mail header at all, because a
preview *is* the real letter through the real code path. That is the entire
point of it. The classifier read them as human replies, correctly by its own
rules, and the rules were incomplete.

Both consequences were live. The previews were forwarded into the same Gmail
account already refusing with `421 4.7.28`, so the forward budget went back to
being spent on our own outbound copy. And the heartbeat said *"27 repl(y/ies)
are unanswered"* every morning. An operator who opens that link three days
running and finds only their own drafts stops opening it, and the morning a
UNO's office does write back is the morning it goes unread. The alert had become
the thing it was built not to be.

`self` is a fifth kind, because none of the four fit: nothing auto-generated a
preview, it is not a report or a bounce, and `reply` is the bug. It says the
true thing, this project's mail arriving at this project's inbox. Recorded like
everything else, on the same principle as the rest, that `kind` routes and does
not filter. A preview reaching `ops@` is the proof the review path works end to
end, and deleting it to tidy a queue would trade evidence for neatness.

**`self` is forwarded and is not waiting, and the first cut of this collapsed
those into one decision.** Making `self` non-forwarding stopped the previews
reaching the mailbox, and those previews are the whole mechanism by which a
custom letter gets read before it ships. The standing rule that every letter is
reviewed and then sent had silently become sent unreviewed. It lasted about an
hour, and what caught it was the operator asking where his preview was, not any
check here.

`kind` answers two questions and they are not the same one:

| | forwarded | waiting |
|---|---|---|
| `reply` | yes | yes |
| `self` | yes | no |
| `report`, `bounce`, `auto` | no | no |

A preview has to be read and needs no answer. A DMARC report needs neither. Only
the second column belongs in `mail_inbound_waiting_idx`.

**Matched on the subdomain, which is the half a bare-domain test gets wrong.**
ZeptoMail returns these from `ops+<uuid>_vt1@bounce-zem.somossha.me`, so
`= 'somossha.me'` matches none of the twenty-seven. The suffix rule is anchored
on a leading dot, so a lookalike domain ending in `somossha.me` cannot pass.

**The specific rule runs before the general one**, and the first draft of the
fix had them the wrong way round in both the worker and the migration. Google
sends DMARC aggregates from `noreply-dmarc-support@`, so a generic `noreply`
test placed above the report rules claims them and files a report as `auto`.
Both kinds are non-forwarded, so nothing misrouted and only the label was wrong,
which is exactly the class of error that survives a review and is caught only by
counting the rows an `UPDATE` actually touched.

The rows already stored were reclassified with `handled_at` left null
throughout. Marking them handled would assert that a person read them and
decided; they leave the queue because they are finally classified correctly, and
those are different facts. The second is the one that should survive a restore.

### A daily check that only speaks when something needs a person

`/api/heartbeat` reports unanswered replies, reports pulled by the flag
threshold, bounces in the last day, and the size of the ledger. A count that
could not be read comes back null and is treated as a failure rather than a
zero.

**Its "waiting" predicate has to match `mail_inbound_waiting_idx`, and for a day
it did not.** The route counted every unhandled row regardless of kind, so the
dashboard and the daily mail disagreed about what was waiting, which is worse
than either being wrong alone. Both now read `handled_at is null and (kind is
null or kind = 'reply')`. Null is included on purpose: a row from before the
`kind` column was forwarded as human mail under the old unconditional rule and
is still someone's to answer.

**It mails only when a count crosses zero.** A daily "all fine" is an alert
nobody reads by the second week, which is worse than none because it feels like
being watched. And it never acts: it does not answer a reply, dismiss a flag or
re-send to a bounced address, because each of those is a judgement about
correspondence with a government body.

The questions live in the route rather than the scheduled job, because every one
of them needs the service-role key or the mail credentials, and putting them in
a GitHub Action means holding those secrets in a second place and rotating them
in two. The workflow holds one value and makes one request.

### Two deploy paths, and only one of them is git

`git push` deploys the site to Vercel and does **nothing** to Cloudflare, which
runs its own uploaded copy of `workers/inbound-email.js`. The two drifted apart
within a day and the gap was invisible: the site had the classifier while
Cloudflare was still forwarding every report. `scripts/deploy-worker.mjs` closes
that, refuses to upload a source missing its own guts, and fails loudly when the
upload returns without an email handler, because Cloudflare accepts a
handler-less worker happily and it then receives no mail at all.

Bindings are resent on every deploy, because a script upload **replaces** the
binding set rather than merging into it. Omitting them would strip `INBOUND_KEY`
and leave a worker that receives mail, cannot authenticate to the site, and
reports nothing, a failure that looks exactly like no mail arriving.

## Routing: `proxy.ts` rewrites everything, so non-page routes must be exempt

Next 16 **renamed `middleware.ts` to `proxy.ts`**. Same runtime, same matcher,
default export instead of a named one. That rename is worth stating plainly,
because it makes the file invisible to anyone grepping for `middleware.ts` and
to every answer written before Next 16.

The file rewrites any extensionless path to `/bn<path>`, which is how Bengali
keeps clean URLs while English is prefixed. The consequence is sharp: **a route
outside `app/[lang]` that is not explicitly exempted gets `/bn` stuck on the
front of it, `/bn/<route>` does not exist, and the route answers 404 while being
perfectly healthy.** Nothing in the build output looks wrong. `next build`
lists the route, the manifests contain it, and `next start` reproduces the 404,
which at least rules out Vercel.

That has now happened **four times**, each found by asking the live site rather
than by reading the file, so the exemption is one list and not one more `if`:

```ts
const LANGUAGELESS = ['/hit', '/step', '/data', '/api']
```

Each entry is a distinct failure and they are not interchangeable:

| Route | What the 404 cost |
|---|---|
| `/hit` | the visit beacon answered 404 to every caller while the visit table sat empty |
| `/step` | the form-step beacon. The worst *kind* of failure: it would not have lost data, it would have manufactured a **false finding**, showing every reporter abandoning at question one |
| `/data` | the matcher skips anything with a file extension, which looks like it covers the CSV exports — but `app/data/[set]/route.ts` strips an **optional** `.csv`, so the extensionless `/data/districts` is a supported form with no dot to skip on |
| `/api` | webhook receivers for Resend, ZeptoMail and Cloudflare. A provider reads 404 as a dead endpoint, retries a while, then **disables the webhook**. The loss is not one beacon but every delivery event and every reply, silently |

`scripts/route-guard.mjs` closes the class statically. It parses `LANGUAGELESS`
out of `proxy.ts`, walks every top-level directory under `app/`, and fails if
one holds a `route.ts` or `page.tsx` and is not exempted. `[lang]` and `xtx` are
the two legitimate exclusions. It runs inside `npm run verify`, so a fifth
instance cannot ship quietly. Same instinct as the AI key guard and the
overcharge rule living in both Zod and Postgres: **the rule that must not break
gets a second enforcement that does not depend on care.**

Diagnosing one of these from the outside, the response headers are decisive.
`x-matched-path: /404` means no route matched at all, which is this bug.
`x-matched-path: /data/[set]` means the route matched and the handler chose to
return 404, which is the keyed export behaving correctly for a stranger.
`x-vercel-cache: HIT` versus `MISS` separates a stale edge copy from a genuine
miss. The tool that actually found it was `next dev`, whose request log prints
`proxy.ts: 3ms` beside the request.

## Outreach is a registry, not a list of addresses

Reach is a **state per target**, and the state is the part worth keeping. The
upazila campaign learned that expensively: fourteen offices hard bounced, and
because `send-batch.mjs` keys idempotency on a slug being present in the
tracker, every one of them became invisible to every future run. The send log
recorded the wrong thing, so a failure looked exactly like a success.

`outreach/targets.json` records who to tell, why they fit, what draft exists,
and what happened. `scripts/targets.mjs` reports on it and sends nothing.

**Nothing in it is invented.** A target with no verified address carries
`contact: null` and a `needs` line naming what to find. A plausible guess that
bounces costs deliverability and teaches nothing, and an address that exists
only in a search summary is a guess with a citation attached. Three
civil-society contacts were taken from each organisation's own contact page and
the verification date recorded beside them.

**Organisational contacts only.** A named individual's personal address stays in
its vault draft and is referenced rather than copied, the same boundary the
BAIRA address list sits behind.

## The outreach letter, and why the paper matters

A pitch is read by an editor who receives a great many, decides in seconds, and
is deciding about a project they have never heard of. The paper has to do what
the words cannot: look like it came from somewhere that exists.

The first nine drafts went out as plain text carrying their own hard line
breaks, so a paragraph written at 72 columns arrived as a ragged column broken
mid-clause. That is not a formatting nicety. `lib/email/pitch.ts` renders the
paper: 620px letter, letterhead, rule, flowing paragraphs, signature.

**Paragraphs are reflowed, not preserved.** A blank line starts a paragraph; a
single newline inside one is only where the author's editor wrapped. A block
whose every line is short is a signature and keeps its breaks.

**The voice is the project's, never a person's.** `we`, not `I`. No personal
name, no family, closing `Sincerely,` then `somossha.me Associates` and nothing
after it. One draft opened "My brother and I built somossha.me" and signed with
a real name, addressed to a ministry programme. The operator's identity is not
part of the claim and putting it in that letter was a risk taken for nothing.

**No attachment.** `lib/mail.ts` already argued this for transactional mail: an
attachment from an unknown sender is the strongest spam signal a cold message
can carry, and a pitch in a spam folder is worth less than one nobody opens.

**No em dashes**, house style, and it matters more here than usual: an em dash
invites the long qualifying aside, which is the sentence an editor stops
reading.

## Nothing custom goes out unreviewed

`scripts/press-send.mjs` **previews by default** and sends only on `--send`.
The safe thing is what happens when you run the command; the irreversible thing
costs a flag. The previous shape sent the moment it ran, so the command to see
what a pitch looked like was the command that mailed a national newspaper.

**A preview is the real message.** Same renderer, same subject, same code path,
with only the envelope changed and the true recipient printed above it.
Reviewing plain text and shipping a designed letter is reviewing one thing and
sending another.

It also remembers what it sent, which it did not before: a re-run pitched the
same journalist twice. A preview never writes to the tracker, so previewing
cannot make a pitch look spent.

## Campaign mail cannot reach the transactional account

Resend's acceptable-use policy prohibits cold outreach to a scraped list, and
Resend carries this site's sign-in and right-of-reply mail. A campaign reaching
it does not fail politely: it risks the account, and losing the account takes
admin access with it.

Nothing prevented that except remembering a flag, and that had already failed
once: a campaign pinned to nothing spilled 200 cold letters onto Resend through
the fallback, silently, because a fallback that works looks exactly like a first
choice that works.

`SendOpts.kind` decides which accounts may carry a message. `campaign` refuses
Resend outright, including an explicit `provider: 'resend'`, which is a
contradiction rather than an instruction. Every outreach sender is tagged. The
fence was verified on real traffic: nine pitches went out and Resend recorded
zero sends in the same hour.

## Backups, because there were none

Supabase reports `"backups": []` with point-in-time recovery disabled on this
plan. **The database had no restore point at all**, and three directories
existed in exactly one place: `~/.somossha`, the project wiki, and the outreach
vault holding the BAIRA list and send tracker.

`scripts/backup.sh` dumps the database, archives those three, and writes one
AES-256 archive with the passphrase in the login Keychain. It carries
service-role keys and 2,711 personal addresses, so it is unreadable the moment
it leaves the machine.

**The primary destination is a plain directory, not iCloud, and that is not a
preference.** `~/Library/Mobile Documents` is TCC-protected and launchd does not
run with the Terminal's privileges, so the nightly job failed there with EPERM
while a manual run succeeded. A backup that only works when run by hand is the
backup you do not have. The iCloud copy is attempted and never fatal.

Full Disk Access was granted after the 2026-09-01 failure, so the offsite copy
now happens unattended: the 2026-09-02 nightly logged it at 03:10. A TCC grant
is not permanent, so `~/.somossha/backup.log` reverting to `NOT copied offsite`
is the signal it lapsed. Note also that iCloud is offsite without being a
separate identity, since the archive lands in the operator's personal Apple
account under an obvious filename.

`--verify` decrypts the newest archive and checks it unpacks, because a backup
nobody can restore is not a backup.

## The one-page form and the two-minute record (sessions 29 and 31)

The report form is one scrolling page. Eleven questions are required; the rest
live behind `<details>`. Sections stay mounted, and submission is still **one
`FormData` through an untouched server action** — the layout change never reached
`submitReport`'s contract, which Zod still enforces on the server.

Validation is run by hand in `formValid()` on submit, not by the browser. The
form keeps `noValidate` because `categories` and `officeId` leave in hidden
inputs, which browsers exempt from constraint validation, and a native submit
would make the server the reporter's first rejection. The action is dispatched
from `onSubmit` through `guarded()` rather than a form `action`, so a rejected
submission keeps every field — a complaint about a grievance is not something
anyone types twice. The step beacons survive under the same ids and fire on
first focus in a section, so migration 0029, `/step` and `npm run funnel` are
unchanged.

**The two-minute record (`/report/quick`) is a second door into the same
action.** Three questions — office, district, what happened — plus one number:
the amount for an overcharge, the days for a refusal or a wait. The subject and
narrative are written for the reporter, and the page imports `submitReport` from
`../actions`, so there is no second schema to keep in sync. Four defaults are
deliberate: evidence kinds default to `none` because a receipt is never
fabricated; refused/waiting count one trip when no days are given, an authentic
one-trip account rather than a guessed figure; `occurredOn` defaults to today;
and the generated narrative includes the reporter's typed figure and the office
name, so template output does not read as a form letter on the public page. The
report schema has no name, phone or IP columns, and the quick page gains none.

Outreach links navigate here with a prefill instead of a blank form:
`/report/quick?office=<id>&scenario=paid|refused|waiting&amount=<taka-or-days>&district=<id>`.
Scenario maps to a distinct wrong: paid → overcharge/received/money; refused →
ghush/denied/refused; waiting → delay/pending/runaround. Both `report/quick`
routes are prerendered statically like the rest of the app.

## The country-scoped read layer (0031)

Migration 0030 added `reports.country` so a US report can never be summed into
an Bangladesh ledger. 0031 makes the *read* layer agree with it, in one rule:

**Every published read is scoped to a country, default `bd`.**

- The Bangladesh views (`public_totals`, `district_totals`, `office_totals`,
  `category_totals`, `ranked_reports`) are re-created with
  `where country = 'bd'` and bodies otherwise byte-identical to the live
  0018/0019 versions — nothing a Bangladesh reader sees changes while the US
  tables are empty.
- US mirrors (`public_totals_us`, `state_totals_us`, `office_totals_us`,
  `category_totals_us`, `service_grid_us`, `ranked_reports_us`) mirror the BD
  read layer with `country = 'us'`. They are **inert**: no US rows exist,
  so they return all-zero aggregates, and no route reads them yet.
- `create or replace` never revokes: the BD grants made in 0011/0017/0018/0019
  survive, and dormant BD grants never granted the mirror views, so each `_us`
  view gets its own explicit `grant select … to anon`.

Sanity (all verified before commit): every created view is granted; lint clean;
nothing references a column 0030 did not add; single canonical `0031` file.

Why inert rather than hot: a migration applies only when an operator runs it.
The read layer is committed so a future app-code change can count on it, but
nothing active waits on it yet. Applying `0031` to the live remote is the
operator's next step; until then the BD site is unchanged by design.

## US counties, the level below the state (0032)

The BD read layer has two geography tiers, division and district, plus
free-text upazila below that (see "Upazilas: the level below the district"
above). 0031 gave the US edition its first tier — `district_id` reused as
`state_id` — which leaves it one tier coarser than Bangladesh: a report has no
way to say *which* New York county it happened in.

0032 adds the second tier, the same way: a plain `county_id text` column on
`reports` (no FK, matching how `district_id` itself is validated only at the
app layer against `lib/registry/geography.ts`), and `county_totals_us`, the US
analog of `district_totals` — grouped by `(district_id as state_id, county_id)`
the way `district_totals` groups by `(district_id, division_id)`.

`lib/registry/us-counties.ts` is the closed registry `county_id` values must
come from: 3,136 counties (and county-equivalents — parishes, boroughs, census
areas, independent cities) across 50 states + DC, sourced from
`github.com/rmsiddique/Pliho-Business-Management`'s `usa/<state>.json`, itself
built from USPS, the Census ZCTA-to-county Gazetteer and the HUD-USPS
ZIP-county crosswalk. Only geography crossed over — county name, one
representative city, state. That repo's `institutions` field (named
universities, hospitals, business listings) is a different project's own
curated data and was not copied.

The municipality/city tier below the county is **not** a third closed
registry. The source data gives one representative city per county, not every
incorporated place in it, and a US report should never be blocked by a picker
that is missing the citizen's own town the way a BD report is never blocked
by upazila (`upazila` being free text is exactly this same call, made in
0003). 0032 reuses the `upazila` column for it rather than adding a new one:
it was already nullable free text with no BD-specific constraint, and the
country-scoped views already know how to read one physical column two ways.

Inert, same as 0031: no grant was added for `county_id` (anon still cannot
write `country = 'us'` at all, so there is nothing to submit yet), and
`county_totals_us` returns all-zero until the US report form ships and rows
exist. Applying `0032` alongside `0031` is the same operator step, still
pending. Puerto Rico's 78 municipios are in the source data but not in this
migration or the registry, because `us-geography.ts`'s `StateId` union does
not include territories yet — add both together if that ever changes.

## The US surface has its own bilingual catalog, not a third BD language

`/us` was rebuilt from a bare placeholder (inline `<style>`, no shared
components, hardcoded light theme) into `app/us/[lang]`, English at `/us` and
Spanish at `/us/es`, mirroring BD's `bn`-at-root/`en`-prefixed split one level
down. It shares BD's real chrome — `Logo`/`Lockup`/`Mark`, `ThemeSwitch`,
`CopyGuard`, the `glass-bar`/`shell`/`.glass-soft` primitives from
`globals.css` — and nothing in its own copy calls it a "US edition"; it reads
as the same ledger, not a second, lesser product.

**Why a second i18n catalog (`lib/us-i18n.ts`) rather than adding `'es'` to
`lib/i18n.ts`'s `Lang`.** `Lang` is threaded through the entire Bangladesh
site: `generateStaticParams` in `app/[lang]/layout.tsx`, `proxy.ts`'s rewrite
rules, every BD component's `strings(lang)` call, `path()`/`swapPath()`'s
`/en`-prefix logic. Widening it would make BD's own build try to prerender a
Spanish page with no route, no translated content and no proxy rule for it.
`lib/us-i18n.ts` is a deliberate sibling: same shape (`LANGS_US`/`UsLang`/
`isUsLang`/`path`/`swapPath`/`strings`), completely separate `DICT`, so
neither language's build can corrupt the other's. `lib/us-format.ts` is the
matching sibling of `lib/format.ts` — Western thousands grouping and $ instead
of BD's lakh/crore and ৳, US Eastern-flavoured relative time instead of
Bengali numerals in Asia/Dhaka.

`ThemeSwitch` is the one BD component touched directly, and only by three
lines: its prop widened from `Lang` to `Lang | 'es'`, with the three control
labels inlined for `'es'` rather than importing a second catalog into a
component BD already trusted with one. Every other US page composes its own
markup with `lib/us-i18n.ts` strings rather than reaching into BD components
that assume `Lang`.

**Content that got real Spanish, and content that did not, yet.** The fee
charter (`lib/registry/us-charter.ts`) and the office branch headings/blurbs
(`lib/registry/us-offices.ts`'s `US_BRANCHES`) now carry full `es` fields —
the four services, their ~24 fee rows, timelines, caveats and source
citations are genuinely translated, not machine-filled. Individual office and
bureau names (`OFFICES` in the same file, ~100 rows) stay English-only: they
are official proper nouns that US federal agencies themselves keep in English
even on their own Spanish-language pages (USCIS's *sitio en español* still
says "USCIS"), and translating all of them accurately is real content work
worth doing as its own pass rather than guessing inline.

**What the homepage shows, honestly.** `app/us/[lang]/page.tsx` now reads
`fetchTotalsUs()` (`lib/db.ts`), a real query against `public_totals_us`
(0031) — the three ledgers are live numbers, not placeholders, and they read
zero today because zero US reports exist, the same `t.reports === 0` state
BD's own homepage handles. A "live feed" section sits where `LiveFeed` will
eventually go, with real empty-state prose instead of the component itself.

**What is deliberately NOT forked to `/us` yet: `LiveFeed`, `ServiceOutcomes`,
`TopReports`, `Charts`/`Donut`, `ChartCite`, petitions, and the team/flagged/
suggest/transparency-grid pages.** Every one of the four components pulls its
copy from `strings(lang)` in `lib/i18n.ts` and reaches several calls deep into
BD-only registries (`categories.ts`, `geography.ts`, BD `offices.ts`) —
forking them honestly means giving each one its own English/Spanish strings
and its own US-scoped data source, not a quick prop swap. Petitions have no
`country` column at all (`0007_petitions.sql` predates the regional split) and
no US categories taxonomy exists to hang a directory or a flagged-reports
queue on. None of this was faked with placeholder numbers or copy-pasted BD
content standing in for real US data; each is real, separately scoped work
for when the report form gives it something true to show.

## The US wrongdoing taxonomy, and the footer directory it unlocks

The operator's next ask was concrete: match the reference screenshot of the
BD homepage exactly, no Bangladesh section, same mechanism and purpose. Most
of that page's remaining gap turned out to be one thing — the footer's
category directory, which is most of BD's homepage by height — and closing it
did not require any report data at all, just a taxonomy.

`lib/registry/us-categories.ts` is cut from `lib/registry/categories.ts` the
same way `us-charter.ts` and `us-offices.ts` were: same eight groups, same 43
category ids, same `LossClass` union (imported as a *type* from the BD file —
a generic concept, not a Bangladesh fact, so importing its type carries no
runtime coupling). Nearly every category translates directly; a bribe, a
rigged bid, a captured regulator are not specific to one country's
government. The `hint` text needed two kinds of real change, not just
translation: Bangladesh program names (TR, KABIKHA, VGF, a "GD" at a police
station) became their closest US equivalents (SNAP, TANF, FEMA disaster
relief, a police report), and "Union Parishad"-shaped local government became
"a city or county government".

This unlocked three real, honest pieces at once, none of them waiting on the
report form:

- **`app/us/[lang]/c/[id]/page.tsx`**, 86 static pages (43 categories × 2
  languages), the direct analog of BD's `/c/[id]`. It reads real stats from a
  new `fetchCategoryTotalsUs()` (`category_totals_us`, 0031) rather than
  inventing them — currently all zero, same honest reason as the homepage's
  ledgers. No report-list section: BD's version lists reports in the
  category, and a list that can only ever render empty because no US report
  can exist yet is a stat box, not a list, so this version stops at the stats
  and an explicit "none yet" message instead of shipping a component built to
  hold rows it cannot have.
- **The footer's grid-matrix directory**, `app/us/[lang]/layout.tsx`: the
  same `rowsOf(4)` strict-row layout as `SiteFooter.tsx` (a `_browse` section
  plus the eight category groups), built inline rather than by importing
  `SiteFooter` itself, which is wired to BD's petitions/team/flagged links
  that do not exist here.
- **A real coverage line** in the footer rail — "43 categories of wrongdoing,
  across offices in 7 branches of government" — computed from
  `US_CATEGORIES.length`/`US_BRANCHES.length`, not copied text.

Also added: `fetchStateTotalsUs()` and `fetchOfficeTotalsUs()` (`lib/db.ts`),
reading `state_totals_us` and `office_totals_us` (0031). Neither is called
from a page yet — they exist so the next pieces (a state-level view, a
per-office transparency card) do not need a new migration to read what 0031
already publishes. `UsOfficeRow` is deliberately narrower than BD's
`OfficeRow`: no `noticesSent`/`replied`/`replyDays`, because the
right-of-reply pipeline (0019) has not been extended to the US surface, and a
transparency index computed over fields that do not exist would not be an
index, it would be zeros wearing a number's clothes.

**Still not built, and why each one is a separate task, not an oversight:**
the place-level transparency grid (`TransparencyGrid.tsx` is its own complex,
filterable component over BD-shaped place data), the `/explore` chart page
(`Charts.tsx`/`Donut` are `strings(lang)`-coupled the same way `LiveFeed` is),
petitions (still no `country` column at all), and "track a report"/"I was
served" (both need a real submitted report to track or confirm — there is
nothing for either page to do before the report form exists).

## The US report form (0033)

The report form is no longer a placeholder. `app/us/[lang]/report/page.tsx`
is a real, working submission pipeline — sibling of BD's **two-minute
record** (`app/[lang]/report/quick/page.tsx`), not of the eleven-question
full form. That was a deliberate match to BD's own product finding, not a
smaller ambition: the full form has never once been finished end to end (see
README's `/report` row), and the quick record is the version that works, so
the US surface's first form is the version already proven out.

**Same mechanism, every safety gate intact, nothing faked:**

- Rate limiting (`lib/ratelimit.ts`'s `allow('report')`) is reused unchanged
  — it is IP-hash bucketed, already country-agnostic, and sharing the bucket
  with BD is the correct abuse-prevention posture, not an oversight.
- The name-safety gate is **not** a port of `lib/model/names.ts`. That file's
  strongest rule, `lexicon-pair` (two common Bangladeshi names adjacent),
  depends on an exhaustive-enough name list to be worth building — defensible
  for Bangladesh's comparatively small, documented naming pool, indefensible
  for the United States, where "common names" spans every origin on earth and
  any hand-maintained list would quietly protect some names and not others.
  `lib/model/us-names.ts` keeps only the rules that do not depend on a name
  lexicon at all: a title before a token ("Mr. Alvarez", "Officer Chen", "Sr.
  García"), a title after ("Alvarez, Jr."), and "named X"/"se llama X". Same
  two-evidence-per-hit design, same "first line only" role (the
  `names_person` flag circuit breaker is still the second).
- Severity scoring, evidence weighting, and the citizen/public/hours
  arithmetic (`takaLost`, `daysLost`, `totalHours`, `countedUnits`,
  `evidenceScore`, `basisConfidence`, `deriveOutcome`, and `severity()`
  itself) are imported straight from `lib/model/report-fields.ts` and
  `lib/model/severity.ts`, not duplicated — none of those functions read a BD
  registry or a BD string, they operate on numbers and ids that mean the same
  thing in dollars as they do in taka. `RESULT_IDS`/`COST_IDS`/`ABUSE_IDS`/
  `BASIS_IDS`/`EVIDENCE_IDS` (`lib/model/service.ts`, `report-fields.ts`) are
  reused for the same reason: "received/denied/pending" and
  "money/refused/runaround" are not Bangladesh-specific outcomes.
- Evidence upload (`lib/evidence-store.ts`) and the best-effort receipt email
  are reused/adapted, not skipped — `receiptText()` in
  `app/us/[lang]/report/actions.ts` is a plain-text EN/ES receipt rather than
  a ported HTML template, because there is no `/us/[lang]/r/[id]` report page
  yet to link back to (see the deferred list above); the id and the recorded
  figures are enough for a "keep this" receipt on its own.

**Only `country` and `county_id` needed a new grant to be writable at all**
(`0033_us_report_grants.sql`) — every other column the form writes
(`division_id`/`district_id` reused for state, `upazila` reused for city,
`office_id`, `categories`, `narrative`, …) was already in anon's 0003 grant
list. `division_id` is written as the literal string `'us'`: it is `not
null` at the table level with no US meaning (0031's US views group by
`district_id`/`county_id` only, never `division_id`), so this is a harmless
sentinel, not a real value.

**Geography and office pickers are forks, not reuses**, same reasoning as
the office/where pickers throughout this surface: `UsWherePicker.tsx`
(state → county → free-text city) and `UsOfficePicker.tsx` (the same
grouped-then-searchable panel as `OfficePicker.tsx`, over `US_OFFICES`) both
build on the shared `Dropdown` component directly rather than forking it —
its only BD-coupled behaviour is a `noMatchLabel` default that every call
site here overrides explicitly.

**Verified against the live database, not just locally.** The migrations
that would make this form actually publish — 0030 through 0033 — have never
been applied to production (confirmed directly: `country` and `county_id`
don't exist as columns on the live `reports` table). A real submission was
tried through this session's local preview, pointed at the real production
Supabase project, and failed exactly where expected — "The report could not
be filed" — with a follow-up query confirming no row was written. Applying
0030-0033 live is what turns this from "compiles and fails safely" into "a
citizen can actually file one," and is an explicit ask to the operator, not
something done unprompted to a shared production database.

**Not built in this pass:** the full eleven-question form (service grid as
separate questions, hours breakdown, abuse detail, public-funds basis,
evidence file upload UI — the schema and action already accept all of it,
only the quick form's UI asks for a subset), and `/us/[lang]/r/[id]` (the
report detail/print page a filed report would link to).

## Homepage chrome for the sections that still have no data

The operator's reference (the BD homepage as a PDF) prompted a pass to close
the remaining visual gap between the two homepages without inventing any
data. Added to `app/us/[lang]/page.tsx`: `LiveCount` in the hero (reused
directly — it's a site-wide Realtime-presence counter, not country-scoped,
so widening its `lang` prop to accept `'es'` was a three-line change, not a
fork), a "Live" badge on "The complaints" matching BD's exact treatment
(pulsing dot, brand-tint pill), and a new "Getting served, measured" section
with the same empty-state copy pattern and "Add your own experience" CTA as
BD's `ServiceOutcomes` shows before its first row. All three are chrome over
the same honest empty states this page already had — nothing here reads a
number that isn't real. The donut/state-breakdown charts and the live feed's
actual filtering are still not built; see the deferred list above.

## The operator bypass moved off IP, onto a cookie

`REGION_ALLOWLIST` in `proxy.ts` was IP-only from the start, and the
operator's actual connection turned out to rotate through a CGNAT pool: the
allowlist was updated three times in one session chasing addresses that had
already changed by the time they were added. A static IP is not the right
credential for a connection that does not have one.

`proxy.ts` now has a second, durable path: visiting `/?ops=<SOMOSSHA_
OPERATOR_KEY>` once sets a one-year `httpOnly` cookie
(`somossha-op`) and redirects to the clean URL, stripping the secret out of
the address bar. Every request after that is allowlisted by the cookie
regardless of IP — checked in `isAllowlisted` before the IP list is even
consulted. `httpOnly` so no script on the page can ever read the cookie back
out; `Secure`/`SameSite=lax` because it only ever needs to travel to this
origin, on navigation.

**The key lives in `SOMOSSHA_OPERATOR_KEY`, an env var, never in this file**
— same rule the project already keeps for every other credential (`CLAUDE.md`:
"a credential in git is a credential to rotate, and this repo being private
does not change that"). `REGION_ALLOWLIST` stays as a fallback (dev/
localhost has no geo header to check at all, and a static IP still works
where one exists); it is no longer the only way in.
