# TODO

Ordered by what it costs to leave undone, not by effort.

`CHANGELOG.md` says what happened. This says what has not. When something here
is finished, delete the line and put it in the changelog.

---

## Waiting on the operator

Neither is work. Both are decisions only he can make.

- [ ] **Whether to run more cold outreach at all.** The BAIRA campaign reached
      2,711 agencies and the press round reached nine outlets. Resend's AUP
      prohibits cold outreach to a scraped list, which is why `SendOpts.kind`
      now fences campaign mail off from the account that carries sign-in. The
      fence removes the risk; it does not answer the question.
- [ ] **Offsite backups.** The nightly job writes to `~/somossha-backups`, on
      the same disk as the data, which survives an accident and not a dead
      laptop. `~/Library/Mobile Documents` is TCC-protected so launchd cannot
      write there. Either grant the agent Full Disk Access or point `OFFSITE` at
      R2. R2 is the better answer, since Cloudflare is already in the stack.

---

## Next session

- [ ] **Read the three civil-society previews, then send.** TIB, BLAST and ASK
      are drafted and previewed to ops@ as of 2026-09-02, status `drafted` in
      `outreach/targets.json`. `npm run press -- --send` ships all three; name a
      file to ship one. **They are one-shot**, so read them first.
      Two judgement calls worth checking while reading. Each letter states
      plainly that the ledger holds one entry, on the reasoning that they will
      click and see it anyway and that the ask is their reach, not their
      admiration. And the TIB letter opens by inviting them to say it duplicates
      their own citizen-reporting work, which is honest but does hand them an
      easy no.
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
- [ ] **Decide what a first visitor lands on.** 167 visitor-days have produced
      **one report**. Nine press links now point at a ledger with a single
      entry. Marketing amplifies whatever the site already does, and right now
      that is close to nothing. This is the highest-value open problem and it is
      not a marketing problem.

---

## Known gaps, none urgent

- [ ] **Campaign attribution.** Every letter links to bare `https://somossha.me`
      with no marker, so there is no way to tell whether any traffic came from
      the 3,197 letters or the nine pitches. A `?src=` parameter recorded in
      `visits` would fix it for future sends. It cannot be applied backwards.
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
- [ ] **`review_note` and `reviewed_at` on `reports` are anon-readable.** Both
      null today. Never write anything into a review note that should not be
      public, or revoke the column grant.
- [ ] **Nonce-based CSP.** `script-src` still carries `'unsafe-inline'`, the
      standard Next.js tradeoff and the only remaining header weakness.
- [ ] **The 14 hard-bounced upazila offices.** Now carry `deliveryState:
      "bounced"` in the tracker, so they are findable rather than merely lost.
      Still skipped by every future run, because `send-batch.mjs` keys
      idempotency on the slug being *present* (`send-batch.mjs:141`), not on its
      state. Requeueing means new addresses from `scripts/find-uno.mjs` first,
      then either dropping those rows or teaching the idempotency check to
      reconsider a bounce. Re-contacting a government office is his call.
- [ ] **105 ZeptoMail rows still read `sent`.** Not a claim they arrived, it is
      the absence of evidence either way: opaque ids, send-only token, trial
      closed. Left unguessed on purpose. So confirmed delivery across the
      campaign is 367 of 509 upazilas, not 486.
- [ ] **Bangla letters close `বিনীত,`** rather than a literal "Sincerely,".
      Deliberate, since an English word would read as a seam in an otherwise
      Bangla letter. Change it if he disagrees.
