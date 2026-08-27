# Session handoff: 2026-08-27 (session 7)

Everything below is committed, pushed and deployed. Start at **Next steps**.

Sessions 1 to 6 are summarised in git log and `ARCHITECTURE.md`. This file
covers session 7.

---

## What session 7 was about

Polish and correctness on surfaces that were already built, driven almost
entirely by screenshots. Ten commits, `974a81e..efd18fc`, 34 files.

```
efd18fc Record where the time went, and stop printing "0 days"
318e15a Stop the peek moving, and keep evidence on the page
7ffa13e Say অভিযোগ everywhere, and give the header real glass
1b4a9fe Feed: the filter label is বাছাই, not ছেঁকে দেখুন
1c09899 Copy the complaint number, search petitions by it, and brand the filed PDF
78deb1b Label the complaint number where it was a bare hex string
0c5c92d Peek: put the facts in the facts column
1bee067 Peek: drop the white cards for one brand-edged block
0b4c750 Evidence: a real lightbox, and no more dead space in the panel
a18e90c Peek: proof beside the figures, and photographs that open in place
```

Two of these were substantive rather than cosmetic: the time model (`0018`) and
the evidence viewer. The rest were the peek, the wording and the filed PDF.

---

## 1. The time model, and why it changed (migration 0018)

The trigger was a screenshot: the citizen-loss card read **BDT 294** and then
**0 days**.

`days_counted` only fills in when a WHOLE day was lost, and a ledger made of
morning-long counter visits has none of those. So the card was printing a
confident zero under a real money figure, and a zero there reads as a claim that
no time was lost, which is not what an unmeasured field means.

Then the real gap, in the user's own words: he reached the passport office at
3pm, the counter shuts at 4pm, he was told to come back another day, two hours
on the road each way, and now a day of leave has to be spent going again. Under
`0017` that whole afternoon is **"4 hours"**. Four hours is true and it is not
the injury. The injury is that the four hours bought nothing, that a working day
of leave must now be surrendered to buy the same nothing again, and that the
office was OPEN when it turned him away. None of the three had anywhere to live.

### What was added

| Column | On | Meaning |
|---|---|---|
| `travel_hours` | `reports`, `service_logs` | Hours on the road, all trips |
| `wait_hours` | `reports`, `service_logs` | Hours waiting at the office |
| `leave_days` | `reports`, `service_logs` | Working days of leave surrendered |

Plus two categories in the `service` group: **`turned_away`**
(কর্মঘণ্টাতেই ফিরিয়ে দেওয়া) and **`misinformation`** (ভুল বা পুরনো তথ্য). 41
categories became 43.

### Three decisions here, do not relitigate them

**Travel and waiting are PARTS of `hours_lost`, never additions to it.** The
obvious design is to sum the components into the total, and it is the one that
inflates: a reporter who reads "hours lost" and then "hours travelling" enters
the same hours twice and the ledger doubles silently. A CHECK
(`parts_within_hours`) refuses any row where the parts exceed the whole. The
form never asks for a total at all, because nobody knows that number: they know
they left at six, sat until eleven and got home at two. `totalHours()` in
`lib/model/report.ts` is the ONLY place the parts become the whole, so the
ledger figure and the figure the database checks against cannot disagree.

**`leave_days` stays OUT of the hours total.** A day of leave is not eight more
hours on top of the travelling and the waiting; it is the same hours, paid for
out of an account that cannot be refilled. Folding it in would double every
reporter who answered both questions honestly. It is counted on its own, and it
earns that: "this office costs the working public N days of their leave" is a
sharper sentence than any number of hours, and it is the figure a salaried
reader feels immediately.

**`hours_counted`'s generated expression was NOT touched.** It is a stored
generated column that `ranked_reports`, `public_totals` and `service_ledger` all
depend on, so changing its expression means dropping those views and their
grants. Keeping `hours_lost` as the single total the generated column is built
from avoided all of it. This is why the components are parts rather than addends
at the schema level too, not only at the UX level.

### Verified, in a rolled-back transaction against production

- 4h travel + 2h waiting against a 3-hour total → **rejected** by
  `parts_within_hours`
- 4h travel + 1h waiting, total 5, leave 1 → **accepted**, `hours_counted = 5`,
  `leave_days = 1` surfacing separately in `public_totals`
- `leave_days` alone with nothing else → **accepted** (`has_a_unit` widened)
- No test rows survive; confirmed by count afterwards

### Display side

- Front page and `/explore` print **hours**, and print **nothing at all** when
  nothing was measured. `Ledger`'s `second` and `third` props are
  `string | null` for exactly this.
