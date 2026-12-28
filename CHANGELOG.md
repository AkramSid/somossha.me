# Changelog

What changed, when, and why it mattered. One entry per working session.

**This file is maintained by hand and is the plan's record.** `SESSIONS.md` is
generated and counts effort; this one says what the effort bought. When a
session ends, add its entry here before writing the handoff, and keep the
newest at the top.

An entry earns its place by naming a **decision or a consequence**, not a diff.
"Fixed the button" belongs in a commit message. "The button could not report
failure, so a citizen's submission vanished silently" belongs here.

---

## Session 39, 2026-12-27

- **The videos change from text slides to a cartoon story.** 73.7% of viewers swiped
  past the slides. One recurring man now meets a broker who asks for too much, and
  the official fee is the punchline. The story is invented and says so on screen.
- **One video per topic, from now on.** The first cartoon was finished on land
  mutation before anyone noticed that topic was already our most watched video. It
  is not being posted. Titles are compared before a video is made, not after.
- **Ten of the 12 rights videos are scheduled**, 27 to 30 December. YouTube's daily
  limit stopped the last two.
- **The police clearance fee is in doubt.** The police portal removed its VAT notice
  and shows 1,500. We still say 1,725, on a news report of that notice, until the
  helpdesk answers.

## Session 38, 2026-12-24

- **The daily check said nobody was waiting when somebody was.** Someone had
  answered us under another channel's video that was never on the list of places
  we had replied. Both missing videos are on the list now, and if our own comment
  does not load on a listed video the check says COULD NOT CHECK, not fine.
- **TikTok is paused and YouTube is spaced out.** Twenty TikTok videos have four
  views between them and the cause is not known. On YouTube, views an hour fell
  after a batch went up at once. That may not be the reason, but new videos will
  be scheduled about four a day.
- **YouTube's upload limit is not a verification we forgot.** Its settings list
  channel history as the only requirement left. Clickable links in video
  descriptions wait on the same thing.
- The README and architecture notes said the repository was private and listed a
  national ID fee page that does not exist. Both corrected.

---

## Session 37, 2026-12-23

### Dependencies and access

- Next.js 16.3.3 to 16.5.3, with zod, sharp, semver and source-map-js. `npm audit` is clean.
- `traffic_daily` is no longer readable with the public key (migration 0036, applied).
- Migration 0035 is applied, so short-form opens are counted.

### One daily check, with no AI in it

- `npm run check` reads everything worth knowing each morning and says OK, NEEDS
  YOU or COULD NOT CHECK. It never posts. Its first run found that the health
  check had failed that morning, and that our driving page left out the total
  for two categories (5,305 taka), which our own video already stated.
- **The fee-source watcher took an error page for a changed page.** It now
  counts an HTTP error as a failed read.

### Reports from outside Dhaka, and passport fees

- **The place field no longer opens on Dhaka.** Anyone who scrolled past it filed
  against Dhaka without knowing. It now starts empty, a district is required on
  all four forms, and all sixty-four districts can be searched without choosing a
  division first.
- **Passport fees come from the current official page.** The old source was from
  2020, and four 64-page fees were missing.

**The site had been asking search engines to ignore it, and one published fee
was wrong.**

Every page without its own `alternates` inherited the layout's, and the layout's
say "this is the homepage". So all the fee pages, category pages and lists named
`/` as their canonical address and as their `og:url`. The first asks Google not
to index them. The second made a shared passport fee table preview as the front
page. The fee pages exist to be found and passed on, and could do neither.
`lib/seo.ts` now gives each page its own identity, and `npm run seo` asks every
URL in the sitemap whether it names itself.

**The driving licence fees were out of date.** The page said 2,542 from a
divisional office page stamped 2018. BRTA headquarters' signed schedule, updated
26 October 2026, says 4,557, with 518 or 748 for the learner. The old figure had
also gone out in public comments, which need correcting by hand.

**The short form could not be retried.** After one failed submission it told the
reporter to try again and then ignored the button. It also asked what they paid
and filed the whole amount as overcharge, so an official fee counted as a loss.
It now asks for the extra only.

**The short form's opens were never counted.** The beacon sent `quick`, and
neither the route nor `record_campaign` knew the word. The route does now;
migration 0035 is written and has to be applied by a person.

**What the traffic is.** In the 30 days to today: 9 visitor-days from Bangladesh
out of roughly 690. Most of the rest is the United States, China and Singapore
at about one page each. The September reading that the form is the binding
constraint rested on totals that included these, so it is unproven rather than
wrong. Read the country split before reading the funnel.

### Watching the fee pages properly

- **The watcher missed the police fee going from 1,500 to 1,725 taka.** It was
  fingerprinting a redirect stub, and it never looked at amounts. It now follows
  the redirect and keeps every sum of taka on the page. With the old 1,500 put
  back in its memory, it reports the change.
- **Three official pages show a script nothing**: the passport fee page and both
  Dhaka North pages. They used to count as "unchanged". The daily check now says
  COULD NOT CHECK for each, and someone has to open them in a browser.
- The daily check follows all twenty TikTok videos. A caption's subject is the
  word that comes first, so a police clearance text that mentions a passport is
  checked against the police fee.

### The health check that failed four days in ten

- Forty of the last hundred runs failed on a database read that did not come
  back. A hundred reads by hand all worked, so the cause is still unknown. Each
  read is now tried three times, and a failure names the read and its status.

## Session 35, 2026-09-23

**The US surface is removed. The product is Bangladesh only — an operator
decision, taken one session after it was built.**

Session 34 shipped `/us` and `/us/es`: a parallel build of this product with
its own geography, its own 43-category taxonomy, its own bilingual catalog and
a working report form. All of it is now deleted — the route tree, both
components, seven registry and model modules, seven `_us` database reads in
`lib/db.ts`, and the `'es'` arms that `LiveCount` and `ThemeSwitch` had grown
to serve it. About 6,300 lines.

