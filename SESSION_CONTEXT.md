# Session handoff: 2026-08-27 (session 10)

Three commits, pushed, and production is deployed and aliased to
`https://somossha.me`. This session added **offline AI tooling with a hard data
boundary**, **replaced every native `<select>`**, **split upazila from thana**,
and **added a segmented share bar** to `/explore` and the সেবা পেয়েছি panel.

Two things are waiting on you and neither is a code change. Start at
**What is waiting on you**.

Sessions 1 to 9 are summarised in git log, `README.md` and `ARCHITECTURE.md`.

---

## What is waiting on you

1. **Rotate the Gemini API key.** The key now in `.env.local` as
   `GEMINI_KEY_PUBLIC_DOCS_ONLY` was pasted into a chat transcript during this
   session. It was **never committed** (`.env*` is gitignored, and I checked the
   staged diff for it before every commit), but it has left your machine. Rotate
   it at <https://aistudio.google.com/apikey> and paste the new one into
   `.env.local`. Nothing breaks in the meantime; it only reaches Gemini from
   `scripts/`, by hand.

   **When you create the replacement, create it on a Google Cloud project with
   NO billing account.** The tier follows the project, not the key. A project
   that has ever been billed cannot be moved back to the free tier, and a
   free-tier key on a billed project silently starts charging.

2. **Look at the new dropdowns in a browser.** The Chrome extension was not
   connected this session, so I verified them server-side only: build, `tsc`,
   `eslint`, `npm run verify`, every page 200, and no `<select>` left in the
   rendered HTML. What I have **not** seen with my own eyes is the panel opening,
   and specifically the flip-up branch that triggers when a field sits within
   200px of the bottom of the window. Open `/bn/report`, scroll so the উপজেলা
   field is near the bottom, and open it.

3. **Still open from session 9, untouched by this one: prove the watermark on
   the live runtime.** File a complaint with a photograph through the live site,
   then:

   ```bash
   node --import scripts/ts-resolve.mjs --experimental-strip-types scripts/evidence-check.mjs
   ```

---

## What got done this session

### 1. Offline AI tooling, free tier, public documents only (`af0ad67`)

The constraint you set was **free tier only, no paid version**. That turned out
to decide the entire architecture, because the free tier of every Gemini model
says, on Google's own pricing page, *"Content used to improve our products:
Yes"*. There is no private tier to fall back to, so the boundary had to be drawn
on **data** instead of on tier.

| | Public documents | Anything a citizen submitted |
|---|---|---|
| Examples | ministry PDFs, EC lists, citizen charters, the office registry's own names | complaint narratives, evidence photographs, contact details |
| Runs from | `scripts/`, by hand | nowhere, today |
| Key | `GEMINI_KEY_PUBLIC_DOCS_ONLY` | never this one |

New files:

- **`scripts/ai.mjs`**: the one client. Both model ids pinned, never
  `gemini-flash-latest`. Carries a per-run circuit breaker, `PACE_MS = 4000`,
  fence-stripping JSON fallback, and `exhausted()` so a run aborts instead of
  grinding through batches against a model already known to be down.
- **`scripts/key-guard.mjs`**: fails the build if `GEMINI_KEY_PUBLIC_DOCS_ONLY`
  or `scripts/ai.mjs` appears anywhere under `app/`, `lib/` or `components/`.
  Wired into `npm run verify`. This is the boundary made mechanical: the failure
  it guards against is a future session adding a "summarise this complaint"
  button without reading the docs.
- **`scripts/doc-extract.mjs`**: anydoc converts locally first, then Gemini
  extracts against a fixed schema. Three profiles: `charter`, `upazila`,
  `tender`. `--dry` converts only. Writes to `out/ai/`.
- **`scripts/office-audit.mjs`**: reads the 196-office registry, reports naming
  problems, never edits.
- **`scripts/search-eval.mjs`**: 51 real queries and the office each means. No
  model, no network, no key.
- **`scripts/alias-fix.mjs`**: the verified LLM primitive (see below).

Also: `@firecrawl/anydoc` as a devDependency, the `GEMINI_KEY_PUBLIC_DOCS_ONLY`
block in `.env.local.example`, and the README's "AI, and the line it does not
cross" section.

### 2. Dropdowns and the upazila/thana split (`8315e30`)

You pointed out that the select popup covers the field. The cause: a native
`<select>` hands its popup to the OS, and macOS draws it **over** the control,
anchored so the current choice lands where the field was. On the twenty-item
upazila list that covered the label, the field, and most of the form.

