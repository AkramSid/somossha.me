# TODO

Ordered by what it costs to leave undone, not by effort.

`CHANGELOG.md` says what happened. This says what has not. When something here
is finished, delete the line and put it in the changelog.

---

## Get the new videos onto YouTube, added 2026-12-24

YouTube stops us with "Daily upload limit reached" after about nine a day. There
is nothing to verify: on 24 December, Studio listed channel history as the only
requirement left. So upload what it takes each day and let the history build.

- [ ] After 21:00 New York time on 28 December: the khatian cartoon Short, then
      `licence-card` and `child-marriage`. Ten of the 12 rights videos are up and
      scheduled. The steps are in `SESSION_CONTEXT.md` section 1.
- [ ] Then the older fee videos that YouTube does not have yet, or a cartoon in
      place of each. One video per topic, never both. Change `driving-professional`
      first, it repeats a fee from the live renewal video.
- [ ] Settle the police clearance fee, 1,500 or 1,725, with the police helpdesk.
      `police-papers-full` waits for that.
- [ ] Three days after the first ones go out, compare views and watch time, and
      make more of what worked. The average so far is about 4 seconds a view.
- [ ] Make 2 or 3 longer videos (2 to 3 minutes) on land mutation and driving
      licences, with a clickable link in the description. YouTube only allows those
      links once the same channel history requirement is met, so this waits.
      Links in Shorts are not clickable, and YouTube views have not turned into
      recorded visits from Bangladesh.
- [ ] Find out why 20 TikTok videos have 4 views in all. Nothing new goes there
      until then.

## Three fee pages need a person with a browser, added 2026-12-23

The passport fee page and both Dhaka North pages fill themselves in with
JavaScript, so `npm run check` says COULD NOT CHECK for them every day. Open each
one and compare it with our fee. Reading them with Playwright, which the daily
check already uses, would close this.

## A draft birth registration bill may change our fees, added 2026-12-23

The birth registration office's site links a draft 2026 bill. It would lengthen
the free window from 45 to 90 days and make some corrections free. The fee
notice our page cites is unchanged, so the published fees stand. We have not
found an official source saying the bill has passed. Check before editing
`lib/registry/charter.ts`.

## Apply migration 0034 to production, added 2026-09-23

**Optional, and safe either way.** The US surface is removed (operator decision:
the product is Bangladesh only). Its database objects are dropped by:

```bash
export SUPABASE_ACCESS_TOKEN=$(cat ~/.somossha/supabase_token)
PASS=$(cat ~/.somossha/supabase_db_pass)
CONN="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
PGPASSWORD="$PASS" psql "$CONN" -v ON_ERROR_STOP=1 --single-transaction -f "supabase/migrations/0034_drop_us_surface.sql"
```

**Against production this does nothing at all**, and that is the point, not an
accident: migrations 0030-0033 were never applied to the live database, so
there are no US views, no `county_id` column and no US grants there to remove.
Every statement in 0034 is `if exists`. Apply it so the ledger and production
agree, or skip it — the site behaves identically either way.

BD is untouched by it. `reports.country` and the `where country = 'bd'` guard
on the eight BD views both stay, deliberately: see the header of 0034.

Still needs a human running it directly if you want it applied — schema against
live production is denied to a Claude Code session by the harness's own
auto-mode classifier, not by a settings rule.

## The form is the binding constraint, measured 2026-09-11

230 landings, 20 form opens, **0 filings ever**, re-read 2026-09-11 with the
step counters still at zero, so no reporter has opened the form since `0029`
shipped. The one report in the database does not register as `filed`, so it
arrived by script. No member of the public has ever completed a report.

8.7% land→report is reasonable intent, so the loss is not reach and not the
letters. It is entirely inside the six-step, ~30-field wizard. Nothing else on
this list matters as much, and no further outreach round touches it.

- [ ] **Fill in the form yourself, on a phone, and time it.** This is the one
      diagnostic no instrumentation gives. 30 fields on a small screen in Bangla
      is a different experience from 30 fields in a desktop dev session, and
      whoever redesigns it should have felt it.