**The operator bypass went with it, deliberately.** `proxy.ts` had grown a
region allowlist and then a `/?ops=<SOMOSSHA_OPERATOR_KEY>` cookie whose only
purpose was letting the operator cross between two regions. With one region
there is nothing to bypass, so the mechanism is removed rather than left as
dead code holding a live credential path. `proxy.ts` is back to the BD-only
form that shipped for most of this project's life.

**Production never held a US object, so removing the surface needed no
database work against it.** Migrations 0030-0033 were written but never
applied live — the US report form failed cleanly at the database write, which
is the correct way for it to have failed. The new migration 0034 drops the US
views, the `county_id` column, its index and the anon grants 0033 added, and
every statement in it is `if exists`, so it is a no-op against production and
a cleanup against a database rebuilt from the ledger. Same end state either
way, no operator step required.

**`reports.country` and the eight BD view guards stay.** The column is `not
null default 'bd'` and 0031's `where country = 'bd'` clause means the published
ledgers read BD rows only regardless of what anyone inserts later. Both are
integrity guarantees for the Bangladesh numbers, not US scaffolding, and
removing them would mean recreating eight views against production for no
gain. The CHECK still admits `'us'`; narrowing it would rewrite the table every
BD report lands in to delete one string from one constraint, which is not a
trade worth making.

Session 34's entry below is left exactly as written. It describes what the
repository contained on that date, and a changelog that gets rewritten when
its author changes their mind is not a record of anything.

## Session 34, 2026-09-23

**The US surface stopped being a skeleton and became a second working ledger:
its own geography, its own taxonomy, and a real report form — still silent
in production only because the migrations that would let it write haven't
been applied yet.**

`/us` was a bare placeholder from session 33: its own inline stylesheet, no
shared components, no data below the state tier. It is now a parallel build
of the same product, not a smaller one. `lib/registry/us-counties.ts` closes
the geography gap (3,136 counties across 50 states + DC, sourced from a
sibling project's zip-code data — geography fields only, its business data
was never copied). `/us` and `/us/es` are real routes now, English and
Spanish, with their own bilingual catalog kept deliberately separate from
BD's `lib/i18n.ts`: that type is threaded through the whole Bangladesh
build, and widening it would have made BD try to prerender a language with
no route for it. The 43-category, 8-group wrongdoing taxonomy
(`lib/registry/us-categories.ts`) is a real adaptation, not a copy —
Bangladesh program names (TR, KABIKHA, VGF) became their US equivalents
(SNAP, TANF, FEMA relief) rather than a literal translation — and it drives
86 static category pages plus the footer's full grid-matrix directory.

The report form is the consequential piece. It mirrors BD's two-minute
record, not the eleven-question form, because BD's own funnel data says the
full form has never once been finished — building the US surface's first
form as the version already proven out was a product decision, not a
smaller ambition. Every safety mechanism carried over deliberately: rate
limiting reused unchanged, severity scoring and the citizen/public
arithmetic imported straight from the existing pure functions rather than
duplicated. The one piece that could **not** carry over as a straight port
is the name-safety heuristic: BD's strongest rule leans on an exhaustive
list of common Bangladeshi names, which has no honest equivalent for how
diverse US names are, so `lib/model/us-names.ts` keeps only the
lexicon-free rules (a title before or after a token, "named X"/"se llama
X") and drops the rule that doesn't transfer rather than building a list
that would quietly protect some names and not others.

**Verified against production, not just locally.** A real test submission
was made through a local preview pointed at the live Supabase project
specifically to prove the pipeline fails cleanly at the database write and
nowhere else — it did, and a follow-up query confirmed zero rows were
written. Migrations 0030 through 0033 have never been applied to
production; that is now the single blocker on a citizen actually being able
to file a US report, flagged directly rather than applied unprompted to
shared production data.

Also this session: the operator's region-bypass (`REGION_ALLOWLIST` in
`proxy.ts`) needed updating three times in one day chasing IP addresses on
a connection that turns out to rotate through a CGNAT pool. Replaced with a
cookie set by a one-time secret link, which survives IP rotation entirely —
the right fix, found only after the IP-patching approach had visibly failed
enough times to be worth questioning.

## Session 33, 2026-09-20

**The pourashava round shipped, and ZeptoMail's delivery blind-spot was closed
for good.**

86 letters to municipal mayors/administrators went out 2026-09-20 (02:39→02:49
UTC, all ZeptoMail, zero failures), reaching 86 of the 130 portals in the
national directory. The addresses were read off each portal's own officers
page and scored by designation — প্রশাসক/মেয়র 5, executive office 4, general
contact 3, junior officer 0 — with the two Bangla scrapers already known to
lie handled explicitly: JS `\b` is ASCII-only so প্রশাসক is matched by phrase
with a deputy-blocking lookbehind, and the portals' `<wbr>` tags split
addresses so tags are stripped before extraction. One scanned row was rejected
on the send-side allowlist for sitting on a typosquat domain (`gtmail.com`):
unverifiable as a mayor's own mailbox, not guessed. A backfill pass re-probed
every excluded portal's `/pages/officers/<slug>` profiles; all 404 or show a
blank ইমেইল field, so the 43 exclusions are final until the portals change.

The real consequence is the sweep. ZeptoMail's token is send-only, so until
now a ZeptoMail hard bounce was invisible forever — the tracker records what
the API accepted. This session found that the provider reports problem mail
back to ops@ with a VERP return-path `ops+<uuid>@bounce-zem.somossha.me`, and
the uuid is the message-id token the tracker already stores at `.m1.<uuid>.`.
`ps-sweep.mjs` reads the inbound table, matches bounces and replies to rows,
and stamps `bouncedAt`/`repliedAt` — read-only unless `--write`. That
correlation is retroactive: the DC, MP and DJ trackers (all ZeptoMail) are
observable the same way if they ever need it. The pre-send description of
tracking was "machine mail and previews only"; the post-send reality is that a
bounce now gets named by address.

---

## Session 31, 2026-09-16

**The report form's 0-filings run got a second door into the same ledger: a
two-minute record.**

