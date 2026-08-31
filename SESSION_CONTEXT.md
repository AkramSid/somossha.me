# Session handoff: 2026-08-31 (session 22)

Session 22 shipped **7 commits**, all pushed. No database migration, no new
subsystem. This was a session about **finishing the outreach campaign and
making the record of it survive a reboot** — which it now does.

The headline: **480 of 488 contactable upazila offices have been invited.**
Eight remain, and the reason is quota, not process. The second headline is
smaller and more annoying: **ZeptoMail is permanently dead for this project**,
and the reason is not what "per day limit exhausted" says it is. Read item 1
before you try to send anything.

Two OpSec firewall violations were found this session, neither of which
anybody was looking for. They are item 5. They are not urgent in the sense of
breaking a build; they are urgent in the sense that the whole point of this
project is that the operator is not identifiable.

---

## What is waiting on you

### 1. THE MAIL SITUATION, which is different from what you were told last session.

Last session's handoff said both providers were "out of daily quota." Half of
that was wrong, and the wrong half cost real time to work out.

| Provider  | Real ceiling | Resets? |
| --------- | ------------ | ------- |
| Resend    | ~200/day     | **Yes**, at 00:00 UTC |
| ZeptoMail | ~100 for the **entire trial** | **No. Never.** |

ZeptoMail's rejection is actively misleading. It returns `403` with **both**
`SM_133 "Trial mail sending limit exceeded"` and `SMI_115 "Per day limit
exhausted (target_value 100)"`. The second one is a lie — or at least it is
the wrong frame. Proof: on 2026-08-31 the tracker recorded **zero** ZeptoMail
sends, and ZeptoMail still refused the very first call of that day. A daily
cap cannot be exhausted before the day's first send. The trial total is spent
and waiting does nothing.

**Only Zoho's manual KYC review lifts it, and Zoho declined the review.** The
decline is understandable in hindsight: the submitted answer described "one-
time outreach emails inviting individual Upazila Nirbahi Officers," and
ZeptoMail is a transactional-only product. Cold outreach is exactly the use
case they reject.

**A corrected answer is drafted and ready to paste** into the ZeptoMail KYC
form. It withdraws the outreach use case entirely and describes only the four
genuinely transactional flows in the app, including an honest disclosure that
`officeNotice` is written but not yet wired to any call site. It lives in this
session's transcript rather than in a file — if it is gone, it is
reconstructible from `lib/email/templates.ts` plus a pass over the call sites
in `app/`, which is fifteen minutes of work, not an hour.

**The constraint that follows from all of this:** ZeptoMail must never carry
outreach again, even if a future KYC review passes. If it does, the account
gets terminated and the transactional path — sign-in links, receipts, right of
reply — goes with it. Outreach rides Resend. That is now written into
`ARCHITECTURE.md` so it does not get relitigated.

### 2. Six offices are unsent, and the only thing they need is the clock.

```
sherpur-sherpur-sadar   sherpur-nalitabari   sherpur-sreebordi
sherpur-nokla           sherpur-jhenaigati   netrokona-netrokona-sadar
```

Netrokona Sadar joins the queue because the guard bug in item 4 is fixed. It
was never a mail problem, only a blocked address.

Resend's quota resets at **00:00 UTC**, which is 8:00 PM EDT. After that:

```bash
cd ~/Projects/somossha-web
node --env-file=.env.local --experimental-strip-types \
  --import ./scripts/ts-resolve.mjs scripts/send-batch.mjs --limit 10
```

The script is idempotent against `outreach/tracker.json`, so the 480 already
contacted are skipped automatically. `--limit 10` is deliberate headroom over
the 6 that will actually go: it costs nothing, and it means a miscount does not
silently truncate the run.

### 3. Ten offices bounced, and the tracker will skip them forever unless you act.

This is the real finding behind the "did anyone open or reply?" question, and
it is worth understanding rather than just fixing.

Of the 190 sends in the 2026-08-31 batch, **10 hard-bounced at the provider**.
The tracker recorded all 190 as `deliveryState: 'sent'`, because the tracker
records what the API *accepted*, not what was *delivered* — those are different
events, separated by minutes. So:

- **Real reach is 470, not 480.**
- Because the idempotency guard keys on the presence of a slug in the tracker,
  those 10 offices are now permanently invisible to `send-batch.mjs`. They will
  never be retried by any future run.

Requeueing them was offered twice this session and never approved, so nothing
was changed. The fix, when you want it, is to delete those 10 rows from
`outreach/tracker.json` and re-run the batch — but **get the bounce list from
Resend's API first**, not from the tracker, because the tracker does not know.

### 4. Three addresses are malformed, and one of those is a bug in our own guard.