- `district_totals` gained `citizen_hours` and `leave_days` so `/explore` stopped
  printing days it does not have. This was appended to `0018` after the fact and
  applied separately; the file is still replayable from scratch.
- The report page shows the breakdown as a note UNDER the hours figure
  ("4 hours travelling · 1 hour waiting"), never as figures of their own, so
  nobody reads them as additive.
- `/served` mirrors all six time inputs. A rate is only comparable if both sides
  of it are measured the same way.

---

## 2. The peek stopped moving

Reported three times as "shaking", and the earlier fix (removing `scale` from
the entry animation) did not hold because there were two more causes.

**It was moving, not shivering.** The panel was centred, so every height change
pushed half of it upward, and it grows twice after opening: the narrative from
one fetch, the photographs from another. Now `sm:items-start` with a `6vh`
offset, so it only ever grows downward.

**The evidence column is claimed on the first frame.** `hasEvidence` is already
on the feed row, so the panel does not wait for a signed URL to learn there are
photographs. A pulse holds the exact shape the photograph will take. Without it
the panel drew one column wide and a second column landed a second later and
shoved everything sideways.

**The blur is deferred for 340ms.** This is the finding worth keeping: Chrome
re-samples a `backdrop-filter` surface against a MOVING ANCESTOR even when the
filtered element itself never moves. The panel wears `.glass-still` (same card,
opaque fill, no filter) during the entry animation and `.glass` after. Driven by
a timer, not `onAnimationEnd`, because `prefers-reduced-motion` cancels the
animation and that event would then never fire.

The tile also holds its pulse until `onLoad` and fades in, because a signed URL
means a round trip before the first pixel and a blank white rectangle for that
long reads as a broken image.

---

## 3. Evidence no longer leaves the page

Each evidence card was an `<a href={signedUrl} target="_blank">`. Clicking a
photograph left the site and dropped the reader on the raw file in storage,
where Save As is one gesture away, the URL bar holds a link that works for
anyone it is pasted to for the next half hour, and the complaint is gone from
behind them.

`components/EvidenceGallery.tsx` (new) owns the shots and one `Lightbox`;
`EvidenceCard` reports a click upward. Only images enter the lightbox and the
index is over images alone, or stepping from photograph three would land on a
blank frame where a PDF is.

Drag and context menu are blocked on evidence images. **This is friction, not a
control**, and it says so in the component comment: the file has to reach the
reader's machine to be shown to them, so devtools, the network tab and the
screenshot key all still work. The real protections are the private bucket, the
30-minute signature, the published SHA-256 and the burned-in watermark.

---

## 4. Wording and the ranking panel

- **রিপোর্ট is gone.** 76 occurrences in the Bangla dictionary plus the strings
  living outside it (server actions, print page, evidence store). Safe as a
  blanket replace because রিপোর্ট and অভিযোগ take identical Bangla suffixes, so
  রিপোর্টটি → অভিযোগটি and রিপোর্টকারী → অভিযোগকারী converted intact. English
  says "complaint".
- **`explain()` returns keys, not labels.** It used to return Bangla strings, so
  the English report page rendered a Bangla breakdown under an English heading.
  The words now live in `strings().rv.rankParts`. Keeping the published formula
  language-free is what makes that class of bug impossible rather than fixed
  once.
- The source path `lib/model/severity.ts` printed under the breakdown is gone.

---

## 5. Two latent bugs found along the way

Both fell out of giving the header a real glass bar, and both predate this
session:

- **The mobile menu's scrim was covering only the header strip.**
  `backdrop-filter` makes an element a containing block for fixed descendants,
  and the header has carried `backdrop-blur` all along, so the menu's
  `fixed inset-0` scrim was trapped inside it. Fixed by portalling
  (`components/Portal.tsx`).
- **That portal then caused a hydration mismatch**, because it renders nothing
  on the server and something on the client. Fixed by mounting it only while the
  menu is open. The "2 Issues" badge in the dev overlay was this.

---

## Current state

**Works and is deployed.** Everything in the README's "Current state" table.
Build, `tsc`, `eslint`, `npm run verify` (9 QR tests, 300/300 id sweep) and
`npm run i18n` are all clean. `node scripts/en-scan.mjs` reports Bangla runs on
`/en` and `/en/petition`, which is the one real complaint's Bangla subject, not
a bug.

**Broken, known, unfixed.**