The funnel's number that never moves is 0 filed — 319 landings, 33 form opens,
none finished. Eleven required answers is the schema, not a UI default, and the
one-page redesign already got everyone past where the old wizard lost them,
only for them to stop at the end. So instead of shrinking eleven answers, this
adds a page that asks THREE questions (office, district, what happened) and
ONE number, and builds the subject and narrative from the office registry and
the figure the reporter typed. The full form stays; this is a second path into
the same `submitReport` action and the same schema, so a quick record feeds the
identical ledgers, rates and the service grid. No second model, no way for the
two doors to drift apart.

Three honesty decisions on the way in. The narrative carries the amounts and
office names the reporter gave, because a sentence stripped of the figure reads
as a template and a template is what nobody believes. Evidence defaults to
"none" rather than fabricating a receipt. And the refused/waiting paths count a
single trip when no day count is given — the authentic trip count, not an
invented loss.

Prefill comes in the URL (`?office=&scenario=&amount=&days=&district=`), so an
outreach comment or a fee page can hand over a half-finished record instead of
a blank page. The homepage carries the two-minute strip above the data feeds.

---

## Session 30, 2026-09-15

**The funnel moved for the first time, and the fee pages are now instrumented
as the search machine they were built to be.**

`npm run funnel` since the handoff: 253 → 319 landings, 20 → 33 form opens,
still 0 filed. The numbers that matter are the source rows and the step
counters. **Every `/fee` source converts land→form at 100%** — passport 3/3,
mutation 3/3, driving 2/2, birth 1/1, holding-tax 1/1. And the step counters
that had read zero since migration 0029 now show real people reaching `which
office`, `what happened`, `evidence` and `review and send` before stopping. The
redesign held people past the point where the old form lost everyone; nothing
files yet, but the shape of the loss is finally measurable rather than absent.

Two changes, both about the fee pages rather than new reach, because the fee
pages are the only part of the site that brings users by itself:

**The seventh service: police clearance certificate.** 1,500 taka, verified from
the police's own portal (`pcc.police.gov.bd`), treasury challan code
1-7301-0001-2681, no published day count, passport must hold 3 months and match
your present address. The finding worth keeping: **search still surfaces 500
taka** — the old figure, on stale blogs and even some current guides. The portal
says 1,500, and both the figure and the discrepancy are on the page, because the
gap between what search says and what the office says is the disease this
project is built to expose, now published about a police service rather than
only reported by it.

**FAQPage structured data on every fee page.** The question the pages exist to
answer — "X এর নির্ধারিত ফি কত?" — can now surface as a rich result rather than
a blue link. It is generated from the same registry rows the table renders, so
it cannot drift from what a visitor sees. Cost: one static script block. This is
the distribution mechanism of the fee pages (rank in Bangla search) getting
tighter rather than wider.

Neither change touches the operator-gated levers — the Reddit paste, the Quora
answers, the NID calculator — which remain the only things that produce
immediate traffic.

---

## Session 29d, 2026-09-11

**Two more services, and one of them is published as an absence.**

Came out of reading Reddit: three live r/Dhaka threads are about trade licence
and holding tax and none was answerable, because the registry had no figures.

**Holding tax** is complete from DNCC's own service page: 12% a year of assessed
annual value residential, 23% commercial or industrial, 90 days to fix the
assessment, plus the statutory hooks and the 7 days a hearing notice must allow.

**Trade licence** is the interesting one. DNCC publishes the timeline, 3 working
days, and that an auto-generated licence issues the moment payment clears for
anything not risky or publicly sensitive. It does **not** publish the amount.
Its own page says only "the fee prescribed under section 10(4) of the City
Corporation Model Tax Schedule, 2016".

So the fee row reads "not stated on the office's own page". That is the honest
answer and it is also the finding: a citizen who wants the price has to go find
a schedule, and a service whose price is not written in public is the easiest
kind to be overcharged for. Publishing the absence beats omitting the service.

Rule F2 held again: the 7+2+3 breakdown of that 12% circulates in search
summaries, is on no reachable government page, and is therefore not on the site.

### And the room ranking was wrong

`campaign-citizens.md` §H ranks r/bangladesh first on size. Reading all three
rooms says size was the wrong measure. r/bangladesh passport traffic is mostly
diaspora. **r/Dhaka and r/Chittagong hold the people standing at a counter**,
and **driving licence, not passport, is the densest grievance topic**: six
threads in a month, a দালাল in almost all of them, and a published fee that
nobody in any of them knows.

---

## Session 29c, 2026-09-11

**The site now answers a question before it asks one, which is the first time
it has had anything to offer a stranger.**

### The real diagnosis was distribution, and it was not a channel problem

Every growth idea in the file assumed the problem was reach. It was not. The
site asked a stranger to trust an anonymous page about a government office and
perform an act that 89.7% of people who paid a bribe never perform, in exchange
for nothing, and it had nothing to show them until other people had already
filed. That converts at zero on any channel, which is exactly what four
campaigns and 3,591 letters measured.

A ledger is worthless at zero rows. That is not a flaw in this ledger, it is
true of every ledger, and it is the cold start problem stated plainly.

### So the ask is inverted

`/fee` publishes what each service officially costs and how long it officially
takes. The most-searched Bangla question about every one of these services is
কত টাকা, কত দিন; nobody publishes a clean correct answer; and the top-ranking
Quora answer for the passport version is wrong on the fees **and recommends
using a দালাল**.

The visitor now arrives for a selfish reason and gets what they came for. The
report is the second step and reads differently because of it: you have just
read the official number, now tell us the real one. That is ten seconds of
context they already hold, rather than an appeal to civic duty.

It also makes the site useful at zero reports, which is the only way out of the
cold start, and it means the gap between the printed figure and the real one is
finally publishable. `charter_gap` and `reports.charterDays` have been
collecting the second half of that comparison since migration 0017 with the
first half never published.

### Four services, and the sourcing rule is the product

passport, birth registration, land mutation, driving licence. Every figure from
a government source with that source's own date recorded beside it, per rule F2.
`land.gov.bd`'s own live fee page turned out to be the best source of the four.

