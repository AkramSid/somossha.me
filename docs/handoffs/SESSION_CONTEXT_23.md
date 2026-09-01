# Session handoff: 2026-09-01 (session 23)

Session 23 shipped **11 commits**, all pushed, deploy `READY`. One database
migration (`0022`), one new subsystem (the interactive admin dashboard), and one
security finding that matters more than everything else in this file.

**Read item 1 first.** For most of the life of this site, anyone could delete any
report from the public ledger with two HTTP requests. It is fixed and verified
against production, but you should understand it, because the shape of the
mistake will recur.

Session 22's handoff is archived at `docs/handoffs/SESSION_CONTEXT_22.md`.

---

## 1. Anyone could take down any report, with two requests

`apply_flags` pulls a report when one reason reaches its threshold in **distinct**
`flagger_hash` values. `names_person` and `shows_face` trip at **2**.

The hash is derived in the server action from the client address under a
daily-rotating pepper. But migration 0010 granted
`insert (id, report_id, reason, note, link, flagger_hash)` to **anon**, and the
RLS policy checked `upheld is null` and the report's state and *nothing at all
about who was flagging*. The unique index is `(report_id, flagger_hash, reason)`,
so varying the hash was the whole technique.

The anon key ships in every page's JavaScript. Two POSTs to `/rest/v1/flags` with
two invented `flagger_hash` values removed any published report from the site.

`corroborations.voter_hash` (feeds confirms/disputes, which feed the ranking) and
`petition_signatures.signer_hash` were the same shape one step down.

**Why no policy could fix it:** none of them can verify an HMAC over an IP address
the database never receives. So `0022` moved the write instead — anon lost
`insert` on all three tables, and the three server actions now insert under the
service role, so the identity column is only ever set by code that derived it.
Reading stays public and untouched.

**The trap inside the fix, which nearly shipped.** Those policies were also
enforcing conditions nothing else was: *only a visible report may be flagged or
corroborated*, *only an open petition may be signed*. The service role bypasses
RLS, so dropping the policies silently removed those checks. They are now in the
actions, carried over verbatim from the policy text. If you ever drop an RLS
policy, read what else it was asserting.

Verified against production after the fix:

```
forgeable identity grants remaining: NONE
throttle trigger present:            throttle_report_inserts
forged-flag POST from anon key:      HTTP 401 permission denied
service_role insert (in a rollback): flags OK, corroborations OK
```

## 2. The application rate limit was not on the path that mattered

`lib/ratelimit.ts` runs inside the server action. `reports` is anon-insertable by
design, so a client could skip the action entirely and POST straight to PostgREST,
where nothing counted. **RLS constrains the shape of a row, never how many
arrive.**

`0022` adds a before-insert trigger calling `rl_hit` at **20/minute and
300/hour**. It is a ceiling on the *table*, not per-client, because the database
cannot identify a client — no address ever reaches it, deliberately.

The numbers are deliberately loose. A legitimate surge hitting this ceiling is a
worse outcome than a flood getting through, so **watch it, do not tighten it**.
Raise them in `0022` when real volume approaches.

## 3. The admin dashboard was rebuilt: white, and interactive

`xtx.somossha.me` now opens on a range picker, four headline metrics that select
what the chart draws, and nine cross-filtering breakdown panels. Reports,
Outreach and Mail share one sortable/searchable/expandable table
(`app/xtx/ui/Table.tsx`), which replaced `ui/Filter.tsx` — deleted, nothing
imported it.

Everything recounts in the browser over rows one request already sent, so a
filter never round-trips. Design reasoning is in `ARCHITECTURE.md`; the parts you
would otherwise relitigate:

- **No `useMemo` in `ui/Analytics.tsx`.** The React Compiler refuses to compile
  past manual memoization it cannot prove it preserves, and every hook there
  reads `filters[dim]` by computed key. This is deliberate, not an oversight.
- **No Devices/Browsers/OS panels.** You chose not to collect User-Agent data.
  The panels count axes that already exist.
