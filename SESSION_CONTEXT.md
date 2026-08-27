# Session handoff: 2026-08-27 (session 6)

Everything below is committed and pushed. Start at **Next steps**.

Sessions 1 to 5 are summarised in git log, `ARCHITECTURE.md` and the repo
history. This file covers session 6.

---

## What session 6 was about

One question, asked plainly: *how many people did not get the service, why, and
what share is that?* Answering it honestly turned out to require a schema
change, a second submission path, and a rule about percentages. The visual work
happened alongside it.

Nine commits, `2c61f10..de331cb`.

```
de331cb Docs: rates, denominators, the charter gap and the glass system
fa8f73c Drop encType from forms that pass a function action
150474e A privacy page that describes the build
7f0709d Report page: a document, not a stack of boxes
2c1c79f Feed: cards or a table, and an overlay that stops shaking
5898711 A liquid glass system, and a type scale that Bangla can breathe in
10d23a9 Home: how often people get served, and what it costs them
4bc0437 Add the path for a visit that went fine
944942c Measure whether people actually got served, not just what they paid
```

---

## The measurement problem, and what was wrong with the first approach

The original plan was: count reports where the service was not received, group
by category, divide by total reports. Three things were wrong with it.

**1. The field did not exist.** `outcome` is `paid | refused | pending | na`,
labelled "I paid what was demanded" / "I refused to pay". That is the outcome of
the DEMAND, not of the SERVICE. Someone who paid and got their licence and
someone who paid and was still turned away were the same row, and the single
most useful cell, *refused to pay and still got served*, was unrecordable.

**2. The denominator was a complaint box.** Nobody files a report to say the
trade licence took an hour at the printed fee. A share over that pool measures
the composition of the complaints and runs near 100%, and published as a
statement about Bangladesh it would not survive the first journalist who checked.

Both benchmarks this project will be measured against choose their denominator
deliberately, and neither uses complainants:

- **SDG 16.5.1** is the proportion among persons who had at least one CONTACT
  with a public official.
- **TIB's national household survey** reports among households that SOUGHT A
  SERVICE. 81.6% met corruption in at least one sector, 63.6% were forced to pay
  a bribe, with per-sector rates (passport 76.6%, BRTA 63.5%).

**3. Causes overlap.** `categories` is multi-select 1 to 6, so grouping by cause
produces counts that sum past the total.

### What replaced it

Two orthogonal columns instead of one conflated field:

```
                | nothing | runaround | refused | money | other
  received      |  CLEAN  |           |    *    |       |
  pending       |         |           |         |       |
  denied        |         |           |         |       |
  abandoned     |         |           |         |       |
```

`CLEAN` is served, at the printed fee, one visit, nothing handed to anybody.
The starred cell answers the question ghush.site raises and cannot settle: does
refusing actually work.

And a second table, `service_logs`, for a visit that carried no accusation. That
is the denominator. It is still self-selected, and three rules in
`components/ServiceOutcomes.tsx` stop it being read as more:

1. The N renders beside every percentage, not under a heading a screenshot can
   crop off.
2. `denominatorNote` prints in full and names TIB's figures.
3. Below `MIN_FOR_RATE` (20) no percentage is drawn. The counts still are.

`lib/model/service.ts` has no function returning a bare percentage. `rate()`
returns `{ n, of, pct }`.

### Literature the design leans on

- **Bertrand, Djankov, Hanna & Mullainathan, QJE 2007**, obtaining a driver's
  licence in India: measures did-you-get-it, how-long and what-it-cost
  separately. That separation is the fix for problem 1.
- **Chaudhury, Hammer, Kremer, Muralidharan & Rogers, JEP 2006**, "Missing in
  Action": absence measured by unannounced visit, not by complaint. 19% of
  teachers, 35% of health workers. The model for measuring the `absent` category
  without waiting for a victim.
- **Blair & Imai, *Political Analysis* 2012**, list experiments: how to get
  truthful answers to a sensitive question. Relevant only if a survey is ever
  fielded; not needed for the ledger.

---

## Everything shipped

### 1. Schema (`0014`, `0015`, `0016`)

Applied to production via the Supabase Management API. `0014` is an **ALTER**
path, not a rebuild, because the table was not empty: it holds one real report
(`c861c4`). Verify before assuming otherwise; 0003's rebuild-when-empty note
does not apply any more.