- **`components/Dropdown.tsx`** (new) draws the list itself, below the trigger.
  Flips above only within 200px of the window bottom, and even then opens beside
  the trigger, never on top. Full native keyboard contract including type-ahead,
  `aria-activedescendant`, outside-click and Escape. The value leaves in a hidden
  input under the same field name, so no server action changed.
- Replaced in all six places. **No `<select>` is left in the app.**
- **`components/WherePicker.tsx`** rewritten: upazila and thana are two fields,
  not one list. They are peers, not a hierarchy. Picking in either clears the
  other; one hidden `upazila` field is still submitted, so **no migration**. The
  thana field renders only where thanas exist (Dhaka: 5 upazilas, 15 thanas).
- `lib/i18n.ts`: `form.upazila` split into `upazila` + `thana`.

### 3. The segmented share bar (`f5b211c`)

You asked for the muted "current vs potential" bar style on `/explore` and সেবা
পেয়েছি. `SegmentBar` in `components/Charts.tsx`: one denominator split into named
parts, server-rendered HTML, no client JS.

- On `/explore`, above the category donut and division bars.
- On the সেবা পেয়েছি panel as its headline: clean / served-but-it-cost /
  not-served. Those three are mutually exclusive and sum to `attempts`, which is
  what makes one bar honest. The `Stat` cards below deliberately overlap and must
  never be drawn this way.
- Palette is desaturated deliberately; `neutral` segments take no colour at all.
- **Verified on the live render at N=1:** it prints the count, not a share, and
  shows the `tooFew` line. Below `MIN_FOR_RATE` (20) no percentage is drawn.

---

## Current state

**Verified:** `npm run build`, `tsc --noEmit`, `eslint`, `npm run verify` (i18n,
key guard, 9 QR tests, 300/300 id sweep) all clean. `/bn/explore`, `/en/explore`,
`/bn/served`, `/bn`, `/en`, `/bn/report`, `/bn/suggest`, `/bn/petition/new` all
return 200. Production deployed and aliased to `somossha.me`.

**Works:** everything session 9 shipped, plus the three items above.

**Not verified by eye:** the dropdown open/flip behaviour (Chrome extension was
not connected). Server-side checks only.

**Half-finished, deliberately:**

- `scripts/doc-extract.mjs` has **never been run against a real government PDF**,
  only a local fixture. The pipeline works end to end; it is unproven on real
  input.
- The 9 verified aliases in `out/ai/alias-fix.json` are **not applied** to the
  registry.
- The per-term `rank()` improvement is **prototyped, measured, not applied**.
- `lib/search/bm25.ts` is a complete BM25 implementation **imported nowhere**.

**Still the launch blocker:** the flag review console (`/admin`, service_role).
Flags auto-hide at threshold; nothing can be marked upheld or dismissed except by
hand in SQL.

---

## In progress: the search work, with numbers

This is the piece most worth picking up, and it is fully measured so you do not
have to re-derive anything.

**Baseline: `npm run eval:search` → 44/51, 86.3%.** That is the real number with
the registry as committed. Run it first; it takes no key and no network.

Three improvements exist, in the order I would apply them:

1. **The per-term `rank()` fix.** `rank()` in `lib/registry/offices.ts` matches
   the **whole query as one substring**, so `তহশিল` finds the land office but
   `তহশিল অফিস` finds nothing. A per-term rule scored **90.2%, fixes 2, breaks
   0**. Not applied. This is the real bug; the aliases below are partly working
   around it.

2. **The 9 verified aliases** in `out/ai/alias-fix.json`, for `nbr`, `police`,
   `brta_office`, `land_office`, `election_office` and `acc`. Each was accepted
   only because it fixed its own query and broke none of the other 50.

   **Honest caveat, do not lose this:** 7 of the 9 are the failing query
   *verbatim*, so the reported 86.3% → 100.0% is fitted to a golden set I wrote
   myself. The defensible claim is "the method works and is self-checking", not
   "office search is solved". Apply the `rank()` fix first and re-run; some of
   these aliases will stop being necessary.

   `out/` is **gitignored**, so that file exists only on this machine. It
   survives a reboot. If it is ever lost, `npm run fix:aliases` regenerates it
   (needs the key).

3. **`lib/search/bm25.ts`**, written and unused. It would likely subsume both of
   the above. Nobody has measured it against the golden set, which is now a
   one-line job.

`scripts/office-audit.mjs` is the odd one out: it is the unverifiable version of
a job that now has a verified path. I left it in rather than delete work you
have not seen. Your call whether it stays.

---

## Key decisions and why (do not relitigate)