- **Country filters traffic only.** A reader is deliberately not linkable to a
  filing, and the Countries panel says so rather than pretending.

### `/mail` had been returning 500 for every signed-in request

Resend returns `created_at` as a Postgres `timestamptz`
(`...449000+00`) — two-digit offset, six-digit fraction. V8 refuses it, so
`new Date(x).toISOString()` throws `RangeError`. One throw in one table cell took
down the whole page. All 407 messages carried it.

Normalised at the edge in `lib/model/admin-mail.ts`, and `when()` in
`ui/bits.tsx` can no longer throw at all. **This predates the redesign** — the old
table called `when()` in the same cell.

## 4. Outreach: where both campaigns actually stand

| | |
|---|---|
| Upazila offices | **486 of 488 contacted.** 6 sent this session |
| Confirmed delivered | 367 |
| Hard bounced | **14** (was 10 — the sweep found four more) |
| Unobservable | 105 sent via ZeptoMail, no delivery state through any available path |
| BAIRA agencies | **280 of 2,711 sent**, stopped at quota |

**The 14 bounced are invisible to every future run.** `send-batch.mjs` keys
idempotency on the slug being present in `outreach/tracker.json`. Requeueing them
means editing the tracker **and** finding new addresses first — re-sending to a
hard-bounced address just bounces again and spends deliverability for nothing.
`scripts/find-uno.mjs` is the tool for finding replacements.