Where a source page is old the page says so in its own words rather than hiding
it: the passport fee table is stamped 2020 and the BRTA one 2018, and both tell
the reader to confirm at the payment screen before paying. **A figure without a
checkable source is the thing this project exists to argue against**, so
publishing one unsourced here would be the same failure in our own voice.

Ranked 0.9 in the sitemap and placed second in the nav, because it is the only
page built to be found rather than read by somebody already here.

### And the Quora drafts were repointed at it

Answers 1 and 2 now link to `/fee/passport` and `/fee/birth` rather than
`/report`. A link to a complaint form under a question asking "কত টাকা লাগে"
does not answer the question, which is the link-drop F1 warns fails completely.
A link to the official fee table **is the answer continuing**, and the report
ask sits at the bottom of that page where it costs the Quora answer nothing.

---

## Session 29b, 2026-09-11

**The form is now one page and eleven questions, and the rule that said not to
touch it was set aside on purpose.**

### The wait-for-counters rule had become self-defeating

The standing decision since session 28 was: do not redesign the form until the
per-step counters have data. That was right when it was made and wrong by
today, for a reason worth writing down. The counters only fill if a reporter
gets far enough to trip them. Nobody was getting that far, so waiting for data
was waiting on a condition the form itself prevented. A rule that can never
discharge is not caution, it is a deadlock.

The operator set it aside explicitly. This is not a quiet override.

### The diagnosis was in the schema the whole time

`lib/model/report.ts` requires eight fields, then three refinements add at least
one counted unit and, for any counter category, a `serviceResult` and a
`serviceCost`. **Eleven answers.** The form was showing about twenty-seven
fields across six steps to collect them, and three of the six steps held no
required field at all.

So the counters were never needed to know the form was too long. They were only
needed to know *where* it was too long, which is a different and much less
urgent question when the answer to "how much of this is necessary" is under half.

### What changed

One scrolling page. The eleven on screen, everything optional behind a
`<details>` toggle. The optional fields are **not** deleted and **not**
conditionally rendered: a closed `<details>` keeps its children in the DOM, so
`new FormData(form)` still collects anything typed and then re-closed, and a
reporter giving the full breakdown loses nothing. All 28 field names are
unchanged and the server action's contract is untouched, verified by diffing the
name attributes before and after.

**Two things that must not be undone.** Nothing required may move inside a
`<details>`: the browser silently refuses to submit a form holding an invalid
control it cannot focus, which is exactly the trap the old `hidden` panels set
and cost a session to find. And the form keeps `noValidate`, because
`categories` and `officeId` both leave in hidden inputs and browsers exempt
hidden inputs from constraint validation entirely.

### The funnel survives, and now measures something better

Same beacon, same ids, same migration 0029, so `npm run funnel` is unchanged.
The beacons now fire when a reporter first puts a cursor in a section rather
than when they press Next. `onFocusCapture` and not an IntersectionObserver on
purpose: scrolling past a question is not answering it, and an observer would
report the last section as reached by everyone who flicked to the bottom to see
how long the form was.

---

## Session 29, 2026-09-11

**The registry was pointed at the right services last session and the words
around it were not, so the site still read as a land site to everyone who
could read.**

### The copy was still telling a passport applicant to go away

Session 28 fixed `COMMON_OFFICES`, the aliases and the default. It did not
touch the sentences. Every worked example a first-time visitor met was still
about land: the office search suggested "দুদক, ভূমি, পুলিশ", the subject line
placeholder was a namjari overcharge, the role example was a surveyor, the
specific-office example was a sub-registry, and the served form's service hint
ended on নামজারি. The field branch blurb led with ভূমি and put পাসপোর্ট fourth.

That is the same error as the office default, one layer up, and it fires
earlier: the default mis-attributes a report that someone already decided to
file, while the copy decides whether they start. A visitor holding a passport
problem reads a namjari example and concludes the site is not for them.

Ten strings in `lib/i18n.ts` and the field blurb in `lib/registry/offices.ts`
now lead with passport, NID and birth registration. Land stays, not first.

**This is explicitly not a form redesign.** No field, step, validation or layout
changed, so the standing rule that the wizard waits for step counters is intact.
The same narrow reading was applied to the registry fix last session.

### The funnel was read first, and nothing had landed

230 landings, 20 form opens, 0 filings. Step counters all zero, so no reporter
has opened the form since migration 0029 shipped. The session 28 smoke-test row
stayed deleted and the counters read clean, which is the thing that had to be
confirmed before any number here could be trusted.

Four new landings overnight and no new form opens. Too small to mean anything,
and recorded only so the next session does not read it as a change.

### Three Quora answers drafted, and rule F2 paid for itself immediately

Drafts live in `~/second-brain/raw/Somossha Outreach/quora-bangla-answers.md`
with a `.docx` beside them. Unposted, and posting stays a human act from his own
account. Passport fee and delay, birth certificate correction, and where the
complaint ladder actually goes. Each carries its own `?src=` so the funnel can
tell them apart.

**Every figure was pulled from a government source before the answer was
written, and the rule caught a real error.** A general search for birth
registration fees returned the old regime: 10 and 20 টাকা for corrections, 5
or 10 টাকা per year of delay. The Registrar General's own schedule says the
correction fee is 100, other information 50, registration free for 45 days,
and the replacement certificate after a correction free. An answer written from
the search summary would have put a wrong number about a named government
service onto a page that ranks in Google Bangla, permanently, and handed any
office a free reply.

The verified figures are recorded in `campaign-citizens.md` section F2a with a
source URL and that page's own date beside each one, which is also the seed for
the official-baseline feature in `TODO.md`.

Two honest gaps, both written down rather than filled in: the passport fee
table is confirmed on one government page whose stamp reads 2020, with four
other regional sites swept and none publishing it, so the amount has to be
confirmed at the payment screen before answer 1 goes up. And **NID has no
answer at all**, because its fee lives behind a calculator that demands an NID
number and a CAPTCHA, and a blog figure is not a charter.

---

## Session 28, 2026-09-10 → 09-11