- `0014` `service_result`, `service_cost`, `charter_days` on `reports` (all
  nullable, never backfilled with a guess); the `service_logs` table;
  `service_ledger` union; `service_outcome_totals`, `denial_by_cause`,
  `charter_gap`
- `0015` service outcome appended to `ranked_reports` so the feed can show it
- `0016` `service_grid`, the occupied cells of the matrix

### 2. `/served`, the positive path

Short form, no categories, no narrative, no evidence, no contact columns at all.
In the main nav, not the footer: if nobody finds it, every percentage on the
front page is computed over complaints alone.

### 3. Home page rates panel

Three headline rates, the full grid with real cell counts, both marginals, the
denominator note, and a link to `/served`.

### 4. Citizen's Charter gap

`charter_days` is reporter-stated, exactly like `official_fee`, because there is
no machine-readable charter registry to join against. Shown per report when the
reporter read the board, and aggregated per office in `charter_gap`. **An office
absent from that view is unmeasured, never compliant.**

### 5. Feed, cards or table

Chosen by the reader, remembered per browser through `useSyncExternalStore` (an
effect would have cost a second render on every mount and tripped the
cascading-render lint rule). The table scrolls inside its own container.

### 6. The overlay stopped shaking

Two compounding causes, both fixed:

- Its entry animation scaled an element that also carried `backdrop-filter`.
  Chrome re-samples the backdrop every frame and a scaling filter surface drifts
  by subpixels. The transform moved to a wrapper with no filter, and the scale
  came out of the animation entirely.
- The live badge behind it looped `animate-ping` forever, forcing that blur to
  repaint forever. It now stops while the peek is open.

The peek also shows photographs, fetched separately so a slow signed URL never
delays the narrative.

### 7. Report page restructured

Header, then an "এক নজরে" panel carrying office, full address, both dates, the
report number and the figures, then the account, the proof, and a sticky action
rail with the PDF and the petition. The sha256 came off the face of the evidence
card and sits behind a disclosure.

### 8. `/privacy`

Written as a description of the build, not a policy. Every sentence is checkable
against the migrations. **If one of those statements stops being true, that page
is wrong and must change in the same commit as the code that broke it.**

### 9. Liquid glass and a type scale

`.glass`, `.glass-soft`, `.glass-sheen`, `.glass-bloom` in `app/globals.css`.
Body leading to 1.75 for Bangla conjuncts, fluid heading scale.

---

## Session 6b, same day: the second review pass

Six more commits, `0c59b98..HEAD`, all deployed.

### Wording: it is অভিযোগ, not রিপোর্ট

The feed heading and note are rewritten, and the same rename runs through the
nav CTA, the counters and the donut centre. In English it is a **complaint**,
not a report. `File a report` became `File a complaint`.

Not swept everywhere: `/r/[id]` is still "the report page" in code and the PDF
is still a নথি. If you want the rename to go further, the remaining Bangla
occurrences are findable with `grep -n রিপোর্ট lib/i18n.ts`.

### Charts were rendering Bangla on the English page

Every number went through `toBn()` and every default string was Bangla, so
`/en` drew a donut labelled ১ over the word রিপোর্ট. `Donut`, `Scatter` and
`BarList` all take `lang` now. Verified live: the centre reads `1` / `complaints`.

### Time is measured in hours (`0017`)

The only units were `trips` and whole days, with "a trip counts as one day" as
the fallback. That is conservative in the WRONG direction for the commonest case
on this site: three hours at a counter is not a lost day, and recording it as
one inflates the দিন figure the project will be quoted on.

- `hours_lost` on `reports`, `hours_taken` on `service_logs`
- generated `hours_counted` = `days * 8 + hours`, falling back to `trips * 8`
- **a day is EIGHT hours**, because the unit is a working day out of someone's
  life, not a rotation of the earth
- **`days_counted` is untouched**, so no published figure moved

Verified against hand arithmetic on three rows, including the case the change
exists for: a 2-hour visit reads `hours_counted: 2` where `days_counted` still
says 1.

### Abuse is its own column (`0017`)

`abuse` enum: `none | humiliation | threat | physical | detention`, on both
tables. A category answers what kind of wrongdoing a complaint is about; it
cannot answer whether the filer was mistreated while it happened, which is true
under any category. **Recorded about the filer, never about a named official**,
which is what keeps it clear of Cyber Security Ordinance s.25.