- **The free tier's boundary is on data, not on tier.** There is no paid tier
  here by instruction, so "use the private tier for sensitive work" was never
  available. Public documents cross; citizen submissions do not. Runtime AI over
  complaint text needs a self-hosted model (Gemma 4 has open weights) and until
  that is actually hosted the honest state is *not built*.
- **The boundary is a build guard, not a convention.** `key-guard.mjs` in
  `npm run verify`. Same instinct as the overcharge rule living in both Zod and
  Postgres.
- **Model ids are pinned.** Google repoints aliases with no deploy and no commit
  to point at.
- **The verifier comes before the model.** `search-eval.mjs` has no model in it
  at all. A model change is judged by the number moving, not by reading its
  output and finding it plausible.
- **Upazila and thana are peers, not a hierarchy.** One column stores whichever
  was chosen. Recombining them into one list reasserts a nesting that does not
  exist in Bangladeshi administration.
- **No native `<select>` anywhere.** Its list is drawn by the OS over the
  control, hiding the question being answered.
- **The chart palette is dull on purpose.** `RAMP` is for charts read as a set of
  categories; `SegmentBar` is read as a judgement, and saturated colour asserts
  confidence the data does not have. A good outcome stays unmarked.
- **Session 9 and earlier decisions stand.** See ARCHITECTURE.md, "Decisions not
  to relitigate".

---

## Corrections made this session, so they are not re-introduced

- **`gemini-2.5-flash` and `gemini-2.5-flash-lite` do not exist for this
  project.** I recommended them from recall; live testing returned **404**. Only
  the live check caught it.
- **ARCHITECTURE.md said "Upazila stays free text"** long after the registry
  landed, and **"No git remote, on purpose"** long after the private remote
  existed. Both are corrected. Worth assuming other lines have drifted too.

---

## Next steps, in priority order

1. **Rotate the Gemini key** (above). Unbilled project.
2. **Eyeball the dropdowns**, especially the flip-up branch.
3. **Prove the watermark** on the live runtime. Carried from session 9.
4. **Apply the per-term `rank()` fix**, re-run `npm run eval:search`, then decide
   which of the 9 aliases are still needed.
5. **Flag review console** (`/admin`, service_role). THE launch blocker.
6. **Run `npm run extract` against one real government PDF** (a citizen charter
   is the easiest). This is the only way to learn what the pipeline actually does
   on real input.
7. **Measure `bm25.ts`** against the golden set.
8. **Seed the denominator.** The rates panel and the new share bar both stay in
   count mode below 20 observations.
9. **Metro thanas for the other city corporations.** The thana field now appears
   automatically for any district that has them, so this is purely a registry
   entry job. The EC's PDF is still unusable as a name source.
10. Face detection · PDF metadata scrubber · right-of-reply wiring · per-office
    and per-district pages · BBS 2022 populations · robots at launch.

Carried and still open: a separate Cloudflare account for somossha.me (the
nameservers still correlate with pliho.com), and re-proxying apex/www with SSL
Full (strict) plus DNSSEC.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`, private, `main` tracks
`origin/main`. This session pushed:

| | |
|---|---|
| `af0ad67` | Offline AI tooling, on the free tier, over public documents only |
| `8315e30` | Open every dropdown under its field, and split upazila from thana |
| `f5b211c` | A segmented share bar, in a muted palette |
| `+ docs` | this file, README.md, ARCHITECTURE.md |

Deploys are CLI-driven and not tied to the push.

---

## Credentials and deploy

**The deploy worked this session**, using the session-9 rsync workaround. The
Vercel git author is still blocked, so deploying from the repo directly gets
`BLOCKED`; deploy from a `.git`-free copy:

```bash
set -a && . ~/.somossha/credentials.env && set +a   # VERCEL_TOKEN lives here
S=/tmp/somossha-deploy && rm -rf "$S" && mkdir -p "$S"
rsync -a --exclude '.git' --exclude 'node_modules' --exclude '.next' \
      --exclude '.vercel' --exclude '.env*' ~/Projects/somossha-web/ "$S"/
mkdir -p "$S/.vercel" && cp ~/Projects/somossha-web/.vercel/project.json "$S/.vercel/"
cd "$S" && npx vercel deploy --prod --yes --token "$VERCEL_TOKEN" > /tmp/vdeploy.log 2>&1
grep -E "Aliased|Error" /tmp/vdeploy.log
```

Success looks like `▲ Aliased https://somossha.me`. It did this session.