**684 government offices now hold a letter, and the measurement that came back
says the letters were never the problem.**

### The district round went out, all 64, and the addresses were read

`scripts/dc-send.mjs` sent one letter per district, 64 unique addresses, 64
unique message ids, zero failures and zero bounces. Every address came off that
district's own `/pages/officers` page rather than a pattern: four legacy
spellings — `dcchittagong`, `dccomilla`, `dcjessore`, `dckhagrachari` — survive
in the list and are the proof.

The letter drops two claims the UNO letter made and could not keep. It no longer
says names are not published, because there is no general pre-publish review,
only a narrow names gate; the honest form is that we do not *ask* for a name and
remove one when told. And it no longer says the office's reply cannot be edited,
because `reply_body` is a plain column the service role can rewrite — that was a
policy promise dressed as a technical guarantee.

### The ledger was asked a question before the round went out, and answered

219 landings, 19 form opens, **0 filings, ever**. The single report in the
database does not register as `filed`, so it arrived by script. No member of the
public has ever completed a report.

8.7% land→report is reasonable intent. The entire loss is inside the six-step,
~30-field form. That reframes the project: reach is not the binding constraint
and another outreach round does not touch the thing that is.

### So the form got counters instead of a redesign

Migration `0029` widens `record_campaign` to the wizard's own steps and
`app/step/route.ts` records arrival at each, at most once per tab. It is
deliberately **not** `/hit`: that route also records a visit and an hourly
pageview, so per-step calls would have counted one reporter as six visitors and
grown the landing denominator faster than the funnel dividing into it.

0028's privacy shape is unchanged and is the reason this is six counters rather
than a session. No hash, no ordering, no timestamp finer than a day. "Reached
the evidence step at 14:02 and filed at 14:05" identifies a person to anyone
holding the report, and that is the one trail this project must not keep.

### The beacon shipped 404ing, for the fourth time in the same way

`proxy.ts` rewrites any extensionless path to `/bn<path>`, and `/bn/step` does
not exist. The route was in the manifest, the build was clean, and it answered
404 to every beacon. `/hit` lost every visit this way; `/data/<set>` lost every
extensionless export link; `/api/*` would have had Resend and ZeptoMail disable
the webhooks after enough 404s.

This one would have been the worst to read rather than merely to lose: the
funnel would have shown every reporter abandoning at the first question, which
looks like a finding. Each of the previous three was caught by asking the live
site. `scripts/route-guard.mjs` asks the source, and runs in `npm run verify`.

### Never run `supabase db push` on this project

`supabase migration list` reports `remote: ""` for all of 0001–0029: the remote
has no migration history at all, because every migration to date was applied by
hand. A push would replay all of them against a database that already holds
those objects. 0029 was applied with `psql` against the pooler URL and verified
from `pg_get_functiondef` rather than assumed.

### Land is the wrong service, and the office picker was built around it

Three independent sources landed on the same finding on the same day. TIB's
June 2026 household survey ranks **passport and BRTA above land** for bribery.
The largest single-service citizens' group in the country is a 435K-member
passport group. And across every Bangladeshi Reddit room, `নামজারি`, `namjari`,
`AC Land`, `tahsildar` and `land mutation` return **zero hits** — while NID,
passport, birth certificate, trade licence, holding tax and driving licence are
what people actually write.

The registry had this backwards in two ways that a reporter would feel:

- **`COMMON_OFFICES` led with the two land offices and omitted the NID counter
  entirely.** That list is what the office field shows before anyone types, and
  `rank()` promotes anything on it a whole tier, so it decided both what was
  browsed and what was found. Reordered to lead with passport, NID, union
  parishad, BRTA and city corporation. Land stays on it — it is a real
  grievance — just not first.
- **No office answered to the words people use.** `জন্ম নিবন্ধন`,
  `ট্রেড লাইসেন্স`, `হোল্ডিং ট্যাক্স`, `ড্রাইভিং লাইসেন্স` and `NID` all
  returned nothing. Someone searching for their own problem in their own words
  got an empty list and no way to know the office was in there under another
  name. Aliases added to six offices; all eleven test terms now resolve and
  `নামজারি` still reaches the union land office.

**The office field also stopped pre-selecting the union land office.** It now
starts empty. A default on a required field is not a convenience, it is a
report filed against an office the reporter never named, and in this case an
office in the service class they were least likely to be complaining about.
Because the chosen id leaves in a hidden input, and browsers exempt hidden
inputs from constraint validation, both stepped forms needed an explicit check
or the reporter would sail past the question and be thrown back to it from the
submit button at the end.

---

## Session 27, 2026-09-03

**The editorial-diligence defence exists in code now, and the app no longer
mails a real-name domain.**

### A report that looks like it names a person no longer publishes itself

Since migration `0010` a filed report was public the instant it was inserted,
with no human in the loop and no detection of any kind. Under Cyber Security
Ordinance 2025 s.25 that exposure sits on the operator personally, not on the
reporter. It had been harmless only because nobody had ever filed — and the
next task on the list is to send citizens here for the first time.

`lib/model/names.ts` now runs at submit. If it finds a probable personal name
the report is written `state='unverified'` and everything else publishes
instantly. **This needed no migration**, which is the interesting part: the
holding state predates `0010`, every published policy in `0011` already
excludes it by name, the flag trigger already refuses to lift it, and `/track`
already had a `stateHeld` string and a legend row for it. The entire held-report
surface was already built with nothing capable of producing the state.

The gate writes through the service role, because `state` is deliberately not
in anon's insert grant. That makes it **fail closed** — the opposite call from
`writeSeverity()`, which is best-effort. A missing service-role key there costs
a ranking; here it would cost the operator the legal defence, so a submit that
cannot reach the admin client is refused rather than published.

**The heuristic is tuned for precision and lets a bare given name through.**
Every rule demands two pieces of evidence, because one lexicon hit means
nothing in this corpus — সরকার is the government, ইসলাম is a religion, রায় is a
verdict, হক is an entitlement. Holding everything was the alternative and it
rebuilds the unstaffed queue `0010` deleted, which guarantees the counter reads
zero forever. `npm run eval:names` fixes the trade in place: any miss fails the
run, false alarms get a budget of three.