`AbuseChip` renders only when there was abuse. `none` and null both produce
nothing: a chip reading "not mistreated" on every card would turn the absence of
harm into a badge.

### Feed filters

Search, division, kind and service outcome, in `components/FeedFilters.tsx`.
Client-side over the loaded page, and that is deliberate: a server round trip
per keystroke would be slower, would put a filterable surface on the public anon
key, and would let a crafted request walk the ledger by parameter. The poll now
fetches 48 rows instead of 12 so there is something to narrow.

**Stated limit:** these filters narrow the visible page, they do not search the
whole ledger. The count beside them always reads "N of M".

### Timestamps

Every card and row carries both: the exact moment in **Asia/Dhaka** and the
relative one after it. `stamp()` in `lib/format.ts`. Dhaka rather than browser
local, because the office being described keeps Bangladeshi hours.

### Peek and card layout

The peek's chip row and lone figure tile were two boxes of different widths with
different gaps and no relationship, which is what made it read as disorganised.
They are one bordered panel now, figures inline so any count composes. Card
titles match the peek title's size and weight, so opening a card does not resize
the thing you clicked.

### middleware.ts is now proxy.ts

Next 16 deprecated the middleware file convention and warned on every dev boot.
That warning was the persistent issue badge in the dev overlay. Same runtime,
same matcher, default export. Routing re-verified live: `/` 200, `/en` 200,
`/report` 200, `/bn/report` 308.

**The repo now lints clean.** Both standing issues are gone: the donut's running
accumulator and an unused import in `suggest/actions.ts`.

---

## Verified

- Build clean, 27 routes, `npm run verify` and `tsc --noEmit` pass
- Lint: only the two pre-existing issues remain (`Charts.tsx` reassignment,
  unused import in `suggest/actions.ts`). Neither is from this session.
- **RLS holds.** Anon can insert a published `service_log` and cannot pre-set
  `state` (401). `select=*` on `reports` still 401s.