| Slug | Address | Verdict |
| ---- | ------- | ------- |
| `gopalganj-kashiani` | `unokasiani.mopa.gov.bd@gmail.com` | Genuinely broken. Two addresses collapsed into one on the government's own portal; delivers to neither office. Correctly blocked. |
| `gaibandha-phulchari` | `uno.phulgai5@gmail.com` | Correctly blocked — the local part is not this upazila's name. |
| `netrokona-netrokona-sadar` | `unontksadar@yahoo.com` | Was our bug. **Fixed in `4764b51`**, and the office is now in the send queue. |

The third one was worth fixing, and is done. `scripts/send-batch.mjs`'s
`nameForms()` had a docstring that explicitly named `unontksadar@` as the
Netrokona Sadar case it handled, and then did not handle it. The skeleton
comparison produces `ntksdr` from the address against `ntrknsdr` from the name:
two edits and two characters apart, so `within1`'s length check rejected the
pair before it counted anything. (Last session's handoff said three edits. It
is two, and the distinction matters, because two is exactly the tolerance
somebody would be tempted to widen `within1` to.)

The gap is that `ntk` is an *abbreviation* of Netrokona, and a consonant
skeleton has no concept of abbreviation. The fix is `DISTRICT_ABBR`, an
explicit table keyed on `districtId`, rather than a looser `within1`, which
would start letting real mis-scrapes through. Verified across all 509 rows with
the tracker bypassed: blocked drops from 3 to 2 and no other row moves.

### 5. Two OpSec firewall violations, both live, neither fixed.

**5a. `developer@pliho.com` is hardcoded into the app.**
`lib/admin-auth.ts:29` — `export const ADMIN_FACTOR_EMAIL = 'developer@pliho.com'`.
It is referenced in a comment at line 10 and, worse, **printed into the body of
an outgoing email** at line 67. So a real-name domain is being transmitted to
recipients by an anonymously-operated platform. Replacing it with a
clean-domain address was offered and not approved, so it stands.

**5b. Somossha and Pliho share one Resend account.**
The account holds both `somossha.me` and `pliho.com`. That is a billing and
tenancy link between the anonymous project and the real-name one — precisely
what the firewall in `CLAUDE.md` prohibits. It also has a mundane operational
cost: the two domains **share the ~200/day quota**, so Pliho traffic eats
Somossha's outreach budget.

Neither is fixable from inside the codebase alone. 5a is a one-line change plus
an address to point it at; 5b needs a fresh Resend account, a fresh domain
verification, and a new API key in Vercel.

### 6. The privacy change has not been announced.

`app/[lang]/privacy/page.tsx` has a "Changes" section promising that
significant changes are announced on the homepage. Analytics went in this
session and the privacy text changed in both languages to match — but no
homepage announcement was written. The promise is currently unkept.

### 7. Carried forward, still open, not touched this session

- **The nameserver fingerprint.** `somossha.me` and `pliho.com` still share a
  Cloudflare account and therefore a nameserver pair — a public, irreversible
  link between the domain and the real-name account behind it. `SECURITY.md`
  has carried this as its top item for several sessions. The fix is a new
  Cloudflare account and a zone move: minutes of work, but yours to do, and
  nothing in the codebase can compensate for it.
- **21 upazilas have no discoverable UNO email** — all 15 Dhaka-city thana
  offices plus `kishoreganj-austagram`, `chandpur-hajiganj`,
  `jhenaidah-kotchandpur`, `meherpur-gangni`, `bhola-bhola-sadar`,
  `sunamganj-south-sunamganj`. Each carries a `lookupNote` in
  `outreach/upazilas.json` explaining why. Nobody has decided whether to try
  harder, skip them, or route through the district office.
- **Press outreach is half-done.** Ittefaq, Bangladesh Pratidin, Channel 24 and
  Somoy TV were never verified — that pass was interrupted mid-Ittefaq and
  never resumed. Samakal's contact is flagged unconfirmed (likely ad sales, not
  a news desk) and excluded on purpose. `pitch-press-bangla-generic.txt` still
  has a placeholder recipient and must not be sent as-is. No guessed address
  has been used anywhere in this list: every contact either has a live-browser
  confirmation or is absent.
- **The BAIRA send** (2,486 agencies, 2,711 unique addresses) still needs your
  explicit go-ahead; you asked to see it before any send.
- `SOMOSSHA_EXPORT_KEY` still unset in Vercel.
- **`officeNotice` has no call site.** `lib/email/templates.ts:118` exports it;
  nothing in `app/` or `lib/` calls it. The right-of-reply email — which the
  content rules in `CLAUDE.md` treat as structurally required — is written but
  not wired.