`npm run held` is the console — list, read, publish, or drop with a reason. It
is a script and not a page for the same reason `npm run flags` is, only more
so: that tool decides whether an accusation *stays* visible, this one decides
whether one *becomes* visible. There is no `--publish-all`, and it cannot edit
a citizen's words — a ledger that rewrites complaints before publishing them is
not a record of what people said.

Wiring the UI turned up **a live false statement to every reporter**: the submit
confirmation had been promising "no figure enters the public ledger until that
review is complete" since the day `0010` removed the review. `TODO.md` had
recorded two *code comments* making that claim being corrected and missed the
one a citizen actually reads.

### The firewall violation open since session 22 is closed in the code

The admin second factor mailed `a personal address` — a real-name domain and an
anonymous one joined by a live code path inside one Resend account. Both links
now go to `ops@somossha.me`.

**It stopped being a second factor, and admitting that is the change.** The
first replacement was `admin@somossha.me`, which forwarded to the same mailbox
as `ops@`. That is the appearance of a second inbox without the fact of one, and
it cost a hand-made Cloudflare route that would have made sign-in *impossible*
rather than weaker if anyone forgot to create it. Collapsing to `ops@` removed
the route and changed the security not at all — which is the tell that the extra
address had never been buying anything. The claim "a single compromised inbox is
not enough" is retired rather than reworded. What survives: two distinct
30-minute tokens, so one link leaked alone is not a session. Against anyone
holding the mailbox, nothing.

### Moving the sign-in to ops@ surfaced a live credential leak that predated it

Mail to `ops@` is recorded by the inbound worker into `mail_inbound.body_text`.
So the sign-in link mailed there was written to the database verbatim, breaking
the rule both token tables rest on: only a SHA-256 is ever stored, and the raw
value "exists in exactly one place, the email it was sent in."

**The worse case was already running and had nothing to do with the admin
portal.** An office answering a right-of-reply notice normally quotes the
original underneath its answer, and that original carries the reply token — a
single-use bearer credential that **never expires** and lets its holder publish
an official reply in that office's name.

**Corrected later the same day, by counting instead of reasoning.** This entry
first said "every such reply has been storing one", and the commit message still
does. It has never happened: `reply_tokens` holds 0 rows, so no notice has ever
been sent, and 0 of the 53 rows in `mail_inbound` carry a token. Every one of
those 53 is machine mail — DMARC reports, ZeptoMail notifications, this site's
own heartbeat. Not one office, agency or outlet out of 3,197 letters has
replied, so the loop existed and never closed. The fix stands; the urgency does
not, and the deadline for redeploying the worker is the first notice.

Stripped now by shape, `?t=` followed by 43 base64url characters, in
`workers/inbound-email.js` and again in `app/api/inbound/route.ts`. The
duplication is deliberate: the worker is pasted into a Cloudflare dashboard by
hand, so its deployed copy can be older than the repo, and the endpoint is the
boundary that actually writes the row.

Existing rows were not rewritten. The SQL is in `TODO.md`, and it matters for
the reply tokens rather than the sign-in links, which expired in 30 minutes.

**The generalisable lesson**, and it is the third silent failure of this kind
this project has had: *"the raw value exists in exactly one place" is a claim
about every path that writes, not only about the path that mints.* Mailing a
credential to an address the system also ingests closes that loop, and nothing
reports it.

**Still open, and it is the account rather than the code:** one API key and one
billing record hold both domains. Not a leak in a request any more, but a leak
in a vendor's records.

### The bounce record in the handoff was stale

`SESSION_CONTEXT.md` §2 said the 14 hard bounces were "still not re-sendable".
Commit `33a46f6` landed after that handoff and added `retryable()`, so a bounced
slug is reconsidered — but only at an address that differs from the one that
bounced. What is missing is 14 better addresses, not code. `TODO.md` had this
right; the handoff did not.

---

## Session 26, 2026-09-02

**The campaign reached 367 offices, not 486, and the site has never once been
shown to a citizen.**

### The tracker was recording acceptance and calling it delivery

`outreach/tracker.json` stored what the Resend API accepted, which is a
different event minutes earlier than delivery and never carries a hard bounce.
Fourteen letters failed and every one of them still read `sent`. Because
`send-batch.mjs` keys idempotency on a slug being *present* in the tracker
rather than on its state, those fourteen offices were skipped by every future
run and invisible to every count.

Swept twice, read-only first and identical both times: **367 delivered, 14
bounced, 105 unknowable.** The 105 are ZeptoMail, whose ids are opaque and whose
token is send-only, and they keep `sent` rather than being upgraded to a guess.
An absence of evidence must not read as evidence of delivery.

Correcting the record does not requeue anybody. That still needs new addresses
and a change to what `send-batch` considers already-done, and re-contacting a
government office is a judgement rather than a cleanup.

### The claim that this was not a marketing problem was false

Both `TODO.md` and `SESSION_CONTEXT.md` said so, twice, deliberately. The
reasoning was that one report from 167 visitor-days proves visitors decline to
file. Measured properly, **57 Bangladeshi humans have ever visited, about one
page each.** Nothing whatever can be concluded about demand from that.

The real error is upstream and it is a targeting one. All 3,197 letters went to
the party being watched, 486 upazila offices and 2,711 recruiting agencies. An
office does not file a complaint about itself. The only citizen-facing channel
was 11 press pitches and none produced coverage, which is precisely why citizen
traffic is nil.

The submission path was checked before blaming it and is sound: `state` defaults
to `documented`, the read policy publishes `documented`, so a filed report is
public instantly with no review step between. The comment claiming reports are
readable only once reviewed is stale by several migrations.

### A funnel that is forbidden from identifying anyone

Migration `0028`. `?src=` on an inbound link, held in sessionStorage, counted
into `campaign_daily` as `land`, `report` and `filed`. `filed` is recorded
server-side on a confirmed insert, so it is the one step the browser cannot
overstate.