- [x] **Do not redesign the form until the step counters have data.** SET ASIDE
      2026-09-11 by the operator, and the form rebuilt the same day. The rule
      could never discharge: the counters only fill if someone gets far enough
      to trip them, and nobody was. The diagnosis came from the schema instead,
      which requires eleven answers where the form was showing twenty-seven
      fields. See `CHANGELOG.md`, session 29b. The original reasoning, kept
      because it is still right about what the counters are FOR: Migration
      `0029` and `app/step/route.ts` shipped 2026-09-11 and record arrival at
      `where, what, count, proof, send`. Read with `npm run funnel`. "The upload
      step loses everyone" and "they leave at the first question" have no shared
      fix, and guessing between them is how a form gets rebuilt in the wrong
      place. Counters started at zero on the deploy, so a window spanning it
      shows form opens and nothing after; that is not a drop-off.

- [ ] **Five real reports from people you actually know.** Human-gated and not
      automatable. It is the only way to learn whether the wizard is survivable
      by someone who is not its author, and it doubles as the first content the
      ledger has ever had that was not filed by a script.

      Ask them about a **passport, NID or birth certificate**, not about land.
      See the section below.

---

## Land was the wrong service to lead with, measured 2026-09-11

The on-site copy was corrected 2026-09-11 (session 29). The campaign copy was
not, and that is what is left here.

TIB's June 2026 survey ranks passport and BRTA above land for bribery; the
largest single-service citizens' group in the country is a 435K-member passport
group; and `নামজারি`, `AC Land` and `land mutation` return **zero hits** in
every Bangladeshi Reddit room, where NID, passport, birth certificate, trade
licence, holding tax and driving licence are the live vocabulary. The office
registry was corrected the same day (see `CHANGELOG.md`); the copy was not.

- [x] **Re-read the landing page, the about page and the report form's own lead
      for land examples.** Done 2026-09-11, and the land was not where this note
      expected it. The landing page and the about page carry no service example
      at all; every one of them was in the form and the served form. Ten strings
      in `lib/i18n.ts` plus the field branch blurb now lead with passport, NID
      and birth registration. See `CHANGELOG.md`, session 29.

- [ ] **Run the NID fee calculator once per application type and screenshot it.**
      Highest-value unblock on this list and only the operator can do it.
      `services.nidw.gov.bd/nid-pub/fees` is gated behind an NID number and a
      CAPTCHA, so there is no static government page stating the correction fee.
      NID came up in at least four Reddit threads and several Quora questions
      and there is nothing to answer any of them with. Rule F2 forbids using the
      figures that circulate on blogs.

- [ ] **Post Reddit target 1.** Drafted, verified, unposted.
      `~/second-brain/raw/Somossha Outreach/reddit-hunt-2026-09-11.md`. r/Dhaka,
      14 comments, someone deciding whether to pay a driving school 12k for a
      licence that costs about 2,900 to 3,100. Nobody in the thread has said the
      number. Blocked only on the permission issue in `SESSION_CONTEXT.md` §6,
      or thirty seconds of copy-paste.

- [ ] **The citizen campaign copy is written against the wrong service.**
      Partly closed 2026-09-11: three Quora answers are drafted and verified in
      `quora-bangla-answers.md`, unposted, and the figures behind them are in
      `campaign-citizens.md` F2a. What is left is Facebook, Reddit, and the NID
      answer, which is blocked on running the NID fee calculator once per
      application type because no static government page states that fee.
      `~/second-brain/raw/Somossha Outreach/campaign-citizens.md` sections F, G
      and H carry the room research and the channel constraints. Facebook holds
      the volume (~2.3M across four public groups) and phone-gates signup, which
      this project cannot do; Quora Bangla is the only tier-1 room reachable on
      an email address alone; Reddit is comment-only, 0 external-link posts in
      ~70 sampled per room.

- [ ] **Size the ask honestly before spending any channel.** 63.6% of
      Bangladeshis paid a bribe last year and **10.3% ever complained**. A link
      in a thread is asking someone to do a thing nine in ten people never do.
      That argues for filing *with* a person rather than sending them a URL, and
      against reading a zero from a broad post as a verdict on anything.

---

## The legal gap, before anything drives traffic here

The gate itself was built 2026-09-03: `lib/model/names.ts` runs at submit and a
report that looks like it names a person is written `state='unverified'` by the
service role, which every published policy and view already excludes. See
`CHANGELOG.md`. What is left is the residual, and it is deliberate.

