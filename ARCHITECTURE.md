# Architecture: somossha.me

*Current as of 2026-08-26.*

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
| Mail | Resend, two sender identities |
| Hosting | Vercel, CLI-driven (no git integration) |

Dependencies are deliberately few. Search, QR encoding, charts and the block logo
system are all implemented here rather than pulled in, and each has a reason
recorded below.

## Files

```
app/[lang]/            every route, both languages prerendered
  page.tsx             victim count, three ledgers, live presence
  explore/             scatter, donut, bars, statistical patterns
  offices/             196 offices by branch + transparency index
  report/              two-step submission form + server action
  petition/            list, new (with report import), detail, filed PDF
  r/[id]/              public report, evidence, corroboration, ranking
  r/[id]/print/        submittable আবেদনপত্র with QR
  served/              the positive path: a visit that carried no accusation
  privacy/             what is stored, and what has no column at all
  track/  suggest/
proxy.ts               bn at the root, en under /en (was middleware.ts, renamed
                       in Next 16; same runtime, default export)
components/
  BlockGrid.tsx        the cube primitive (paint-order occlusion)
  Logo.tsx             solid-block logotype + isometric mark
  BlockMotto.tsx       the motto wall, settles and separates
  Charts.tsx           Scatter / Donut / BarList, server-rendered SVG
  MobileReportMenu.tsx the whole nav on small screens (client component)
  OfficePicker.tsx     type-to-search combobox over the office registry
  LiveFeed.tsx         newest reports, polled; cards or table; opens ReportPeek
  ReportPeek.tsx       one report read in place, over a blurred page
  ServiceOutcomes.tsx  the rates panel, and the denominator printed with them
  ServiceChip.tsx      "did they get served" / "what it cost" as chips
  EvidenceCard.tsx     one artefact; the sha256 sits behind a disclosure
  EvidencePicker · ReportActions · SignPetition · NewPetitionForm · LangSwitch · LiveCount
lib/
  nav.ts               the one nav list: header, footer and mobile menu read it
  registry/            geography, upazilas (509 rows), offices (+ escalation ladder + search), categories
  model/               report, report-errors, ledger, severity, transparency, patterns, contact
                       service.ts       the 4x5 grid, rates, and the charter gap
                       service-log.ts   the schema for a no-accusation visit
  search/              Bangla-aware normalisation, BM25 + fuzzy expansion
  evidence.ts          magic-byte sniff, re-encode, EXIF strip, watermark (+ bundled font)
  qr.ts                QR encoder (verified by npm run verify)
  i18n.ts              the bilingual dictionary
  ratelimit.ts         privacy-preserving buckets
  db.ts / db-admin.ts  anon client / service-role client
scripts/
  keys.mjs             generate the contact secrets
  qr-verify.mjs        round-trip every QR through an independent decoder
  i18n-check.mjs       fail on Bengali codepoints in English values
  watermark-verify.mjs render the mark and weigh the ink, so tofu cannot ship again
  evidence-check.mjs  prove the mark on the LIVE runtime, from a stored image's pixels
  en-scan.mjs          fetch live English pages, flag rendered Bangla
assets/fonts/          Noto Sans, ASCII subset, for the evidence watermark
supabase/migrations/   0001 → 0018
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

## Transparency index

`lib/model/transparency.ts`, method from Stanford CRFM's FMTI: many small checkable
indicators, four weighted domains, published **with** the per-indicator breakdown.

The guard: an office with fewer than 5 reviewed reports returns `sufficient: false`
and renders as "অপর্যাপ্ত তথ্য". An unreported office scores zero on every bad
indicator and would otherwise look perfect, which is the bug every naive version of
this index ships with.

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

**The brand spine.** A 3px brand edge down the left of every card, solid on a
new arrival and softened otherwise. Four columns of bordered rectangles read as a
grid of tiles; the spine is what makes them read as filed complaints.

**The photographs are on the card.** A card that says "Evidence" and shows none
is a claim the reader has to take on trust, so approved images are signed and
laid out the way a timeline lays them out: one fills the frame, two split it,
three put the first tall beside a stacked pair, four make a square. The frame is
a fixed 16/10 whatever the count, so one portrait photograph cannot stretch a
card to twice the height of its neighbours.

Three things about how they are fetched. They come from `evidenceThumbs()`, one
query and ONE batch signing call for the whole visible page, because the obvious
shape (`evidenceFor` per card) is a round trip per card and the feed holds
twenty. They are the 480px thumbnails, never the full copies, so a reader on a
phone connection does not pay several megabytes to look at a list. And nothing is
reserved before they arrive: `has_evidence` on the row is the reporter's own
declaration that a receipt exists, not a count of approved files, so a skeleton
drawn from it would collapse on the cards where the two disagree. Ids that come
back with no photographs are cached as empty, or every poll would ask again.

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

`lib/qr.ts` implements QR directly (byte mode, ECC M, versions 1–6): GF(256),
Reed–Solomon, block interleaving, eight masks with penalty scoring, BCH format
info. `npm run verify` round-trips every code through an independent decoder,
because a table typo yields a code that silently will not scan.

Note for anyone editing it: format info is specified as `(x, y)` while the matrix
is `[row][col]`. Transposing it produces perfect finder patterns that no decoder
can read.

The PDF is **not** generated by a PDF library. `/r/[id]/print` is a print-stylesheet
page saved through the browser's own engine. Every JS PDF toolkit either cannot
shape Bangla conjuncts or needs a hand-subsetted font, and a document handed to a
government office with broken যুক্তাক্ষর is worse than none.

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

## Rate limiting

Buckets are keyed by an HMAC of the client address under a pepper that **rotates
daily**. The raw address never reaches the database and yesterday's key cannot be
recomputed. Fails **open**: a broken limiter must not lock out real reporters.

The same construction keys one-vote-per-report and one-signature-per-petition.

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

Reports publish immediately. There is no reviewer, and a queue nobody staffs does
not protect anyone; it guarantees the counter reads zero forever.

Pre-publish review was not only about quality, though. It was the **editorial
diligence defence**: liability sits on the operator, and the no-names/no-faces
rules were enforced there. So the control moved rather than disappearing.

| Layer | Mechanism |
|---|---|
| Pre-publication | magic bytes, forced re-encode, EXIF stripped, rate limits |
| Truth | corroborate / dispute |
| Harm | one-click flag with evidence, public |
| Enforcement | a `FOR EACH ROW` trigger pulls the report when a reason crosses its threshold |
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

## Evidence integrity, and where the hash goes

The sha256 used to be printed across the face of every evidence card, which put
32 characters of hexadecimal where the caption belongs and made a page of
photographs look like a debugging view.

It is a verification tool for the rare reader checking a circulating copy, so it
now lives behind a disclosure in `components/EvidenceCard.tsx`: still complete,
still copyable, not shouted at everybody else. The watermark burned into the
pixels already carries provenance for every other reader, which is what that
control is actually for.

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

**Upazila stays free text** until a vetted 495-row list exists.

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

## Infrastructure

**Apex CNAME, not an A record.** `somossha.me` and `www` are CNAMEs to
`cname.vercel-dns.com`; Cloudflare flattens at the apex. Both are DNS-only because
proxying blocks Vercel's cert issuance, re-proxy after the cert exists and move SSL
to Full (strict) in the same pass.

**Send and receive coexist at different names.** Resend owns MX on
`send.somossha.me`; Cloudflare Email Routing owns MX at the apex. DMARC aligns
because DKIM is published at the apex.

**Accounts created from `ops@somossha.me`, in that order.** Mail was stood up first
so Vercel and Supabase could be registered from a domain address. They are the only
two pieces of this stack with no real-name tie.

**No git remote, on purpose.** Pushing to the operator's existing GitHub account
would link the platform to a real identity through the account graph.
