# TODO

Ordered by what it costs to leave undone, not by effort.

`CHANGELOG.md` says what happened. This says what has not. When something here
is finished, delete the line and put it in the changelog.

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

## Waiting on the operator

These are decisions only he can make. The first one blocks admin sign-in.

- [ ] **Old reply tokens are sitting in `mail_inbound.body_text` in the clear,
      and they do not expire.** New mail is stripped as of 2026-09-03, in the
      worker and again at `/api/inbound`. Rows already stored were not touched.

      Sign-in links in there are harmless — they expired 30 minutes after they
      were sent. **Reply tokens are not**: they are single-use bearer
      credentials with no expiry, they let the holder post an official reply on
      a report page in an office's name, and any office that quoted our notice
      underneath its answer put one in that column. Clean them with the same
      shape the code now uses:

          update public.mail_inbound
             set body_text = regexp_replace(body_text, '([?&]t=)[A-Za-z0-9_-]{43}', '\1[redacted]', 'g')
           where body_text ~ '[?&]t=[A-Za-z0-9_-]{43}';

      Then check `reply_tokens` for unused rows belonging to reports whose
      office has already replied by other means, and consider invalidating them.
      **Deploy the worker before running this**, or the next reply re-adds one.

- [ ] **Deploy the updated inbound worker.** `workers/inbound-email.js` is
      pasted into the Cloudflare dashboard by hand, so the redaction above is
      not live until someone does that. The `/api/inbound` half ships with the
      next Vercel deploy and covers the gap in the meantime, which is exactly
      why the strip is written in both places.

- [ ] **One Resend account still covers both domains.** The code path is closed
      but the account is not: a single API key and a single billing record hold
      `somossha.me` and `pliho.com` together, which is the joint the firewall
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