- [ ] **A bare given name still publishes, and the heuristic is tuned to let it.**
      The detector needs two pieces of evidence — an honorific beside a word, a
      `নাম`/`name` declaration, or two lexicon hits adjacent — because a single
      lexicon hit is worthless in this corpus (সরকার is the government, ইসলাম is
      a religion, রায় is a verdict, হক is an entitlement). So "রুবেল ৫০০ টাকা
      নিয়েছে", one unadorned name with nothing around it, goes public.

      That is the accepted trade, not an oversight: the alternative is holding
      everything, which rebuilds the unstaffed queue migration `0010` deleted and
      guarantees the counter reads zero forever. The backstop is the
      `names_person` flag breaker, which hides a report at two flags.

      **What would actually change this is data, not tuning.** `npm run
      eval:names` is 17 hold cases and 20 pass cases, all hand-written by a model
      that has never seen a Somossha report. Once real narratives exist, re-derive
      the lists from them and re-run. Do not widen `NAME_WORD` on intuition
      before then; every entry added without a pass case behind it is a false
      alarm waiting for an honest reporter.

---

## The letter names the operator, and 684 government offices now have it

- [ ] **Resolve the signature block before any further letter goes out.**
      `~/second-brain/raw/Somossha Outreach/UNO_Letter_Bangla.txt` introduces
      both real names at line 23 as the people who built somossha.me, and signs
      one of them at line 115. It went to 486 upazila offices between
      2026-08-30 and 2026-09-01, 367 confirmed delivered.

      **Extended knowingly since**, not inherited: 330 MPs on 2026-09-10 and 64
      deputy commissioners on 2026-09-11, the DC letter signing the operator
      alone. A real name in a government-recipient signature is the standing
      authorised exception. What is not settled is whether it stays an exception.

      **This is not a request to recall anything; it cannot be recalled.** It is
      here because the entry above it spends real effort on a shared Resend
      billing record while this breach is larger, already executed, and was
      never a vendor problem. Keep the proportion straight when planning work:
      the infrastructure joints are what is left of the firewall, not the whole
      of it.

      What is still open is every letter *after* this one — RTI applications,
      the ASK letter, the 22 BLAST units, any resend to the 14 bounced offices.
      Each is blocked on this, and the options are materially different: a role
      signature carrying no name, a named person who accepts being the public
      face, or a registered entity.

      **RTI forces the question rather than allowing it.** An application under
      §8(3) uses the prescribed Form ক, which asks for the applicant's name and
      address, so "anonymous RTI" is not available. Either a real identity signs
      the request, or an entity does, or RTI is not the lever. Decide that
      before building any of the tooling below.

---

## Waiting on the operator

These are decisions only he can make.

- [ ] **Search the personal forwarding mailbox for 2026-08-30 → 2026-09-02.**
      The zero-reply finding has one blind spot and this closes it. All 486
      upazila letters went out between 2026-08-30T06:04Z and 2026-09-01T00:xxZ.
      `mail_inbound` did not begin recording until 2026-09-01T17:20Z (`1b0d96a`)
      and the first worker deployment carried the `message.raw` bug until
      18:00Z (`622494d`). Cloudflare Email Routing was already forwarding `ops@`
      to a personal Gmail throughout, so **a reply sent during the window was
      delivered to that mailbox and left nothing in the database.**

      So "nobody replied" is measured for everything after 2026-09-01T18:00Z and
      inferred before it. Only the operator can read that inbox. If anything is
      in there, the diagnosis below changes and so does the next campaign.

- [ ] **Deploy the updated inbound worker, before the first right-of-reply
      notice goes out.** `workers/inbound-email.js` is pasted into the
      Cloudflare dashboard by hand, so the token strip added 2026-09-03 is not
      live until someone does that. The `/api/inbound` half ships with the next
      Vercel deploy and covers the gap in the meantime, which is exactly why the
      strip is written in both places.

      **Measured 2026-09-03: nothing has leaked yet, and the deadline is the
      first notice, not today.** `reply_tokens` holds 0 rows, so no notice has
      ever been sent, and 0 of the 53 rows in `mail_inbound` contain a token.
      The loop is real and it has never closed: an office quoting our notice
      underneath its answer would store a single-use credential with no expiry
      in a readable column, and the first notice is what arms it.

      The cleanup SQL below is therefore a no-op today. It is kept because it
      costs nothing and the alternative is trusting this note to stay true:

          update public.mail_inbound
             set body_text = regexp_replace(body_text, '([?&]t=)[A-Za-z0-9_-]{43}', '\1[redacted]', 'g')
           where body_text ~ '[?&]t=[A-Za-z0-9_-]{43}';

      Run it after the deploy, not before. If it ever reports a non-zero row
      count, a token was exposed and the matching `reply_tokens` row should be
      deleted rather than redacted.