**The obvious implementation was the wrong one.** Joining the existing per-day
visitor hash to the pages it touched produces a table that says "this visitor
opened the report form, and minutes later a report was filed", on a site whose
whole promise to a reporter is that nobody can work out it was them. So there is
no hash, no session, no path and no timestamp finer than a day. The steps are
independent counters and cannot be assembled into a trail. The cost is real and
accepted: a drop-off here is a ratio between two numbers, never a journey.

`src` is a primary key component arriving from a query string, so it is
validated against a charset in the database rather than trusted, and anything
failing counts as `direct`. A malformed marker costs attribution, never the
visit.

Two bugs found by using it rather than by reading it. `land` and `report` were
alternatives, so a link pointing straight at the form recorded no landing and
every ratio divided by zero exactly when the campaign was working best; `land`
now means "arrived at all". And the first design read `?src=` from the current
URL, which credits the landing page and loses the campaign the moment anyone
clicks.

It cannot be applied backwards. The 3,197 letters already sent are untraceable
permanently, and that is the whole argument for the rule now written beside the
`TODO.md` entry: **a future outreach link without `?src=` is invisible.**

### First campaign aimed at citizens rather than at offices

Students and youth as amplifiers, who mostly have no fee-and-days grievance of
their own and should be asked to forward rather than to file. Domestic service
seekers as the filers. Copy in
`~/second-brain/raw/Somossha Outreach/campaign-citizens.md`, unposted.

The sequence is the substance: replies under people already complaining first,
for a week, before any broad post. That traffic is motivated, so it answers
whether a determined person finishes a 23-field form. Posting broadly first
returns a zero that cannot distinguish a wrong audience from a form nobody can
finish, and spends the groups to learn it.

---

## Session 25, 2026-09-02

**The reply queue held 30 messages and none of them were from a person.**

### The site was writing to itself and calling it correspondence

Twenty-seven of the thirty were this project's own outreach previews. Every
custom letter is mailed to `ops@` for review before it ships, `ops@` routes
through the inbound worker, and a preview sets no machine-mail header, because a
preview is the real letter through the real code path. The classifier read them
as human replies, correctly by rules that had never considered our own post.

Both consequences were live rather than theoretical. The previews were forwarded
into the Gmail account already refusing with `421 4.7.28`, and the heartbeat was
about to mail "27 repl(y/ies) are unanswered" every morning, linking a dashboard
holding nothing but our own drafts. An alert that fires on the sender's own mail
is the alert nobody opens, and the morning a UNO's office writes back is the
morning that costs something.

`self` is a fifth kind, recorded like everything else, on the standing principle
that `kind` routes and does not filter. The previews stay: one reaching `ops@`
is the proof the whole review path works end to end.

**Then the fix broke the thing it was protecting.** `self` was made
non-forwarding, which stopped the previews reaching the mailbox, and the
previews are the entire mechanism by which a custom letter is read before it
ships. The rule that every letter is reviewed and then sent had quietly become
sent unreviewed. Three letters to civil society sat in the database, looking
sent, while the person who had to approve them saw nothing.

It lasted about an hour and was caught by the operator asking where his preview
was. Nothing in the code noticed, because every check written for it asked
whether the queue was clean and the queue was perfectly clean.

Forwarding and waiting are two questions:

| | forwarded | waiting |
|---|---|---|
| `reply` | yes | yes |
| `self` | yes | no |
| `report`, `bounce`, `auto` | no | no |

A preview has to be read and needs no answer. A DMARC report needs neither. The
lesson is narrower than "test more": a change that removes mail from a queue
should be checked against who still needs to *see* that mail, and those are
different people asking different questions.

### Two bugs the fix only found by counting rows

**The heartbeat's "waiting" never filtered on kind at all.** It counted every
unhandled row while the dashboard counted human replies, so the two disagreed
about the one number the daily mail exists to report. Both now use the
predicate the partial index is built on.

**The general rule was sitting above the specific one**, in the worker and in
the migration both. Google sends DMARC aggregates from `noreply-dmarc-support@`,
so a generic `noreply` test filed a report as `auto`. Nothing misrouted, since
neither kind is forwarded, and the label was simply wrong. It was caught only by
reading how many rows each `UPDATE` actually touched, which is the argument for
migrating in a transaction and checking the counts instead of the exit code.

### The documented command did not run

`CLAUDE.md` said `node scripts/press-send.mjs`, and so did the banner inside
every preview email. It dies on module resolution before printing anything,
because it reaches `lib/email/`, whose modules import each other without file
extensions and need the `ts-resolve` loader. The instruction the operator reads
in the review mail was telling them to run a command that fails. Now `npm run
press`, corrected in all four places, including both preview banners.

The first check for this was wrong in an instructive way: testing each script's
*direct* imports returned a clean bill for all eight, when the failure was
transitive through `lib/email/*`. Five scripts break when run bare.

It was broken twice over, and the second half only showed up when a letter was
actually put through it: a bare node script does not get the environment Next
loads for itself, so `lib/mail.ts` found neither provider token and threw after
the letters had already been rendered. `npm run press` now carries
`--env-file-if-exists=.env.local` too. `send-batch`, `baira-send`, `invite` and
`mail-probe` have the same gap and no npm script at all, so they still need the
environment supplied by hand.

### The three civil-society letters

TIB, BLAST and ASK are drafted and previewed. These are worth more than the nine
newsrooms combined, because they reach people who already have something to file
rather than readers who might.

**Each letter says outright that the ledger holds one published entry.** Hiding
it would not survive the first click, and the actual ask of these three is their
reach, not their approval. The same paragraph is the argument: 486 offices have
been written to and almost nothing has come back from citizens, which is the
reverse of the expected problem and exactly the gap an organisation with
district-level presence could close.

Each also states that no entry names an individual, only a role and an office.
For two legal-aid organisations reading a cold letter about published
accusations, that is the first question, and answering it before it is asked is
worth more than the space it costs.

The letter to BLAST says we have not written to their 22 district units and will
not without head office's word. That promise is now sent, which makes the second
wave conditional rather than merely scheduled.