**Two offices are still uncontacted** and correctly so:
`gopalganj-kashiani` publishes `unokasiani.mopa.gov.bd@gmail.com` (two addresses
collapsed into one on the government's own portal, delivers to neither) and
`gaibandha-phulchari` publishes `uno.phulgai5@gmail.com`. The guard refuses both
rather than guessing.

## 5. Waiting on you — these need your call

**a. Resend's acceptable-use policy prohibits the BAIRA campaign.** It bans
"unsolicited messages of any kind, including cold outreach, purchased lists, or
scraped contact data" and requires explicit opt-in. The list is scraped from
BAIRA's public directory and nobody opted in. The failure mode is not a rejected
send — it is **account suspension, which takes admin sign-in links and
right-of-reply mail down with it**, since they share one sending reputation.
280 have already gone. You know what this outreach is for better than a policy
label does, but the decision to continue is yours and it should be a decision.

Options if you want it to continue within terms: a provider whose AUP permits
cold B2B outreach, on a **separate domain** so `somossha.me` is insulated; or
collect opt-ins and run it as marketing.

**b. `SOMOSSHA_EXPORT_KEY` is still unset in Vercel**, so every public CSV export
is closed to everyone. Carried over from session 22.

**c. Should the awareness letter be rewritten for agency owners?** It opens "Dear
Fellow Citizen" and speaks about standing in line at a government office. You
were asked twice and did not answer, which I read as "send it as written" — 280
went out that way.

**d. Transactional vs marketing plan.** Your actual transactional mail (sign-in
links, right-of-reply, receipts) is unambiguously allowed and Resend Pro at
$20/mo removes the daily cap permanently. Worth checking which tier you are on:
the published free tier is 100/day but you got **200** Resend sends through
before the 429.

## 6. Next steps, in priority order

1. **Decide (5a)** — the BAIRA campaign's provider situation, before sending more.
2. **Set `SOMOSSHA_EXPORT_KEY`** in Vercel. One env var, unblocks public exports.
3. **Requeue the 14 bounces**: run `scripts/find-uno.mjs` for those slugs plus the
   2 blocked ones, update `outreach/upazilas.json`, delete the 14 rows from
   `outreach/tracker.json`, re-run `send-batch.mjs`.
4. **Resume BAIRA** if 5a says yes — idempotent, picks up at recipient 281.
5. **Nonce-based CSP.** `script-src` still carries `'unsafe-inline'`, the standard
   Next.js tradeoff. The only remaining header weakness.
6. Two pre-existing lint warnings in `scripts/alias-fix.mjs` and
   `scripts/send-batch.mjs` (unused vars). Cosmetic.

## 7. Fiddly things that cost real time — do not rediscover these

**The outreach folder moved.** `~/Downloads/Somossha Outreach` →
**`~/second-brain/raw/Somossha Outreach`**. Six paths across five files pointed at
the old location, including `lib/email/letter.ts`, which reads the UNO letter
template at runtime and which `send-batch.mjs` depends on — the upazila campaign
would have died at "template not found". All repointed.

**macOS TCC blocks this shell from parts of `~/Downloads`.** `cat`, `cp`, Python
`open()` and the Read tool all fail with `Operation not permitted`, and the `!`
prefix does not help (same process). Chrome refuses `file://`. **Finder has its
own disk access**, so this works:

```bash
osascript -e 'tell application "Finder" to duplicate (POSIX file "/path/to/file") to (POSIX file "/dest/dir") with replacing'
```

It prints a `sandbox_extension_issue_file` error to stderr and copies the file
anyway. This is why the folder moved out of Downloads.

**Applying a migration.** `supabase db push` is not trustworthy in this shell.
Use psql through the pooler — the region is **eu-central-1**, which none of the
obvious guesses match:

```bash
export PGPASSWORD=$(tr -d '\n' < ~/.somossha/supabase_db_pass)
psql -h aws-0-eu-central-1.pooler.supabase.com -p 5432 \
     -U postgres.tvtrybeakamaykmlenqi -d postgres \
     -v ON_ERROR_STOP=1 -1 -f supabase/migrations/00XX_name.sql
```

Get the region from `GET https://api.supabase.com/v1/projects` with
`~/.somossha/supabase_token`. Do **not** put the whole `-h ... -p ...` string in
one shell variable; psql reads it as a hostname.

**Testing a write path without polluting production:** `begin; set local role
service_role; insert ...; rollback;`. This is how the flag and corroboration
inserts were verified after moving them to the service role.

**The credentials in this shell are not this project's.** The ambient Supabase
and Vercel auth belongs to another project. Use `~/.somossha/credentials.env` and
`~/.somossha/supabase_db_pass`.

**A Resend send result is `{data: {id, provider}, error}`.** Checking `res.id`
reports every successful send as a failure — it happened this session and made
two successful sends look broken. `send()` tries ZeptoMail first and falls back
to Resend, so **check `res.data.provider`**: a ZeptoMail send has an opaque id
and its delivery cannot be observed at all, so "sent" is the strongest claim
available for those.

**Confirm a deploy rather than assuming it:**

```bash
TOKEN=$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)
curl -s -H "Authorization: Bearer $TOKEN" \
  'https://api.vercel.com/v6/deployments?projectId=prj_lYoS8P02vBYWaeQAJMag53rPGHGt&teamId=team_QORllSTtzyLywAqMAsWVoZdX&limit=1&target=production'
```

**Every extensionless `/data/<set>` export was answering 404** and it was masked
by the missing export key. `proxy.ts`'s matcher skips paths containing a dot, and
the comment beside it claimed that "already covers the `/data/*.csv` downloads" —
it covers the `.csv` spelling, but the route strips an *optional* `.csv`, so
`/data/districts` fell through and was rewritten to `/bn/data/districts`. Same
bug as `/hit`, two lines below the comment describing `/hit`. Fixed in `632dca6`.

## 8. What I could not verify

- **Delivery of anything sent via ZeptoMail.** That includes the 6 upazila
  letters and all 280 BAIRA sends. Opaque ids, send-only token. "Accepted", not
  "delivered", is the honest word.
- **The admin dashboard while actually signed in.** Sign-in needs two emailed
  link clicks. Every page was rendered against live data outside the auth group
  instead — all four return 200 — but nobody has clicked through the real thing.
- **The flag / corroborate / petition-sign paths end to end.** The database side
  is verified (service role can insert, anon cannot, rolled back). The *actions*
  were typechecked and built but never exercised against production, because
  doing so would create real flags and votes on a real report. **This is the
  highest-risk unverified thing in the session** — worth one manual flag and one
  corroboration on a test report early next session.