- [ ] **One Resend account still covers both domains.** The code path is closed
      but the account is not: a single API key and a single billing record hold
      `somossha.me` and an unrelated project together, which is the joint the firewall
      exists to prevent. Nothing in the app references the real-name domain any
      more, so this is no longer a live leak in a request — it is a leak in a
      vendor's records, available to anyone who subpoenas or breaches them.

      Fixing it means a second Resend account created fresh, paid separately,
      under an address that is not tied to the real name — the same standard the
      Vercel and Supabase accounts already meet.

- [ ] **Whether to run more cold outreach at all.** The BAIRA campaign reached
      2,711 agencies and the press round reached nine outlets. Resend's AUP
      prohibits cold outreach to a scraped list, which is why `SendOpts.kind`
      now fences campaign mail off from the account that carries sign-in. The
      fence removes the risk; it does not answer the question.

      **And the fence moved the risk rather than removing it.** Because Resend
      refuses `kind: 'campaign'`, ZeptoMail is now the only path, and it has
      carried all three government rounds — 290 UNO, 330 MP, 64 DC. Zoho
      **declined** the KYC review specifically because the answer described cold
      outreach to government offices; ZeptoMail is transactional-only. So the
      account carrying report receipts and right-of-reply tokens is the same one
      running the thing its provider refused. Either accept that explicitly or
      give outreach its own sender before the next round.
- [ ] **Whether iCloud is an acceptable offsite target.** Unattended offsite now
      works: Full Disk Access was granted after the 2026-09-01 failure and the
      2026-09-02 nightly copied to iCloud at 03:10 on its own. So the
      reliability problem is solved. What is left is a firewall question, which
      is why this stays here rather than moving to the changelog. The archive
      sits in the operator's **personal Apple account**, under the filename
      `somossha-YYYY-MM-DD.tar.gz.enc`. Contents are AES-256 with the passphrase
      only in the Keychain, so Apple cannot read it, but the filename alone ties
      this project to his real name. R2 fixes that; nothing else does.

---

## Next session

- [ ] **ASK is the only civil-society letter still unsent.** TIB and BLAST went
      out 2026-09-02; `outreach/targets.json` shows Ain o Salish Kendra alone at
      `drafted`. `info@askbd.org` hard bounced and the only other address on
      record, `ask@citechco.net`, is on a third-party domain. Looking for a
      current published address before spending the one-shot.
- [ ] **The 22 BLAST district units, but only after head office answers.**
      Addresses are public in the form `<district>unit@blast.org.bd` and the
      letter to head office says outright that we have not written to them. That
      promise is now sent, so breaking it would cost more than the wave gains.
- [ ] **Watch for replies to the nine pitches.** `xtx.somossha.me/replies`. The
      heartbeat mails ops@ when one goes unanswered. Newsroom desks mostly do
      not reply; a2i and the named Daily Star journalist are the likeliest.
      The queue is now genuinely empty: as of 2026-09-02 nothing has come back
      from a person, and the 30 rows in it were our own previews and machine
      reports. The next thing that appears there will mean something.
- [ ] **Decide the escalation with the 367 silent offices, and do not repeat the
      round that produced the silence.** Diagnosed 2026-09-03, four causes and
      only the first is measurable:

      *Deliverability.* 2,431 letters left in one hour from a domain registered
      eight days earlier, with no warm-up, and 2,174 of 3,197 recipients are on
      gmail.com. "Delivered" means an SMTP 250, which for Gmail includes the
      spam folder. Open tracking is off by design, so inbox-versus-spam is
      **unmeasurable** and will stay that way. Gmail was returning
      `421 4.7.28 unusual rate of unsolicited mail` on the forward path in the
      same period.

      *The letter asks for things a UNO cannot grant* — assign an officer, post
      responses, permit the URL on the notice board — and §5 then explicitly
      releases him from any obligation, which makes silence the free option. It
      carries no statutory instrument and no deadline, and it invites monitoring
      of a page holding one report.

      **Writing to every District Commissioner was considered and rejected**,
      on three grounds: the signature block blocks it outright; a DC has no more
      authority to adopt this than a UNO does; and the offer to volunteer trades
      away anonymity irreversibly and makes the operator capturable.

      **RTI is the lever that is left, and it is genuinely different** — it
      carries a statutory deadline where the letters carried none. তথ্য অধিকার
      আইন ২০০৯ §8(1) permits an application by email; §9(1) gives 20 working
      days, 30 across multiple authorities, 10 to communicate a rejection;
      silence is a **deemed refusal**, which is itself a publishable fact.
      Appeal within 30 days, disposed in 15.

      Read the enforcement honestly rather than as leverage: the fine is
      Tk 100/day capped at Tk 10,000 after the 2026 amendment, and a prolonged
      commissioner vacancy has reportedly left the appeal route non-functional.
      The value is the deadline and the official answer, not the penalty.

      The design if it proceeds: two questions per office producing an official
      **টাকা** baseline and an official **দিন** baseline — both publishable
      whether answered or refused, because a refusal is also a finding. Pilot
      one district, ~10 offices, before any wave. It reuses `letterFor()` and
      `mail_inbound`; what is new is an `rti_requests` table with a 20-working-
      day deadline clock. **Blocked on the signature block above**, because
      Form ক is a named application.
