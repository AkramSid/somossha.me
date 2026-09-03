# Session handoff: 2026-09-02 (sessions 25 and 26)

Nine commits across two sessions, all pushed, deploy `READY` on `c0ac7ba`. Two
migrations (`0027`, `0028`), three civil-society letters sent, the outreach
record corrected, and the first measurement this project has ever had of whether
a campaign produces anything.

Session 24's handoff is at `docs/handoffs/SESSION_CONTEXT_24.md` and still holds
the detail on the mail pipeline, the backups and the two campaigns.

**Read `TODO.md` first.** It is what is not done, ordered by cost of leaving it.
`CHANGELOG.md` is what each session bought. `docs/AUTOPILOT.md` is the mail
pipeline and backups. The project's standing notes are in
**`~/second-brain/somossha/`**, a separate root from `~/second-brain/wiki/`,
which belongs to a different project and shares nothing with this one.

---

## 1. The one number that matters

**57 Bangladeshi humans have ever visited this site**, about one page each.
Total traffic is 173 visitors and 357 hits over four days, but the largest
source is the US at 79 visitors and the AU/SG/NZ/IE clusters at 7-8 hits each
read as crawlers. It is decaying: 182 → 113 → 47 → 15.

The line that stood here for two sessions, "this is not a marketing problem",
was checked and is **false**. It inferred from one report that visitors decline
to file. They were never asked. All 3,197 letters went to the party being
watched, 486 upazila offices and 2,711 recruiting agencies, and an office does
not file a complaint about itself. The 11 press pitches were the only
citizen-facing channel and none produced coverage.

**Nothing can be concluded about demand from 57 one-page visits.** Do not treat
the empty ledger as evidence either way, and do not redesign the product on the
strength of it.

## 2. What is true about the campaign now

`367 delivered, 14 bounced, 105 unknowable`, against 509 upazilas. Not 486.

The tracker had recorded what the API accepted rather than what was delivered,
so 14 hard bounces read as `sent`. They are now labelled, which makes them
findable, and `33a46f6` made them **re-sendable, but only to a different
address**: `retryable()` in `send-batch.mjs:52` returns true for a slug already
in the tracker only when its `deliveryState` is `bounced` and the row now
carries an email that differs from the one that bounced. Re-running the batch
unchanged therefore sends nothing.

So what is still open is not the code, it is the addresses. Requeueing needs 14
better ones, from `scripts/find-uno.mjs` or by hand, written into
`outreach/upazilas.json`. The guard means a wrong guess cannot be quietly
re-sent to the same dead mailbox, but it also cannot tell a better address from
a different bad one. Writing to a government office twice is a decision, not a
cleanup.

The 105 are ZeptoMail and keep `sent` rather than a guess. Opaque ids,
send-only token, trial closed. There is no path to their delivery state from
here, and an absence of evidence should never be promoted to evidence.

## 3. The funnel, and the constraint that shaped it

Migration `0028`, read with `npm run funnel`. `?src=` on an inbound link, held
in sessionStorage, counted as `land`, `report` and `filed`. `filed` is written
server-side on a confirmed insert, so it is the only step a browser cannot lie
about.

**It carries no visitor identity and that is deliberate.** The obvious build
joins the per-day visitor hash to the pages it touched, which yields a table
saying "this visitor opened the form, and minutes later a report was filed", on
a site whose promise is that nobody can work out who filed. There is no hash, no
session, no path, no timestamp finer than a day. The steps are independent
counters. A drop-off is a ratio, never a journey. Do not "improve" this by
adding a join.

**Every future outreach link must carry `?src=` or it is invisible.** It cannot
be applied backwards, which is why the 3,197 letters already sent are
untraceable permanently.

## 4. What is waiting on a decision

- **The ASK letter.** Still `drafted`. `info@askbd.org` hard bounced; the only
  other verified address is `ask@citechco.net`, on a third-party domain.
  Recommended skipping, never confirmed.
- **The 14 bounced offices.** The retry path exists; 14 replacement addresses
  do not. See section 2.
- **Which accounts the citizen campaign posts from.** Copy is written and
  unposted at `~/second-brain/raw/Somossha Outreach/campaign-citizens.md`.
  Anonymous operation constrains this and paid acquisition is effectively closed,
  since a payment card de-anonymises the operator.

## 5. If you do one thing next

Post variant C from the campaign file: two-line replies under people already
complaining about an office, for a week, before any broad post.

That traffic is motivated, which is exactly what makes it worth spending first.
It answers the one open question about the product, whether a determined person
finishes a 23-field form on a phone, and `npm run funnel` will show it. Posting
broadly first returns a zero that cannot distinguish a wrong audience from a
form nobody can finish, and burns the groups to learn nothing.

Expect it to be slow. 367 offices got a letter and not one replied.