- **Does `POST /hit` still earn its request?** With Vercel Analytics installed
  there are now two page counters. `/hit` gives daily-unique visitors via a
  rotating HMAC and owns its own data; Analytics gives a dashboard for free.
  Keeping both is defensible; nobody has actually decided.

---

## What got done this session

Seven commits, oldest first, `fabda78`..`HEAD`. All pushed.

### `e6156cb` Record the 190 outreach sends from the Aug 31 batch

The tracker had 290 rows committed and 480 on disk. The 190-row delta was
verified legitimate before committing — 480 entries, 480 unique slugs, zero
missing `messageId` — rather than assumed. This was the most important commit
of the session: an uncommitted tracker plus an announced reboot is how a
campaign record gets lost, and losing it means re-sending unsolicited mail to
government offices that already received it.

### `c974fdf` Correct what the two mail providers actually cap at

`lib/mail.ts`'s docstring claimed both providers cap around 100/day and that
the pair yields ~200 combined. Both halves were wrong. Replaced with the
measured ceilings and the `SM_133`/`SMI_115` trap. No behaviour change — this
is a comment fix, and it is here because the wrong comment is what made last
session's handoff wrong.

Related, unfixed: **`lib/mail.ts:159` discards ZeptoMail's error when it falls
back to Resend.** That is why a stalled batch only ever shows Resend's 429 and
why ZeptoMail's permanent exhaustion stayed invisible for a whole session.

### `21fe570` Select press pitches by argv instead of by editing the list

`scripts/press-send.mjs` had its recipient list hardcoded, so sending a subset
meant editing the script. Now `process.argv.slice(2)` overrides, falling back
to the full list.

### `f579d96` Declare a licence on the Dataset node

Google Search Console flagged `Datasets → Missing field "license"`.
`components/StructuredData.tsx` now declares CC BY 4.0 — **scoped to the
compilation**, the ledger as an assembled dated set of rows, and explicitly not
to the copyright in any individual submission, which the site never asked a
citizen to reassign.

Attribution here is substantive rather than ceremonial: a figure lifted from
this ledger without a link back becomes an unsourced claim about a named public
office, which helps nobody.

### `f1853ac` Count page views, and say so on the privacy page

`@vercel/analytics` installed, `<Analytics />` in `app/[lang]/layout.tsx`.

**This commit is a package.** The privacy page said, in both languages, that
the site runs **"no analytics scripts."** Installing analytics without changing
that sentence would have made a live published promise false. `lib/i18n.ts` was
updated in the same commit — Bangla at ~706, English at ~1441 — and both
`updated` dates bumped. The privacy page's own docstring is the governing rule
and says so directly: *"If any of those statements stops being true, this page
is wrong and has to change in the same commit as the code that broke it."*

The new text is narrow and true: cookieless, first-party, no device storage, no
IP retained. First-party matters mechanically as well as rhetorically — in
production the script is served from `/_vercel/insights`, so the CSP in
`next.config.ts` needed no new host. In dev it loads from
`va.vercel-scripts.com`, which is why the console complains locally and not in
production.

### `5182281` Keep the outreach letter in the repo instead of /tmp

`outreach/letter-c861c4.pdf` — 441054 bytes, sha256
`16e1a2eab92061fa8b60a39156f09d342b2d84ecb1b97d9a51a0934ccaf6a29c`, verified
identical to the `/tmp` original before that original became unreachable.

Both `scripts/send-batch.mjs:171` and `scripts/invite.mjs:80` read from
`/tmp/somossha-c861c4.pdf`. You announced a reboot. `/tmp` empties on reboot.
The next batch run would have died at `readFileSync` *before* the send loop,
which — because the previous failure mode in this exact script was also a quota
problem — would have read as a quota problem and sent somebody down entirely
the wrong path.

The letter matters more than the path suggests: it was **hand-printed from the
report print route**, not generated by a script, so it cannot be regenerated.
Every office already contacted received this exact file, and the remaining ones
have to receive the byte-identical document.

### Docs (final commit)

`README.md`, `ARCHITECTURE.md`, `SESSION_CONTEXT.md`. Mail ceilings corrected
in all three, analytics documented, the reach numbers recorded (480 contacted,
470 actually reached), and eight new entries appended to `ARCHITECTURE.md`'s
"Decisions not to relitigate."

---

## Key decisions made, so they don't get relitigated

**Email open tracking stays off.** `open_tracking: false` means open data is
structurally unavailable — "we cannot see" rather than "nobody opened." It was
left off deliberately, not for lack of a toggle. Open tracking works by
embedding a pixel that phones home when a message is viewed. Doing that to a
government officer, from an anonymous platform, in a first-contact letter
asking them to trust that platform's handling of citizen data, is a
contradiction that a modest engagement metric does not buy out of.