- [ ] **Reach a citizen. No campaign ever has.** Measured 2026-09-02: **57
      Bangladeshi humans have ever visited**, about one page each. 173 visitors
      and 357 hits total, but the largest source is the US (79 visitors) and the
      AU/SG/NZ/IE clusters at 7-8 hits each read as crawlers. Traffic is
      decaying: 182 → 113 → 47 → 15.

      **This was previously written up here as "not a marketing problem." That
      was wrong**, and the reasoning was wrong in a specific way worth keeping:
      it read "one report" as evidence that visitors decline to file. They were
      never asked. All 3,197 letters went to the party being *watched* — 486
      upazila offices, 2,711 recruiting agencies — and offices do not file
      complaints about themselves. The only citizen-facing channel was 11 press
      pitches, none of which produced coverage.

      Nothing can be concluded about demand from 57 one-page visits. The site
      is not failing to convert an audience; there is no audience yet.

      **Printed paper is the first proposal aimed at citizens, and the useful
      version of it is place-based, not person-based** (discussed 2026-09-03).
      Mailing individuals is the weak form: there is no usable residential
      address dataset for Bangladesh, household delivery is unreliable, printing
      and postage at volume needs a vendor and therefore a payment trail — which
      is the de-anonymisation the firewall exists to prevent — and an unsolicited
      letter inviting complaints against government offices is alarming to
      receive rather than persuasive.

      The stronger form is a QR poster where people already queue with a
      grievance: land office, sub-registry, passport office, and especially the
      দলিল লেখক and photocopy shops beside them, which every applicant passes
      through and which are private businesses rather than government premises.
      A QR carries `?src=` natively, so each location is *better* attributed
      than any link campaign.

      **The print stack is already built and already tested for this.**
      `lib/qr.ts` encodes and renders; `scripts/qr-verify.mjs` round-trips every
      code through `jsQR` at both EC levels and in greyscale and pure
      black-and-white, explicitly because the artifact gets photocopied in a
      government office. The expensive part is done.

      So the buildable piece is a **printable poster the site generates**, with
      a per-district `?src=` baked into the QR, downloaded and printed by
      whoever distributes it. That keeps the operator away from the printer, the
      vendor, the payment and the physical location. **Its limit is honest and
      disqualifying for now: it needs supporters, and there are zero.** Anyone
      putting up posters today would be the operator, standing in a known place
      near CCTV — a much larger exposure than any post. Build the generator
      because it is cheap and reuses tested code; do not do the distribution
      yourself.
- [ ] **Do not blame the form without evidence.** Checked 2026-09-02 and the
      submission path works: `reports.state` defaults to `documented`, the RLS
      read policy publishes `documented`, so a filed report is public instantly.
      `/report` serves 200 in 0.42s with every field rendering. The two stale
      comments in `actions.ts` that claimed reports are "only readable once
      reviewed" have been corrected. That the path *works* is not the same as it
      being *safe*; see the legal gap at the top of this file.

      Open hypothesis, now measured on the input side: the form is **~30 fields
      across six steps**, not the 23 previously assumed here, though only about
      11 are genuinely required and the rest reveal themselves by category. The
      heaviest single ask is the 40-character minimum on `narrative`. Funnel
      instrumentation exists as of migration `0028`, so the output side is
      answerable the moment motivated traffic arrives. Still no evidence either
      way, and the point stands: do not redesign the form before `npm run funnel`
      has seen a real cohort.

---

## Known gaps, none urgent