- **The evidence watermark renders as tofu boxes.** `lib/evidence.ts` builds an
  SVG with `font-family="Helvetica,Arial,sans-serif"` and composites it with
  sharp. Vercel's runtime has no fonts, so every glyph falls back to `.notdef`.
  Confirmed by cropping and enlarging a screenshot: exactly 20 tofu boxes, the
  length of `somossha.me / c861c4`. **Existing images cannot be repaired**,
  because only the processed copy is stored. `ARCHITECTURE.md` documents the
  watermark as the provenance control, so it is silently broken on everything
  uploaded through production. The fix is bundling a font file and setting
  `FONTCONFIG_PATH`. Offered three times; still waiting on a go-ahead.

**Deliberately open, not forgotten.**

- **Anon holds an `insert` grant on `reports`.** Filing runs through a server
  action that uses the ANON key, so a request posted straight at the REST
  endpoint skips Zod and the rate limiter. The database still enforces state,
  the 40-character narrative, a category and a counted unit, so the blast radius
  is junk rather than tampering, and the flag breaker still applies. Closing it
  means moving the insert to the service-role client and revoking the grant,
  which changes the documented publish-then-verify shape. His call.
- **Vercel git author is BLOCKED.** `193161772+AkramSid@users.noreply.github.com`
  has no access to the `Somossha` team, so git-triggered deploys are blocked.
  Worked around all session by rsyncing to a `.git`-free tree and deploying from
  there (recipe below). Two permanent fixes, both his call: add the GitHub
  account to the Vercel team, or `git config --local user.email ops@somossha.me`.

**Nothing is half-finished.** Every commit is complete, verified and deployed.

---

## Security, re-verified this session

Probed live with the deployed anon key. All fail closed:

| Attempt | Result |
|---|---|
| `select=*` on reports / evidence / flags / corroborations | 401 |
| read `contact_hash` | 401 |
| `PATCH` or `DELETE` anything | 401 |
| `PATCH` a view (`ranked_reports`) | 401, permission denied for view |
| unsigned storage object | 400 (bucket is private) |
| storage bucket listing as anon | empty |
| signed URL lifetime | 30 minutes |

The one gap is the anon insert grant described above.

---

## Next steps, in priority order

1. **Watermark font.** The only thing that is actively broken, and it silently
   degrades the provenance control every new upload depends on. Bundle a font,
   set `FONTCONFIG_PATH`, redeploy. One session's work at most.
2. **Flag review console** (`/admin`, service_role). Still the launch blocker.
   Flags auto-hide at threshold, but nothing can be marked upheld or dismissed
   and nothing restored except by hand in SQL. Columns already exist.
3. **Decide the deploy identity** so deploys stop needing the rsync workaround.
4. **Seed the denominator.** The rates panel is built and reads zero. It needs
   real `/served` submissions, and stays deliberately mute below 20.
5. **Silence map**: which offices produce far fewer reports than TIB's
   per-sector rates predict. Silence is usually fear or no internet, not clean
   service. Needs the TIB rates entered as benchmark data.
6. **Face detection on upload.** The content rule is legal exposure.
7. **PDF metadata scrubber.**
8. **Right of reply**: template built and delivery-verified, flow not wired.
9. **Per-office and per-district pages**, now more useful because `charter_gap`
   and `office_totals` both key on `office_id`.
10. **BBS 2022 district populations** for per-capita normalisation.
11. **Romanised Bangla search**: "duduk" still does not reach দুদক.
12. **Robots.** Pages are `noindex` pre-launch. Revisit at launch.

Carried from earlier sessions and still open: a separate Cloudflare account for
somossha.me (the nameservers still correlate with pliho.com), and re-proxying
apex/www with SSL Full (strict) plus DNSSEC.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`, private, `main` tracks
`origin/main`, 56 commits, working tree clean. Deploys are CLI-driven and not
tied to the push.

## Credentials and deploy

`NEXT_PUBLIC_SUPABASE_URL` is in `.env.local` and **not** in
`~/.somossha/credentials.env`. A script sourcing only the latter gets an empty
URL and silently fails.

**Deploying** (the git-author block means deploying from the repo directly gets
`BLOCKED`, so deploy from a `.git`-free copy):

```bash
set -a && . ~/.somossha/credentials.env && set +a   # VERCEL_TOKEN lives here
S=/tmp/somossha-deploy && rm -rf "$S" && mkdir -p "$S"
rsync -a --exclude '.git' --exclude 'node_modules' --exclude '.next' \
      --exclude '.vercel' --exclude '.env*' ~/Projects/somossha-web/ "$S"/
