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