- [x] **Campaign attribution.** Done 2026-09-02, migration `0028`. `?src=` on an
      inbound link is held in sessionStorage and counted into `campaign_daily`
      as three steps: `land`, `report`, `filed`. Read it with `npm run funnel`.
      Deliberately carries no visitor identity, so the steps are independent
      counters and never a per-person trail; migration `0028` says why at
      length. Still cannot be applied backwards, so the 3,197 letters and 11
      pitches already sent remain untraceable forever.
      **Every future link must carry `?src=`, or it is invisible to this.**
- [ ] **DMARC reports are recorded but nothing reads them.** They no longer
      reach the mailbox, which was the point, but nobody looks at what they say
      about the domain's authentication.
- [ ] **ZeptoMail's `producer-signature` is not verified.** Deliberately: its
      encoding is not documented well enough to implement without guessing. The
      route stores every header on every event, so the first real callback has
      already supplied what is needed to write it properly.
- [ ] **`traffic_daily` grants `DELETE`/`UPDATE`/`TRUNCATE` to anon.** Not
      exploitable, it is a non-updatable view and Postgres refuses at `55000`
      before RLS is consulted. Tidy when convenient.
- [ ] **`review_note` and `reviewed_at` on `reports` are anon-readable.** No
      longer null in theory: `npm run held -- --drop` writes the operator's
      stated reason there. That tool is careful to record only the reason and
      never the matched text, but the constraint is now load-bearing rather than
      academic — a note reading "names the UNO of X" republishes what withholding
      the report was meant to suppress. Keep notes about the *rule*, not the
      content, or revoke the column grant.
- [ ] **Nonce-based CSP.** `script-src` still carries `'unsafe-inline'`, the
      standard Next.js tradeoff and the only remaining header weakness.
- [ ] **The 14 hard-bounced upazila offices need new addresses, not a resend.**
      `send-batch.mjs` no longer keys idempotency on mere presence: `retryable()`
      reconsiders a slug whose `deliveryState` is `bounced`, but only when the
      registry holds a **different** address than the one that bounced. A dry run
      today reports `ready 0`, which is correct and is the whole point.

      Diagnosed 2026-09-02, and it is narrower than it looked. `mopa.gov.bd` is
      healthy: 296 of its 403 letters delivered, so this is 14 dead mailboxes
      rather than a domain refusing us. But all 14 still carry the exact address
      that bounced, none has an `emailAlt`, and `emailSource` shows each one came
      from that upazila's own `/pages/officers` portal, so re-running
      `find-uno.mjs` returns the same dead address. The portal publishes
      mailboxes that do not exist.

      The one technique that would work is an SMTP `RCPT TO` probe against
      `lbmx.bcc.gov.bd` to find which candidate mailbox is real before spending a
      send. **Not done, deliberately.** Every letter so far went out through
      Resend, so probing would be the first direct connection from the operator's
      own IP to government mail infrastructure, on an anonymously operated
      project. That is his call, and it should probably not happen from home.
- [ ] **105 ZeptoMail rows still read `sent`.** Not a claim they arrived, it is
      the absence of evidence either way: opaque ids, send-only token, trial
      closed. Left unguessed on purpose. So confirmed delivery across the
      campaign is 367 of 509 upazilas, not 486.

- [ ] **509 is the wrong denominator, and it flatters the wrong way.** Of the 509
      registry rows, 21 have no address at all, and **15 of those are Dhaka
      metropolitan thanas** (kotwali, motijheel, gulshan, tejgaon, ramna and the
      rest). Those are police thanas inside a city corporation, not upazilas, so
      they have no Upazila Nirbahi Officer to write to and never will. The
      remaining 6 are genuine gaps: kishoreganj-austagram, chandpur-hajiganj,
      jhenaidah-kotchandpur, meherpur-gangni, bhola-bhola-sadar and
      sunamganj-south-sunamganj.

      So the addressable universe is about **494**, and 367 of 494 is a
      meaningfully better reach figure than 367 of 509. Worth fixing before the
      number is ever quoted publicly, because a denominator that includes offices
      that cannot exist is the kind of error a hostile reader finds first. Two
      more rows are blocked by address validation rather than missing:
      `gopalganj-kashiani` and `gaibandha-phulchari` both carry malformed
      addresses and were never sent.
- [ ] **Bangla letters close `বিনীত,`** rather than a literal "Sincerely,".
      Deliberate, since an English word would read as a seam in an otherwise
      Bangla letter. Change it if he disagrees.