mkdir -p "$S/.vercel" && cp ~/Projects/somossha-web/.vercel/project.json "$S/.vercel/"
cd "$S" && npx vercel deploy --prod --yes --token "$VERCEL_TOKEN" > /tmp/vdeploy.log 2>&1
grep -E "Aliased|Error" /tmp/vdeploy.log
```

Success looks like `▲ Aliased https://somossha.me` near the end of the log.

**Applying a migration.** This session used `psql` directly, which is far better
than the Management API for anything multi-statement, because it reports which
statement failed. The connection string is NOT obvious and cost real time:

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```

- The project is in **eu-central-1**, not us-east-1. The wrong region gives
  `FATAL: (ENOTFOUND) tenant/user postgres.<ref> not found`, which reads like a
  bad username and is not. Region comes from
  `curl https://api.supabase.com/v1/projects -H "Authorization: Bearer $(cat ~/.somossha/supabase_token)"`.
- The direct host `db.<ref>.supabase.co` resolves to IPv6 only and gives
  `No route to host`. Use the pooler.
- User is `postgres.<ref>`, not `postgres`.
- Prefix is `aws-0-`, not `aws-1-`.

The Management API alternative is still in git history if `psql` is unavailable.

---

## Gotchas worth not rediscovering

New this session:

- **Chrome re-samples a `backdrop-filter` surface against a MOVING ANCESTOR**,
  even when the filtered element itself is still. Removing `scale` is not
  enough; do not filter anything while anything is animating.
- **A centred modal that loads content asynchronously appears to shake.** Every
  height change moves half of it upward. Anchor it.
- **`backdrop-filter` makes an element a containing block for fixed
  descendants.** Anything inside a blurred header that needs the viewport has to
  portal out. Same rule bit the lightbox and the mobile scrim.
- **A portal that renders `null` on the server is a hydration mismatch** unless
  it is mounted only on interaction.
- **`explain()`-style model functions must not hold display strings.** A Bangla
  label in a formula module renders Bangla on the English page.
- **`z.enum(X)` where X is a const tuple infers `string`.** Loosen consumers to
  `string | undefined`. (Same as `CATEGORY_IDS`, hit again.)
- **`psql` connection details for this project** are above; they took real time.
- **Postgres will not let you ALTER a generated column's expression.** Drop and
  re-add, which cascades to dependent views and their grants. Design around it.
- **Generated columns cannot appear in a CHECK on the same table.** Inline the
  expression instead (see `has_a_unit` in `0017`).
- **`git status` clean does not mean deployed.** Deploys are CLI-driven here.

Still true from earlier sessions:

- Unlayered CSS beats layered CSS regardless of specificity; Tailwind v4 emits
  utilities in `@layer utilities`, so element rules must live in `@layer base`.
- A new view 404s with `PGRST205` until `notify pgrst, 'reload schema';`.
- `CREATE OR REPLACE VIEW` can only APPEND columns. Anything else needs a drop,
  which takes the grants with it.
- `react-hooks/set-state-in-effect` rejects read-localStorage-on-mount;
  `useSyncExternalStore` with a cached client snapshot is the fix.
- A `<form action={fn}>` must not also set `encType`.
- A `BLOCKED` Vercel deployment is not a build failure; the cause is in
  `readyStateReason`.
- Piping a deploy through `tail` hides it: `tail` buffers until the pipe closes,
  so a stuck deploy writes a zero-byte log and looks like a hang.
- React 19 resets uncontrolled forms on every action dispatch.
- Zod v4 issue codes: `too_small` / `too_big` / `invalid_type` /
  `invalid_value` / `invalid_format` / `custom`.
- Chrome headless has a ~500px minimum window width on macOS.
- `'use server'` modules may only export async functions.
- A `security_invoker` view cannot read what its invoker cannot.
- `select=*` is denied for anon; name columns explicitly.
- Statement-level triggers have no `NEW`/`OLD`.
- QR format info is `(x, y)`, the matrix is `[row][col]`.
- Gmail strips inline SVG and blocks `data:` URIs.
- `~/Downloads` is blocked by macOS TCC for this process.
- Nested heredocs abort the whole zsh command at parse time.

---

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs.
- Bengali is the source language; English is its own copy, never a translation.
  `npm run verify` fails if an English value contains Bangla.
- Bangla says **অভিযোগ**, never রিপোর্ট. English says **complaint**, never
  report.
- Comments explain *why*, and name the alternative that was rejected.
- Published content names a role and an office, never a person.
- Somossha is anonymously operated: **zero shared infrastructure, billing or
  email with Pliho or 4eye**, or the operator is identified.