**Applying a migration** (unchanged, none needed this session):

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```

- Project is in **eu-central-1**. Wrong region gives `FATAL: (ENOTFOUND)
  tenant/user postgres.<ref> not found`, which reads like a bad username.
- `db.<ref>.supabase.co` is IPv6 only (`No route to host`). Use the pooler.
- User is `postgres.<ref>`. Prefix is `aws-0-`, not `aws-1-`.

---

## Gotchas worth not rediscovering

New this session:

- **The Gemini free tier is per Google Cloud PROJECT, not per key.** A project
  cannot be both free and paid, and one that has been billed cannot go back.
- **Free-tier capacity is a design input, not an incident.** Measured
  2026-08-27: `gemini-3.7-flash` returns **503 under load** and eventually 429;
  `gemini-3.5-flash` answers in ~15s; `gemini-2.5-flash` and `-lite` are **404**.
  The first audit run lost all five batches to 503, printed "0 issues" and
  **exited 0**, which is indistinguishable from a clean audit. Any run with a
  failed batch now prints *this is not a complete audit* and exits non-zero.
- **Retries amplify quota burn.** Four attempts per model per batch turned 503s
  into a 429. Default is 2 now.
- **A thrown `fetch` error is not an HTTP status** and escaped the retry loop
  entirely. `fetch` is wrapped in try/catch and throws are treated like 5xx.
- **anydoc handles Bangla correctly.** The mojibake in my first `.docx` test was
  my own fixture: `textutil` without `-inputencoding UTF-8` and without a
  `<meta charset>` baked the corruption in before anydoc ever saw it. Do not
  "fix" anydoc for this.
- **anydoc does no OCR.** A scanned PDF rejects with `code: 'hosted'` /
  `NeedsOcr`. `doc-extract.mjs` stops there on purpose rather than reaching for
  hosted OCR, which would ship the file to a third party.
- **A verifier that mirrors production must be checked against production.**
  `checkMirror()` in `alias-fix.mjs` caught my own `norm()` missing production's
  punctuation substitution `/[-/(),.'’৤৥]/g`, before it could bless a single
  alias. Do not remove that guard to make the script faster.
- **`react-hooks/immutability` rejects a running `let` accumulator** during
  render. Both `Donut` and `SegmentBar` compute their offsets from
  `slice(0, i)` instead. It reads worse and it is the rule here.
- **A `<label>` does not associate with a `<button>`.** Two call sites became
  `<div>` when their select became a Dropdown; wrapping a Dropdown in a `<label>`
  is an accessibility claim the markup cannot honour.
- **`out/` is gitignored**, so `out/ai/*.json` never reaches the repo. That is
  deliberate (nothing extracted should look committed), but it means
  `alias-fix.json` lives only on this machine.
- **Heredocs beat `node -e` for anything with nested quotes.** Several `node -e`
  invocations failed on backticks and quoting; writing the block to a file with a
  quoted heredoc and splicing it with a small script worked first time.

Still true from earlier sessions (the durable ones):

- **`overflow-x: hidden` on `html`/`body` kills `position: sticky` inside it**;
  use `clip`.
- **Vercel's serverless runtime has no fonts**; the watermark font ships via
  `outputFileTracingIncludes` and a runtime-written `fonts.conf`.
- **The watermark can only be proven on the serving runtime.** Locally
  `watermarkAvailable()` returns true no matter what, because macOS pango uses
  CoreText. Never claim it is fixed on the strength of a local run.
- **`lib/evidence.ts` exports `process()`**, shadowing the global; `cwd`/`env`
  come from `node:process` inside it. Only the PROCESSED copy of an image is
  stored, so any future extraction from evidence must run inside `process()` on
  the in-memory original, not later on the stored file.
- **`*.vercel.app` is unreachable from this network** (TLS reset on the preview
  hostname while the apex is fine). Verify on the production domain or not at all.
- **The EC's 514-office PDF is corrupted** by a global "th" → "Thana" replace.
- **`has_evidence` is a declaration, not a count.**
- **`git status` clean does not mean deployed.** Deploys are CLI-driven here.
- Chrome re-samples a `backdrop-filter` surface against a MOVING ANCESTOR; never
  filter anything while anything animates.
- A new view 404s with `PGRST205` until `notify pgrst, 'reload schema';`.
- `CREATE OR REPLACE VIEW` can only APPEND columns; dropping a view drops grants.
- A `BLOCKED` Vercel deployment is not a build failure; see `readyStateReason`.
- Piping a deploy through `tail` hides it: `tail` buffers until the pipe closes.
- React 19 resets uncontrolled forms on every action dispatch.
- Unlayered CSS beats layered CSS regardless of specificity (Tailwind v4).
- **A production data fix has no git footprint.** The session-9 `c861c4` upazila
  UPDATE is in the live database only.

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