**Delivery state is read from the provider, never from the tracker.** The
tracker records API acceptance; bounces happen afterward. The 10 bounces this
session were invisible in the tracker and visible in Resend.

**Analytics and the privacy page move in the same commit, always.** Not a style
preference — the privacy page is written as a description of the build rather
than as a policy document, which means code changes can falsify it.

**The Dataset licence covers the compilation, not the submissions.** Citizens
were never asked to assign copyright and will not be retroactively deemed to
have done so.

**ZeptoMail never carries outreach**, KYC outcome notwithstanding. See item 1.

**The letter lives in the repo.** An irreplaceable artefact does not live in a
directory the operating system is entitled to empty.

---

## Gotchas that cost real time this session

**`send-batch.mjs --dry` does not test the attachment path.** `--dry` exits at
line 164; the `readFileSync` of the PDF is at line 171. A green `--dry` proves
nothing about whether the letter is readable. Verify the file directly (`%PDF`
magic bytes) instead.

**Search Console validates against the live site, not your working tree.** The
Dataset licence fix failed validation twice because it was committed but
unpushed, so Google re-crawled the old markup. Push, then fetch the live page
and parse the JSON-LD out of it to confirm, *then* click VALIDATE FIX.

**`node -e` with both `require()` and top-level `await` throws
`ERR_AMBIGUOUS_MODULE_SYNTAX`.** Use `import('node:fs').then(async fs => …)`.

**`git status --short --cached` is not a valid flag combination.** Exits 129.
Use `git diff --cached --stat`.

### Carried from session 21, still true, and still the most expensive item here

**The Supabase and Vercel credentials in this shell are not this project's.**
`supabase projects list` and the ambient `$VERCEL_TOKEN` both authenticate to a
**different account** — Compliance Technologies / 4eye.me / Pliho — which cannot
see `somossha-web` or its Supabase project at all. The files in `~/.somossha/`
are authoritative; use them explicitly:

- `~/.somossha/supabase_token` — Supabase PAT scoped to the `somossha` project
  (ref `tvtrybeakamaykmlenqi`, org `ahzhvxwbqehhqttbhlmc`, `eu-central-1`).
  `export SUPABASE_ACCESS_TOKEN=$(cat ~/.somossha/supabase_token)` before any
  `supabase` command.
- `~/.somossha/supabase_db_pass` — the direct Postgres password. Connect via the
  pooler, which is reachable where the direct host sometimes is not:
  `postgresql://postgres.tvtrybeakamaykmlenqi:<pass>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`
- `~/.somossha/credentials.env` — the correct `VERCEL_TOKEN`. Project id
  `prj_lYoS8P02vBYWaeQAJMag53rPGHGt`, team id `team_QORllSTtzyLywAqMAsWVoZdX`;
  the confirm-a-deployment command is in `README.md` under "Deploy".
- `~/.somossha/cf_token` — Cloudflare, scoped `Zone:DNS:Edit` on `somossha.me`
  only. It cannot read Email Routing, which is why inbound-mail questions cannot
  be answered from this shell.

**`supabase db push` cannot be trusted for this project.** `supabase migration
list` shows `0001` through `0021` with an empty `remote` column even though
`0001`–`0020` have been live for weeks: the CLI's history table was never
populated, because migrations have always landed by hand against the pooler.
`db push` would try to replay all of them from scratch. Apply new migrations
directly.

**Session numbering follows git tags (`session-N`), not `npm run stats`'s own
count.** The stats tool can only see whatever transcripts still exist in
`~/.claude/`, which get pruned, so `SESSIONS.md`'s table numbering is allowed to
disagree with the tag sequence. Both are real; they count different things.
`SESSIONS.md` is generated — regenerate it, do not hand-edit it.

---

## Concrete next steps, in priority order

1. **After 8:00 PM EDT**, run the batch command in item 2. Five offices, and
   then the contactable list is complete.
2. **Paste the corrected ZeptoMail KYC answer.** Transactional flows only; do
   not mention outreach.
3. **Decide on the 10 bounces.** Pull the bounce list from Resend, then either
   requeue with corrected addresses or record them as unreachable — but do not
   leave them silently skipped, which is the current state.
4. **Fix `developer@pliho.com`** in `lib/admin-auth.ts:29`. One line, plus an
   address on a clean domain to point it at.
5. **Split the Resend account.** Somossha needs its own; the shared tenancy is a
   firewall violation and a quota tax at the same time.
6. **Announce the privacy change** on the homepage, as the privacy page promises.
7. ~~Fix the `unontksadar` guard bug.~~ Done, `4764b51`.
8. **Wire `officeNotice`.** Right of reply is a content rule, not a feature.
