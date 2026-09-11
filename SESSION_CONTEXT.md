# Session handoff: 2026-09-10 → 09-11 (session 28)

**684 government offices now hold a letter, and the measurement that came back
says the letters were never the problem.**

Two findings dominate this session and they point the same way. The form is the
binding constraint, not reach. And land administration — which every round so
far has been aimed at — is the wrong service.

Session 27's handoff is archived at `docs/handoffs/SESSION_CONTEXT_27.md` and
still holds the names gate, the credential leak and the firewall work. Session
26's has the funnel design in full; session 24's has the mail pipeline.

**Read `TODO.md` first.** It is what is not done, ordered by cost of leaving it.
`CHANGELOG.md` is what each session bought. `docs/AUTOPILOT.md` is the mail
pipeline and backups. The project's standing notes are in
**`~/second-brain/somossha/`**, a separate root from `~/second-brain/wiki/`,
which belongs to a different project and shares nothing with this one.

---

## 1. What is waiting on you

Nothing here is code, and the first item is the whole project.

1. **Five real reports from people you actually know.** Human-gated and not
   automatable. It is the only way to learn whether the wizard is survivable by
   someone who is not its author. **Ask about a passport, NID or birth
   certificate, not land** — see §3.
2. **Fill in the form yourself, on a phone, and time it.** The one diagnostic no
   instrumentation gives. Whoever redesigns it should have felt it.
3. **Decide whether the outreach findings go public.** The written record is
   done. Publishing is blocked on the attribution decision, which is the same
   decision as the open signature-block item in `TODO.md`.
4. **Re-read the citizen-facing copy for land examples.** The registry was fixed
   this session; the copy was not. A visitor whose problem is a passport will
   read a namjari example and conclude the site is not for them.

## 2. The form is the binding constraint, measured 2026-09-11

| | |
|---|---|
| Landings | 226 |
| Form opens | 20 (8.8%) |
| Filings, ever | **0** |

The single report in the database does not register as `filed`, so it arrived by
script. **No member of the public has ever completed a report.**

8.8% land→form is reasonable intent, so the loss is not reach and not the
letters. It is entirely inside the six-step wizard. Two facts about that wizard
that should shape whatever comes next:

- **It shows ~27 fields and requires 8.** The required set is `division`,
  `district`, `officeId`, `categories`, `subject` (4–140), `narrative`
  (40–6000), `occurredOn`, `evidenceKinds`. Everything else, including every
  টাকা and দিন field, is `.optional()` in `lib/model/report.ts`.
- **No file upload is required.** `actions.ts:314` attaches only
  `if (files.length)`. The evidence step asks you to tick a kind, not to upload.

So of six steps, only three hold a required field, and step 3 can render as a
dashed "choose a kind above" placeholder that asks nothing at all.

**Standing rule, and it is deliberate: do not redesign the form until the step
counters have data.** Migration `0029` and `app/step/route.ts` shipped
2026-09-11 and record arrival at `where, what, count, proof, send`. Read with
`npm run funnel`. "The upload step loses everyone" and "they leave at the first
question" have no shared fix, and guessing between them is how a form gets
rebuilt in the wrong place. Counters started at zero on the deploy, so a window
spanning it shows form opens and nothing after — that is not a drop-off, and
`npm run funnel` prints that caveat itself.

As of the end of this session the step counters read **all zeros**. No traffic
yet.

## 3. Land is the wrong service, and three independent sources say so

This is the session's most consequential finding and it was not what anyone was
looking for.

- **TIB's June 2026 household survey ranks passport and BRTA above land** for
  bribery.
- **Reddit has zero land-grievance traffic.** `namjari`, `নামজারি`, `AC Land`,
  `tahsildar`, `land mutation`, `sub registry` return **no hits in any
  Bangladeshi room**. The live vocabulary is NID, passport, birth certificate,
  trade licence, holding tax, driving licence.
- **The largest single-service room in the country is a passport group**
  (E-Passport Bangladesh Volunteer Group, 435K members).

A passport or NID story is also socially sayable in a way a land story is not.
People tell it at a dinner table.

**From the same survey, and it resizes the entire ask: 63.6% paid a bribe and
only 10.3% ever complained.** Somossha is not competing for attention against
other options — it is asking people to do something nine in ten never do. That
argues for filing *with* a person rather than sending them a link, and against
reading a zero from any broad post as a verdict on anything.

### Channel constraints, measured the same day