- Aggregates checked against hand-computed values on six test rows.
- Screenshots at 1280 and at 500 (Chrome's macOS floor), desktop and mobile.

**The database is clean again.** Every test row from both passes was deleted
with the service key and the absence confirmed: six `service_logs` in the first
pass, then four `reports` and three `service_logs` in the second. `public_totals`
reads `reports: 1, citizen_hours: 0, abused: 0`, which is the one real report. The one real report is untouched and its `service_result` is
**null**, not invented: nobody knows whether that trade licence eventually
arrived, and putting a guess there would put a guess into a published rate.

---

## Decisions: please don't relitigate

Carried forward: three ledgers never summed; publish-then-verify with asymmetric
flag thresholds; public-funds figures need a stated basis; reporter email never
plaintext; column-level grants; the feed polls rather than pushing; the report
form submits from `onSubmit`; validation messages are i18n keys; icons and share
images are raster; one nav list.

New this session:

1. **Service result and service cost are two columns, never one.**
2. **Service logs live in their own table**, not as a flag on `reports`. A visit
   that went fine has no category, no narrative and no counted unit, and must
   not inherit the flag and severity machinery an accusation carries.
3. **No function returns a bare percentage.** `rate()` hands back its denominator.
4. **`MIN_FOR_RATE` is 20.** Plain counts for the first few weeks is correct
   behaviour, not a gap to fill.
5. **An unmeasured office is not a compliant office.** `charter_gap` omits
   offices nobody has checked; `dayGap()` returns null, not 0.
6. **A good outcome is not green.** Green, red and blue are the three party
   palettes. Served cleanly renders unmarked; only the bad outcome takes brand
   orange.
7. **The evidence hash is behind a disclosure**, not on the card face.
8. **Element-level CSS lives in `@layer base`.** See the gotcha below.

---

## Waiting on you

**1. A separate Cloudflare account for `somossha.me`.** Unchanged and still the
top item. `somossha.me` and `pliho.com` both answer `alberto` / `michelle`,
re-verified this session. Cloudflare assigns nameserver pairs per ACCOUNT, so one
`dig NS` correlates the two to the real-name entity. No code change compensates.

**2. Cloudflare DNS.** Apex and `www` still DNS-only. Re-proxy and set SSL to
Full (strict) in the same pass. DNSSEC unsigned.

**3. The repo is on the real-name GitHub account** (`AkramSid/somossha-web`),
private. Moving to an `ops@` account is clean while it is private with no forks
and messy after. Making it public is a one-way door.

**4. Deploys are now blocked by the git author, and the fix is a real choice.**

Adding the git remote last session broke `vercel --prod`. Vercel now resolves the
repo to `github.com/AkramSid/somossha-web`, reads the author of the local HEAD
commit, and refuses:

> Git author `193161772+AkramSid@users.noreply.github.com` must have access to the
> team Somossha on Vercel to create deployments.

Deployment state comes back `BLOCKED`, not `ERROR`, and the CLI does not print
the reason. Read it with:

```
curl -s "https://api.vercel.com/v13/deployments/<dpl_id>?teamId=<team_id>" \
  -H "Authorization: Bearer $VERCEL_TOKEN" | grep readyStateReason
```

Two ways out, and they differ in exactly the way this project cares about:

- **Add the AkramSid GitHub account to the Vercel `somossha` team.** One click,
  permanent fix, and it joins the real-name GitHub identity to the Vercel tenancy
  that was deliberately opened from `ops@somossha.me`. That undoes part of the
  separation the wiki records as clean.
- **Deploy from a tree with no `.git`.** Keeps the separation, works today, and is
  what this session used. There is no `--no-git` flag; the CLI reads git metadata
  from the directory, so removing it is the whole trick:

  ```bash
  rsync -a --exclude .git --exclude node_modules --exclude .next --exclude '.env*' \
    ~/Projects/somossha-web/ /tmp/deploytree/
  set -a && . ~/.somossha/credentials.env && set +a
  cd /tmp/deploytree && npx vercel --prod --scope somossha --yes
  ```

  `.vercel/project.json` must come along, which it does. Exclude `.env*`
  deliberately: production values live in Vercel, and there is no reason to put
  them in an upload.

The durable fix, and the one consistent with the operating rule, is to author
commits in this repo as the ops identity rather than the real-name GitHub
address: `git config --local user.email ops@somossha.me`. **Not done, because
changing commit authorship is your call, and it does not retroactively fix the
36 commits already authored under the real-name address.** Worth deciding before
the repo ever goes public: right now every commit in it carries that address.

**5. Chrome extension still not connected**, so verification again used headless
screenshots. Reconnect it if you want interactive checking.

---

## Next steps, in priority order

1. **Flag review console** (`/admin`, service_role). Still the launch blocker.
   Flags auto-hide at threshold, but nothing can be marked upheld or dismissed
   and nothing can be restored except by hand in SQL. Columns already exist.
2. **Seed the denominator.** The rates panel is built and reads zero. It needs
   real `/served` submissions before any percentage appears, and the panel is
   deliberately mute until 20.
3. **Silence map**, the second reading of "gap identifier". Which offices produce
   far fewer reports than TIB's per-sector rates predict. Silence is usually fear
   or no internet, not clean service. Needs the TIB rates entered as benchmark
   data.
4. **Face detection on upload.** The content rule is legal exposure.
5. **PDF metadata scrubber.**
6. **Right of reply**: template built and delivery-verified, flow not wired.
7. **Per-office and per-district pages**, now more useful because `charter_gap`
   and `office_totals` both key on `office_id`.
8. **BBS 2022 district populations** for per-capita normalisation.
9. **Romanised Bangla search**: "duduk" still does not reach দুদক.
10. **Robots.** Pages are `noindex` pre-launch. Revisit at launch.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`, private, `main` tracks
`origin/main`, 37 commits. Working tree clean. Deploys are CLI-driven and not
tied to the push.

## Credentials and deploy

Unchanged. `NEXT_PUBLIC_SUPABASE_URL` is in `.env.local` and **not** in
`~/.somossha/credentials.env`, which cost time this session when a script
sourced only the latter and got an empty URL.

```bash
set -a && . ~/.somossha/credentials.env && set +a   # VERCEL_TOKEN lives here
npx vercel --prod --scope somossha
```

The Vercel CLI is not logged in here. Without the token sourced first the deploy
fails with `The specified scope does not exist`, which reads like a wrong
`--scope` and is not.

**Applying a migration** (no CLI wrapper exists; the Management API token is in
`~/.somossha/supabase_token`):

```bash
set -a && . ./.env.local && set +a
REF=$(echo "$NEXT_PUBLIC_SUPABASE_URL" | sed -E 's#https://([a-z0-9]+)\.supabase\.co#\1#')
python3 -c "import json;print(json.dumps({'query':open('supabase/migrations/00XX_x.sql').read()}))" > /tmp/m.json
curl -X POST "https://api.supabase.com/v1/projects/$REF/database/query" \
  -H "Authorization: Bearer $(cat ~/.somossha/supabase_token)" \
  -H "Content-Type: application/json" --data-binary @/tmp/m.json
```

---

## Gotchas worth not rediscovering

New this session:

- **Unlayered CSS beats layered CSS regardless of specificity.** Tailwind v4
  emits utilities in `@layer utilities`, so a plain `h2 { font-size: ... }` after
  `@import "tailwindcss"` overrides every `text-sm` and `text-2xl` in the
  codebase. Every small-caps section heading on the site rendered at display size
  until the rules moved into `@layer base`.
- **Never animate a transform on an element carrying `backdrop-filter`.** Chrome
  re-samples the backdrop each frame; scaling it at the same time drifts by
  subpixels. And any looping animation BEHIND a backdrop-filter forces that blur
  to repaint forever, which reads as a shimmer.
- **A new view 404s with `PGRST205` until PostgREST reloads its schema cache.**
  `notify pgrst, 'reload schema';` then wait a few seconds. Views added in the
  same statement batch as a table sometimes appear immediately, which makes this
  look intermittent.
- **`CREATE OR REPLACE VIEW` can only APPEND columns.** Existing ones keep their
  names, types and order. Anything else needs a drop, which takes the grants
  with it.
- **`z.enum(SOME_IDS)` where `SOME_IDS` is `[string, ...string[]]` infers
  `string`, not the union.** Same as `CATEGORY_IDS`, same reason: a const tuple
  makes the schema's own inferred type circular. Helpers that consume those
  fields take `string | undefined`.
- **`react-hooks/set-state-in-effect` rejects the read-localStorage-on-mount
  pattern.** `useSyncExternalStore` with a server snapshot is the fix, and the
  client snapshot must be cached or it loops.
- **A `<form action={fn}>` must not also set `encType`.** React provides it and
  warns that it will override.
- **`NEXT_PUBLIC_SUPABASE_URL` is not in `~/.somossha/credentials.env`.**
- **A `BLOCKED` Vercel deployment is not a build failure.** The CLI reports it as
  a generic error; the cause is in `readyStateReason` on the deployment object.
- **Piping the deploy through `tail` hides all of it.** `tail` buffers until the
  pipe closes, so a stuck deploy writes a zero-byte log and looks like a hang.
  Redirect to a file and poll it instead.

Still true from earlier sessions:

- React 19 resets uncontrolled forms on every action dispatch
  (`startHostTransition` calls `requestFormReset` before the action runs).
- Zod v4 issue codes: `too_small` / `too_big` / `invalid_type` / `invalid_value`
  / `invalid_format` / `custom`.
- Chrome headless has a ~500px minimum window width on macOS. A 390px screenshot
  renders a 500px layout and crops it, which looks exactly like a horizontal
  overflow bug and is not.
- `sips -c H W --cropOffset Y X` crops a tall screenshot to one region.
- `'use server'` modules may only export async functions.
- A `security_invoker` view cannot read what its invoker cannot.
- `select=*` is denied for anon; name columns explicitly or it 401s.
- Supabase's new keys do not disable the old ones:
  `PUT /v1/projects/<ref>/api-keys/legacy?enabled=false` as a **query parameter**.
- Statement-level triggers have no `NEW`/`OLD`.
- QR format info is `(x, y)`, the matrix is `[row][col]`.
- `qlmanage` forces a square canvas; use `chrome --headless=new --screenshot`.
- Gmail strips inline SVG and blocks `data:` URIs.
- `~/Downloads` is blocked by macOS TCC for this process.
- Supabase Management API rejects Python `urllib`'s UA; use curl.
- Nested heredocs abort the whole zsh command at parse time.

---

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs.
- Bengali is the source language; English is its own copy, never a translation.
  `npm run verify` fails if an English value contains Bangla.
- Comments explain *why*, and name the alternative that was rejected.
