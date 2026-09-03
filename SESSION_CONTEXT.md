# Session handoff: 2026-09-03 (session 27)

One session, no migrations, three new files. The legal gap at the top of
`TODO.md` is closed, the `pliho.com` firewall breach is out of the code path,
and a credential leak nobody was looking for turned up on the way.

Session 26's handoff is at `docs/handoffs/SESSION_CONTEXT_26.md` and still holds
the campaign numbers and the funnel design in full. Session 24's is the one to
read for the mail pipeline and the backups.

**Read `TODO.md` first.** It is what is not done, ordered by cost of leaving it.
`CHANGELOG.md` is what each session bought. `docs/AUTOPILOT.md` is the mail
pipeline and backups. The project's standing notes are in
**`~/second-brain/somossha/`**, a separate root from `~/second-brain/wiki/`,
which belongs to a different project and shares nothing with this one.

---

## 1. Two things need a human before any of this is real

Neither is code. Both are in `TODO.md` with the specifics.

1. **Redeploy the inbound email worker**, before the first right-of-reply notice
   goes out. `workers/inbound-email.js` is pasted into the Cloudflare dashboard
   by hand, and the token redaction added this session is not live until someone
   does that.
2. **Then run the cleanup SQL over `mail_inbound`.** In that order. It is a
   no-op as measured on 2026-09-03 — 0 rows carry a token — so this is
   belt-and-braces, not a rescue. See §2.

## 2. The leak, because it is the thing most likely to be forgotten

Everything arriving at `ops@somossha.me` is recorded by the worker into
`mail_inbound.body_text`, verbatim. Two bearer credentials travel that path.

The admin sign-in links do now, because both halves were moved to `ops@` this
session. Those expire in 30 minutes, so in retrospect they are the harmless one.

**Reply tokens are the real one and this predates the change.** An office
answering a right-of-reply notice quotes our original underneath its answer, and
the original carries its reply token — single-use, **no expiry**, and it lets
whoever holds it publish an official reply in that office's name.

**Measured after the fact: it has never fired, and the earlier claim that "every
office reply so far has stored one" was wrong.** `reply_tokens` holds 0 rows, so
no notice has ever gone out, and 0 of the 53 rows in `mail_inbound` contain a
token. The commit that fixed this says otherwise and is already pushed; this
paragraph is the correction. What changes is only the urgency — the deadline for
the worker redeploy is **the first right-of-reply notice**, not yesterday. The
mechanism is unchanged and the fix is still the right one.

`mail_inbound` is RLS-locked and not exported, so this was never public either
way. Stripped now by shape (`?t=` plus 43 base64url characters) in the worker
**and** at `app/api/inbound`, twice on purpose because the worker's deployed
copy can lag the repo.

The lesson is worth more than the fix: *"the raw value exists in exactly one
place" is a claim about every path that writes, not only the path that mints.*
Mailing a credential to an address the system also ingests closes that loop and
nothing reports it. Fourth silent failure of this shape in this project.

## 3. A report that names a person no longer publishes itself

`lib/model/names.ts` runs at submit. A probable personal name lands in
`state='unverified'`; everything else still publishes instantly. **No migration
was needed** — the holding state predates `0010`, every published policy already
excludes it, and `/track` already had the string and the legend row. The whole
surface existed with nothing able to produce the state.

The gate **fails closed**: `state` is not in anon's insert grant, so a held
report must be written by the service role, and a submit that cannot reach that
client is refused rather than published. Deliberately the opposite call from
`writeSeverity()`, which is best-effort.

**It is tuned to miss a bare given name, and that is the trade.** Every rule
needs two pieces of evidence, because one lexicon hit is noise here: সরকার is
the government, ইসলাম is a religion, রায় is a verdict, হক is an entitlement.
Holding everything rebuilds the unstaffed queue `0010` deleted. The
`names_person` flag breaker at two is the second line.

`npm run eval:names` holds this in place: 17 hold cases where any miss fails the
run, 20 pass cases with a budget of three. Currently 100% and 0%. **The cases
are hand-written and no real report has ever been seen** — re-derive the lists
from actual narratives before widening them on intuition.

`npm run held` is the console: list, read, publish, or drop with a reason. No
`--publish-all`, and it cannot edit a citizen's words.

Wiring the UI turned up a live false statement to every reporter: the submit
confirmation had promised "no figure enters the public ledger until that review
is complete" since the day `0010` removed the review.

## 4. The firewall breach is out of the code, the account is not

The admin second factor mailed `developer@pliho.com` since session 22. Both
links now go to `ops@somossha.me`.

**It is no longer a second factor and the docs say so.** It was briefly
`admin@somossha.me`, which forwarded to the same mailbox — the appearance of a
second inbox without the fact of one, bought with a hand-made Cloudflare route
that would have made sign-in impossible if anyone forgot it. Collapsing to
`ops@` removed the route and changed the security not at all. What survives:
two distinct 30-minute tokens, so one leaked link is not a session. Against
anyone holding the mailbox, nothing.

**Still open:** one Resend account, one API key and one billing record cover
both `somossha.me` and `pliho.com`. Not a leak in a request any more — a leak in
a vendor's records. It is the last known joint to the operator's real name.

## 5. What is waiting on a decision

- **The ASK letter.** Still `drafted`. `info@askbd.org` hard bounced; the only
  other verified address is `ask@citechco.net`, on a third-party domain.
  Recommended skipping, never confirmed.
- **The 14 bounced offices.** The retry path exists, 14 replacement addresses do
  not. `retryable()` reconsiders a bounced slug only at an address that differs
  from the one that bounced, so re-running the batch unchanged sends nothing.
- **Which accounts the citizen campaign posts from.** Copy is written and
  unposted at `~/second-brain/raw/Somossha Outreach/campaign-citizens.md`.
  Anonymous operation constrains this and paid acquisition is effectively closed,
  since a payment card de-anonymises the operator.

## 6. If you do one thing next

Post variant C. Two-line replies under people already complaining about an
office, for a week, before any broad post.

Use **C2** for the first few days — a new Reddit account dropping a bare link
reads as spam to the automod and may never appear. C2 has no link, which costs
the attribution: those arrivals count as `direct`. Switch to C the moment a link
sticks.

That traffic is motivated, which is what makes it worth spending first. It
answers the one open question about the product, whether a determined person
finishes the form on a phone. **The form is ~30 fields across six steps**, only
about 11 required — read a low ratio against that before reading it as no demand.

**Read `filed/report`, not `filed/land`.** The beacon derives its step from the
pathname, so a visitor landing on `/report?src=…` is counted at both steps in
one request. For any variant that links to the form, land→report is 100% by
construction and carries no information.

Expect it to be slow. 367 offices got a letter and not one replied.