| Channel | State |
|---|---|
| Facebook | Holds the volume, ~2.3M across four public groups. **Phone-gates new accounts**, which this project cannot do. The unblock is one person already in those groups, not a technical fix. Avoid the BRTA/NID দালাল cluster |
| Quora Bangla | **The only tier-1 room reachable on an email address alone.** Answers rank in Google Bangla, so they compound where a post does not |
| Reddit | **Comment-only.** 0 external-link posts in ~70 sampled in each of r/bangladesh and r/Dhaka. r/Chittagong is the surprise: a quarter the size with nearly twice the engagement (median 7 comments) and posts that already name the specific office |

Full room tables, copy templates and the don'ts are in
`~/second-brain/raw/Somossha Outreach/campaign-citizens.md`, sections **F**
(Quora), **G** (Facebook) and **H** (Reddit).

**Rule F2, and it is not optional: every official fee and day-count must be
verified against a citizens' charter before it is posted anywhere.** Do not let
a number be supplied from memory.

## 4. What shipped this session

Seven commits, all pushed. Production deployed and verified.

| Commit | What |
|---|---|
| `913c99f` | Decode subjects before classifying, so DMARC reports stop reading as replies |
| `ad180ce` | The district round, and an attributed letter that renders |
| `96fad77` | Measure which form step loses people, instead of guessing (migration 0029) |
| `0a70a53` | Point the migration range at 0029 |
| `18b7b4d` | Stop `proxy.ts` 404ing the form-step beacon, and guard the class |
| `486509e` | Record session 28 in `CHANGELOG.md` / `TODO.md` |
| `3132978` | Point the office picker at the services people actually complain about |

### The DC round

64 letters, one per district, 64 unique addresses, 64 unique message ids, zero
failures and zero bounces. Every address came off that district's own
`/pages/officers` page rather than a pattern — four legacy spellings
(`dcchittagong`, `dccomilla`, `dcjessore`, `dckhagrachari`) survive in the list
and are the proof. **NO ADDRESS IS EVER GUESSED.**

The letter drops two claims the earlier UNO letter made and could not keep. It
no longer says names are not published, because there is no general pre-publish
review, only a narrow names gate — the honest form is that we do not *ask* for a
name and remove one when told. And it no longer says the office's reply cannot
be edited, because `reply_body` is a plain column the service role can rewrite;
that was a policy promise dressed as a technical guarantee.

### The office picker now points at the right services

`COMMON_OFFICES` is shown before anyone types, and `rank()` promotes its members
a whole tier, so **it decides what is found as well as what is browsed**. It led
with the two land offices and **had no NID counter on it at all**. Reordered to
passport, NID, union parishad, BRTA, city corporation.

Separately, no office answered to `জন্ম নিবন্ধন`, `ট্রেড লাইসেন্স`,
`হোল্ডিং ট্যাক্স`, `ড্রাইভিং লাইসেন্স` or `NID`. Someone searching their own
problem in their own words got an empty list with no hint the office was in the
registry under another name. Aliases added to six offices; all eleven test terms
resolve and `নামজারি` still reaches the union land office.

**The field also stopped defaulting to the union land office.** A default on a
required field files a report against an office the reporter never named. Both
stepped forms needed an explicit emptiness check, because the chosen id leaves
in a hidden input and browsers exempt hidden inputs from constraint validation —
without the check the reporter sails past the question and is thrown back to it
from the submit button five steps later.

## 5. The gotcha that cost the most time, and how to recognise it again

**Next 16 renamed `middleware.ts` to `proxy.ts`.** Same runtime, same matcher,
default export instead of named. That rename is why the file was invisible to
every search for `middleware.ts`.

`proxy.ts` rewrites any extensionless path to `/bn<path>`. **A route outside
`app/[lang]` that is not explicitly exempted answers 404 while being perfectly
healthy.** `next build` lists it, the manifests contain it, and `next start`
reproduces the 404 — which is the only useful signal, because it rules out
Vercel. This has happened **four times**: `/hit`, `/step`, `/data`, `/api`.

`/step` was the worst kind, because it would not have lost data — it would have
manufactured a **false finding**, showing every reporter abandoning at question
one.

Ruled out in order before finding it, so nobody repeats the search: edge cache
(forced rebuild, still 404 with `MISS`), `vercel.json` (none exists),
`next.config.ts`, Vercel project settings (all defaults), Vercel firewall (no
rules), build output (`ƒ /step` present), local manifests (present), local
`next start` (reproduced). The thing that found it was `next dev`, whose request
log prints `proxy.ts: 3ms`.

Diagnosing from outside, the headers are decisive:

- `x-matched-path: /404` — no route matched. This bug.
- `x-matched-path: /data/[set]` — the route matched and the handler returned
  404. This is the keyed CSV export behaving **correctly** for a stranger, and
  it is not a regression. It was investigated and cleared this session.
- `x-vercel-cache: HIT` vs `MISS` — stale edge copy vs genuine miss.