---

## Session 24, 2026-09-01

**The site can hear back, both campaigns finished, and nothing was backed up.**

### The mail became two-directional

Delivery state had come from listing one provider's own mail, which covered
**581 of 3,197 campaign letters**. The rest went via ZeptoMail, whose ids are
opaque and whose token is send-only, and the dashboard reported the 581 as
though it were the campaign.

- `mail_events` takes pushed delivery events from both providers. Resend
  verified with a full Svix implementation including the replay window;
  ZeptoMail's signature deliberately **not** implemented, because its encoding
  is not documented well enough to write without guessing and a MAC check that
  passes whatever it computes is worse than none.
- `mail_inbound` stores replies. Until now, answers from 486 offices and 2,711
  agencies existed only in one Gmail account. Right of reply is printed on every
  report page as a promise; a promise whose answers nobody can see is not one.
- `/xtx/replies` is the queue, human replies first.
- `/api/heartbeat` runs daily and mails only when a count crosses zero.

### Three failures that were silent by construction

The theme of the session, and the reason each fix is shaped the way it is.

1. **A worker that forwarded mail and never told the site.** `message.raw` can
   be consumed once and `forward()` consumes it, so reading afterwards threw and
   the catch swallowed it. Gmail received everything, the site received nothing,
   no error anywhere. Now read before forward, and the worker reports its own
   forward outcome, which caught Gmail refusing with `421 4.7.28` within the
   hour.
2. **Nine forms that rendered an idle button when a submission failed.** A
   transport failure rejects inside `useActionState`, the state never advances,
   and the form looks untouched. It ate a real corroboration and a real
   signature during testing.
3. **A tracker whose absence would have mailed 2,711 people twice.** Missing
   file, everyone reads as unsent, no error. The committed summary is now a
   witness the local file must agree with.

### Machine mail routed away from the human

Two of the first three inbound messages were DMARC reports, and Gmail had
already begun refusing the forward. The classifier errs toward forwarding on
purpose: a false positive loses a letter from a government office, a false
negative puts one report in an inbox.

### Campaigns

- **BAIRA: 2,711 of 2,711**, verified against the live directory rather than
  assumed. Every member agency publishing an address written to exactly once.
- **Upazila: 486 of 488**, unchanged; two publish addresses that reach nobody.

### Security

- Migration `0022`'s three service-role write paths **exercised against
  production** for the first time, on disposable rows rather than on the one real
  report every letter points at.
- A Cloudflare token exposed in conversation replaced with one carrying a single
  permission group; its R2 credentials died with it.
- Full audit run: RLS on all 16 tables, reporter contact and every identity hash
  unreadable by anon, admin tables refused, no secrets in git history, `npm
  audit` clean.

### Backups, which did not exist

Supabase reported `"backups": []` with PITR disabled, **the database had no
restore point at all**, and three directories existed in exactly one place.
Nightly encrypted backup now runs via launchd, verified restorable.

### Outreach became a registry, and nine pitches finally went

Eleven press pitches had been drafted in an earlier session, with verified
recipients, and **not one had ever been sent**. `press-send.mjs` wired up three
of the eleven and sent the moment it ran, so the command to see what a pitch
looked like was the command that mailed a national newspaper.

It now previews to ops@ by default and sends only on `--send`, remembers what
it sent so a re-run cannot pitch the same editor twice, and discovers pitches
rather than carrying a hardcoded list. `outreach/targets.json` records who to
tell and what happened; `scripts/targets.mjs` reports and never sends.

The letters were rebuilt: `lib/email/pitch.ts` renders a designed letter
instead of shipping the draft's own hard line breaks. The voice is the
project's, not a person's, after one draft turned out to open "My brother and I
built somossha.me" and sign with a real name, addressed to a ministry
programme.

Nine went out after three rounds of correction and explicit approval:
Prothom Alo, The Daily Star, bdnews24, Dhaka Tribune, Jugantor, Kaler Kantho,
New Age, TBS, a2i.

### Campaign mail can no longer reach the transactional account

Resend's AUP prohibits cold outreach and Resend carries sign-in mail. Nothing
prevented a campaign reaching it except remembering a flag, and that had already
failed once. `SendOpts.kind` makes it structurally impossible. Whether to run
outreach at all remains a judgement; the landmine under the question is gone.

---

## Session 23, 2026-08-31

**Anyone could take any report off the ledger with two HTTP requests.**

`apply_flags` pulls a report when a reason reaches its threshold in distinct
`flagger_hash` values, and anon held `insert` on that column. On a site whose
purpose is publishing allegations against government offices, a two-request
censorship button is the worst failure available. Migration `0022` moved the
write to the service role; `corroborations` and `petition_signatures` were the
same shape one step down.

Also: the admin dashboard rebuilt as one interactive payload; `/mail` had been
returning 500 for every request because Resend's dates are not ISO; the BAIRA
campaign began; outreach assets moved out of `~/Downloads`, which macOS blocks
this shell from reading.

## Session 22, 2026-08-30

Admin portal at `xtx.somossha.me`: two-inbox sign-in, host-routed in `proxy.ts`
so the admin tree 404s on the public host. Traffic counted by an HMAC of the
address under a pepper that rotates at midnight, storing no IP.

## Session 21, 2026-08-29

Aggregates cached, every complaint given an identity a search engine can find,
crawling requested by key file rather than an account. Effort tracking derived
from transcripts rather than remembered.

## Session 20, 2026-08-28

Charts wear the brand and every figure can leave with its source on it. Zod
removed from the browser bundle.

## Session 19, 2026-08-27

The last free-text location closed: 509 upazilas and thanas as a registry.
Offline AI tooling on the free tier, over public documents only. Evidence
watermark proven on the serving runtime rather than in theory.

## Session 18 and earlier, 2026-08-26

The ledger itself. Publish-then-verify moderation with a flag circuit breaker,
evidence and corroboration, petitions with escalation, and Bengali at the root
with English under `/en`, the product is Bengali, not a translation of one.