`scripts/route-guard.mjs` now closes the class statically and runs inside
`npm run verify`. Verified in both directions: it passes with "4 language-less
routes, all exempted" and exits 1 on a temporary `app/__guardtest/route.ts`.

## 6. Infrastructure details that are easy to get wrong

**Never run `supabase db push` against this project.** `supabase migration list`
reports `remote: ""` for all of 0001–0029: the remote has **no migration history
at all**, because every migration to date was applied by hand. A push would
replay all of them against a database that already holds those objects. Apply
one at a time:

```bash
PGPASSWORD="$(cat ~/.somossha/supabase_db_pass)" \
  psql "$(cat supabase/.temp/pooler-url)" -f supabase/migrations/00XX_name.sql
```

`supabase/.temp/pooler-url` carries **no password**, which is why `PGPASSWORD`
is separate. Verify the result from the catalog (`pg_get_functiondef`) rather
than assuming it. 0029 was applied and verified this way.

**The ambient `supabase` and `vercel` CLI auth in this shell belongs to another
project.** Check before deploying anything:

```bash
vercel whoami --token="$(cat ~/.somossha/vercel_token)"   # must print somossha-me
vercel --prod --yes --token="$(cat ~/.somossha/vercel_token)"
```

That runs from the repository directory and succeeded on 2026-09-11. The older
note saying it returns `BLOCKED` and needs a `.git`-free `rsync` copy is out of
date; the fallback is still documented in `README.md` in case the block returns.

**Working directory drift is real in this project.** The session's primary
directory is the Obsidian vault, not the repo. A bare `ls "app/[lang]/"` or a
`psql "$(cat supabase/.temp/pooler-url)"` will fail with a confusing error. Use
absolute paths or prefix with `cd /Users/amsiddique/Projects/somossha-web &&`.

**Memory was found stale and corrected rather than trusted.** The infrastructure
memory asserted "ZeptoMail is effectively dead… standing rule: ZeptoMail never
carries outreach." That is contradicted by observation: `dc-tracker.json` shows
`provider: zeptomail` on all 64 DC letters, and all 684 government letters went
that way. The memory is fixed, but the **live risk stands** — ZeptoMail is now
carrying outreach that a written rule had declined.

**A test beacon writes a real row.** Verifying `/step` in production with `curl`
put a phantom `where` arrival into `campaign_daily`. It was deleted and the
funnel re-read clean. If you smoke-test the beacon, clean up after it, or
tomorrow's funnel reads a drop-off that never happened.

## 7. Decisions made this session, so they are not relitigated

- **Measurement before redesign on the form.** Two failure modes with opposite
  fixes; guessing between them rebuilds the wrong thing.
- **The registry fix was *not* treated as a form redesign.** It does not depend
  on knowing which step loses people, so the "wait for counters" rule does not
  cover it. Narrow reading of the gate, deliberately.
- **No default on the office field**, accepting one extra tap, because a
  silently attributed report is worse than a required answer.
- **Land stays in the registry and on `COMMON_OFFICES`**, just not first. It is
  a real grievance; it is not what a first-time reporter arrives holding.
- **Declined, twice, and the answer did not change when the deadline tightened:**
  posing as a human in live conversations with real people, and mass-DMing
  10–100 strangers. Also declined: writing reports into the ledger to hit a
  count. A public evidence ledger making specific claims about named government
  offices, seeded with fabrications, destroys the only asset the project has and
  puts the operator's Cyber Security Ordinance exposure on claims nobody can
  substantiate. The honest path is task #1 in §1.

## 8. Open questions

- **Attribution.** The outreach letter names the operator and 684 government
  offices now hold it — 367 upazila, 330 MP, 64 DC. Larger than any
  shared-vendor joint, already executed, not recallable, and *knowingly*
  extended on 09-10 and 09-11 rather than inherited. Real name in a
  government-recipient signature is the standing authorised exception. What is
  still open is everything downstream, including RTI, since Form ক is a named
  application.
- **The MP ask invites "who runs this."** That promotes the signature decision
  from trailing to blocking. Success is itself the risk: a surge of aggrieved
  citizens is the exact condition the deliberately under-catching names gate was
  tuned against.
- **The repo remote is `git@github.com:AkramSid/somossha-web.git`** — a
  real-name account. It is private deliberately, and must stay private.

## 9. Next steps, in order

1. Five real reports from people you know, about passport / NID / birth
   certificate. Nothing else on this list matters as much.
2. Fill in the form on a phone and time it.
3. Read `npm run funnel` once there is traffic. Only then touch the wizard.
4. Fix the land-first framing in the citizen-facing copy.
5. Quora Bangla answers, fees verified against a citizens' charter first
   (rule F2). Reddit comments under existing complaints, never link posts.
6. Resolve attribution, then decide whether the outreach findings go public.
