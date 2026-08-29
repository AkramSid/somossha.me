# Session handoff: 2026-08-29 (session 14)

One feature commit, `f78cdaa`, plus this documentation commit. `git status`
clean, `main` pushed, **production is at HEAD and verified**.

Vercel now deploys on every push to `main` (since `29e817e`, session 13), so the
"nine commits behind" blocker that opened the last three handoffs is gone and is
not coming back. Confirmed against the Vercel API, not assumed: deployment
`dpl_9Yg7gPwSTDDAoumaZJ88xU7phb2u`, `state: READY`, `githubCommitSha: f78cdaa`.

This session was **citation, export and petitions**: every chart can now leave
the site with its source attached, the palette stopped contradicting itself,
a petition can ask for any number of signatures, and an invitation link drops a
reader straight onto the signing form.

Note that `SESSION_CONTEXT.md` was last written at session 12. Session 13
(commits `504559e` through `29e817e`, and `532789a` through `306008a`) has no
handoff of its own; its work is folded into `README.md` and `ARCHITECTURE.md`
here, and its commit messages are the record.

---

## What is waiting on you

### 1. Sign the live petition yourself. Nothing else exercises the new code.

Measured on production 2026-08-29:

```
reports: 1        petitions: 1 (f9b393ae21, threshold 25, open)
petition_signatures: 0        evidence: 1 image, approved, 0 documents
```

**Zero direct signatures.** The petition's "3" is entirely inherited from the
report: the reporter plus two corroborators. That means the whole of this
session's petition work is verified by build, type, lint and DOM inspection, and
**not one signature has ever been recorded through it**. Specifically unproven:

- that the live count actually moves (the 20 second poll has never had a number
  to move)
- that the invite banner reads correctly to somebody who did not build it
- the duplicate-signature path (`23505` maps to "you already signed"), which is
  the only branch a second attempt from one address can take

Open <https://somossha.me/petition/f9b393ae21?invite=1#sign> on a phone, sign it,
and watch the meter on a second device.

### 2. Upload a PDF through the live site. Open since session 12.

Still one image and no documents. The document row in the peek, shipped in
session 11, has never rendered a real document, and now `/data/*.csv` has never
been generated against a report carrying one either. File a complaint with a PDF
attached, approve it, open it in the front-page peek.

### 3. Prove the watermark on the live runtime. Open since session 9.

```bash
node --import scripts/ts-resolve.mjs --experimental-strip-types scripts/evidence-check.mjs
```

Locally `watermarkAvailable()` returns true regardless, because macOS pango uses
CoreText. Only provable on the serving runtime. Item 2 produces what it needs.

### 4. Look at the exports on a real screen.

Chrome is connected again (it was `[]` for four sessions; it is not now), and
this session's work was checked in it. What was checked was the DOM and the
served bytes. What nobody has looked at:

- a **PNG export** opened as a file, at the size somebody would actually paste
  it into a WhatsApp thread. The citation strip is 26px on a 2x canvas and its
  legibility at that size is a guess.
- a **CSV opened in real Excel on Windows**. The BOM is there and the reasoning
  is sound; nobody has watched the file open.

---

## What got done this session

### `f78cdaa` Charts wear the brand, and every figure can now leave with its source on it

Eighteen files, +1089 / -108. Four pieces, one commit because they share the
citation plumbing.

**1. One ramp, brand first.** `components/Charts.tsx`. There were two ramps: the
categorical one in brand orange and a desaturated set for `SegmentBar`, so
`/explore` carried a brick-red bar directly above a brand-orange donut. Both
also ran pale-to-dark while every chart draws its parts largest first, so the
biggest share of every figure took the faintest tone. At N=1, which is the state
this ledger is actually in, the donut drew a nearly white ring.

Now `RAMP = ['#ff3d00','#ff6a3d','#ff9270','#ffb69f','#ffdccd']` for all four
chart types. Label ink went to `#2b0d04`: white on the brand fill is 3.55:1 and
fails, `#40170a` is 4.40:1 and also fails, `#2b0d04` is 5.08:1. The arithmetic
was run, not eyeballed, and the near-miss is why.

**2. Citation and export.** New `lib/cite.ts` (citation sentences, RFC 4180 with
BOM and CRLF), new `app/data/[set]/route.ts` (five CSV sets, `force-dynamic`,
`no-store`), new `components/ChartCite.tsx` (the source line, the CSV anchor, the
PNG export), and a `Watermark` drawn inside the SVG of `Scatter` and `Donut`.
Wrapped every chart on `/`, `/explore`, `/transparency` and `/petition`.

**3. Custom petition threshold.** `components/NewPetitionForm.tsx` and
`app/[lang]/petition/actions.ts`. Six presets plus any number from 5 to 10,000.
This also fixed a real bug: the threshold parsed through a bare
`Number(...) || 25`, and `Number('২৫')` is `NaN`, so a Bangla keyboard got a
silent fallback to twenty-five.

**4. Invitations and live counts.** New `components/PetitionMeter.tsx` (one
shared 20 second poll for every meter on a page, via `useSyncExternalStore`) and
`components/SharePetition.tsx` (WhatsApp, Facebook, SMS, native sheet,
clipboard). The link is `?invite=1#sign`. `app/[lang]/r/[id]/page.tsx` now offers
signing an existing petition instead of starting a duplicate.

### This commit: documentation, and eleven em dashes

`README.md`, `ARCHITECTURE.md`, `SESSION_CONTEXT.md` brought up to HEAD, plus a
house-style fix that is not cosmetic.

`f78cdaa` shipped **em dashes in the petition share message**, in both languages
(`lib/i18n.ts`). That string is not internal: it is the text that goes into a
WhatsApp forward or an SMS, so it was the most externally visible copy on the
site to break the rule. Fixed to a full stop and a দাঁড়ি, along with the em
dashes in the comments of `lib/cite.ts`, `components/Charts.tsx`,
`components/SharePetition.tsx` and `app/data/[set]/route.ts`.

One em dash remains in the tree, at `components/TransparencyGrid.tsx:329`. It is
**pre-existing** (from `8f66623`, session 13) and it is a placeholder glyph for
an unmeasured cell rather than prose. Changing it is a visual decision, so it is
left for you. `grep -rn '—' app lib components` is the check.

---

## Current state

**Green:** `tsc --noEmit` clean, `eslint` clean except the one pre-existing
warning (`TOP_N` in `scripts/alias-fix.mjs`, session 10), `npm run verify` 9
passed / 0 failed with a 300/300 id sweep.

**Verified on production 2026-08-29:**

- all five CSV sets return 200 with correct `content-type` and
  `content-disposition`, Bangla intact, BOM present
- `transparency.csv?level=upazila` is 513 lines: 3 comment lines, a header, 509
  upazilas
- an unknown set 404s
- `/explore` carries 6 cite bars, 6 CSV links, 2 PNG buttons, 2 in-SVG wordmarks
  and `#ff3d00` on the segmented bar
- the petition detail page carries the invite banner, the share block, the live
  label and `id="sign"`
- the retrieval date in a freshly fetched CSV reads today, which is the proof
  that `no-store` is doing its job

**Weight added, gzipped:** `/` +2,331 B, `/explore` +2,703 B, `/transparency`
+2,422 B, `/petition` +5,503 B, `/report` +1,061 B.

**Not verified against real data:** the signing flow, the live count moving, the
duplicate-signature branch, the peek's document row, the thumbnail-less image
fallback. See waiting-on-you 1 and 2.

**Not verified by eye:** the PNG export as a file, and a CSV in real Excel.

**Known wart, small and real.** `/data/districts.csv` cites itself as
`"Full list"`, because the set reuses the chart's on-page caption
(`s.explore.fullList`) as its citation title. Fine above a chart, weak in a
downloaded file that says `Somossha, "Full list", retrieved 2026-08-29`. It
wants its own title key in `lib/i18n.ts`, roughly "complaints by district". One
line in `app/data/[set]/route.ts:79` plus two i18n values. Left alone rather than
changed after you had stopped reviewing.

**Half-finished, carried from session 10 and still untouched:**

- **The search work.** Baseline **86.3%**, a per-term `rank()` fix worth **90.2%**
  with zero regressions, and 9 verified aliases in `out/ai/alias-fix.json`. The
  caveat stands: **7 of those 9 aliases are the failing query verbatim**, so a
  100% would be fitted to a golden set written by the same process. `out/` is
  gitignored, so that JSON exists only on this machine.
- **`scripts/doc-extract.mjs` has never run against a real government PDF.** Not
  blocked on the API key. It needs a file.
- **`.doc-frame`** in `globals.css` still has a 1.5mm radius on the printed
  filing PDF's border. Print-only, nobody has looked at it.

---

## Key decisions, so they are not relitigated

**From this session:**

- **One ramp for every chart, brand first.** Two palettes on one page read as a
  stale component, not as restraint. The old desaturated ramp had a real
  argument behind it (five bright oranges assert more confidence than this data
  has) and it lost to consistency, because a ledger's whole claim is that the
  number is the same number everywhere. Restraint is bought by the steps now.
- **Attribution three times, because a chart travels three ways.** In the SVG for
  a screenshot, in the CSV header for a spreadsheet, in the PNG for an image.
  Not redundant: each covers a path the others do not.
- **The CSV is a plain anchor to a server route.** A reader who never exports
  pays zero bytes. Routing it through client JavaScript would be a regression
  for exactly the people this site exists for.
- **A Bangla CSV without a UTF-8 BOM is a broken file.** Excel reads it as
  Windows-1252. Not a preference.
- **An export cell and a page cell call the same function.** The transparency
  download goes through `cellValue()`, so a column and a grid square cannot
  disagree. Unmeasured exports blank, never 0.
- **Petition counts poll; Realtime is not used.** Same reason as the feed, stated
  in `lib/db.ts`: a socket on a table carrying sealed reporter contact is a
  bigger surface than a 20 second read. One poll shared by every meter.
- **The threshold belongs to the petitioner.** Presets are a guess about
  somebody else's ward. Twenty-five is a real bar in a union parishad ward and
  nothing in a city corporation ward.
- **Every numeric field parses Bangla digits on both sides.** A silent fallback
  is worse than an error because nobody can see it happen.
- **An invitation link carries no per-sender token.** It is the obvious growth
  instrumentation and it is exactly the record this project exists not to keep.
  Who recruited whom into signing against a local office is a list, and a list
  is what gets a signer visited.
- **A report with an open petition offers that petition, never a second one.**
  Twenty and twenty is nothing; forty is a letter an authority has to answer.

**Durable, from earlier sessions:**

- Three ledgers, never summed. Taka counts only the overcharge.
- A measurement that is absent prints nothing, never zero.
- Evidence is never filtered by what is convenient to render.
- Surfaces are square; only true circles are round.
- No native `<select>` anywhere.
- Client validation is a courtesy; the Zod schema is the contract.
- English is its own copy, never a translation.
- The free tier is for public documents only, and it is a build guard.
- ~~A push is not a deploy.~~ **Superseded.** A push to `main` is a deploy.

---

## Fiddly things that cost time this session

### `next dev` cannot open a single dropdown on this site

Every dropdown on every page silently refuses to open under `next dev`. The
console says:

```
eval() is not supported in this environment. If this page was served with a
Content-Security-Policy header, make sure that 'unsafe-eval' is included.
```

This is **pre-existing and dev-only**: the site's CSP has no `unsafe-eval` and
React's development build needs it. It is not caused by any recent change and it
does not affect production. Do not debug the dropdown; it is not broken.

Verify with `npm run build && npx next start` instead. If you want `next dev`
working, `next.config.ts` needs an `unsafe-eval` exception gated on
`NODE_ENV !== 'production'`. That is a real decision about a security header, so
it is yours, not a session's.

### A stale `.next` breaks the baseline build after a stash

`git stash` a new route and the next build fails with:

```
.next/dev/types/validator.ts(206,39): error TS2307:
  Cannot find module '../../../app/data/[set]/route.js'
```

Generated types still reference the stashed file. `rm -rf .next`. This looks
like a real type error in code you did not touch, which is what makes it cost
time.

### A deploy poll can report success against a 404 page

Polling for the new CSV route with `grep -q '#'` matched a `#` inside Next's own
404 HTML and reported the deploy live before it was. Poll on a string that only
the new build can produce (`grep -q 'CSV নামান'`).

Related and separate: `/data/categories.csv` genuinely 404d immediately after
the deploy, then 200d on re-probe. New HTML and a new function do not propagate
together. One 404 in the first seconds is not a routing bug.

### A viewBox-only SVG rasterises to nothing

`canvas.drawImage` of a serialised SVG with no explicit `width`/`height` on the
clone produces an empty image, with no error anywhere. Set both on the clone
from the viewBox before serialising.

Related: the PNG button only exists on `Scatter` and `Donut`. `BarList` and
`SegmentBar` are HTML, not SVG, and a canvas export of them would have silently
produced a blank file. That is what the `image` prop on `ChartCite` gates.

### The copy guard swallowed the strings that exist to be copied

The site sets `user-select: none` and cancels the `copy` event. Exempting the
citation text needed **three** changes, not one: the CSS rule, `.selectable` in
the guard's `FIELD` list, and an `inSelection()` check in the keydown handler.
The third is the non-obvious one: during a text selection a keydown's target is
the `body`, so Ctrl+C was cancelled before the exempted `copy` event could fire.

### `sms:&body=` is dropped by Android

Use `sms:?body=`. The `&` form silently loses the message and looks like the
share sheet is at fault.

### `react-hooks/set-state-in-effect` again

Reading `navigator.share` in a `useEffect` fails the lint. `useSyncExternalStore`
with a never-subscribing subscriber reads a browser capability without a
setState, and removes the hydration mismatch at the same time. Second session
running that this rule has bitten; treat it as the default shape.

### Why `/data/x.csv` reaches a route handler at all

`proxy.ts`'s matcher is `['/((?!_next/static|_next/image|.*\\..*).*)']`. Any path
containing a dot skips the bn/en rewrite, which is the only reason these URLs
are not rewritten into `/bn/data/...`. That is an accident of a rule written for
static assets. Know it before tightening the matcher.

Route handlers are also not cached by default in Next 16, but
`export const dynamic = 'force-dynamic'` is set explicitly anyway, because a
citation carrying a retrieval date must not be served from a cache.

### Checking the database directly

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
psql "postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require" \
  -c "select kind, state, count(*) from evidence group by 1,2;"
```

Region is **eu-central-1**, user is `postgres.<ref>`, prefix is `aws-0-`. A wrong
region gives `FATAL: tenant/user not found`, which reads like a bad username.
`db.<ref>.supabase.co` is IPv6 only; use the pooler.

Foreign keys into `reports`: `evidence` CASCADE, `corroborations` CASCADE,
`flags` CASCADE, `petitions` SET NULL. Count dependents before deleting a report.

### Confirming a deploy now that Vercel owns it

```bash
TOKEN=$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)
curl -s -H "Authorization: Bearer $TOKEN" \
  'https://api.vercel.com/v6/deployments?projectId=prj_lYoS8P02vBYWaeQAJMag53rPGHGt&teamId=team_QORllSTtzyLywAqMAsWVoZdX&limit=4&target=production'
```

`state` should be `READY` and `meta.githubCommitSha` should be your commit.
`source: git` distinguishes a push-triggered release from a CLI one.

---

## Next steps, in priority order

1. **Sign the petition on production and watch the count move** (waiting-on-you
   1). The whole of this session's petition work is unexercised by a real
   signature.
2. **Upload a PDF** (waiting-on-you 2), which also unblocks step 3.
3. **Prove the watermark on the live runtime** (waiting-on-you 3).
4. **Give `/data/districts.csv` its own citation title.** One line plus two i18n
   values. See the wart under Current state.
5. **Look at a PNG export and a CSV in Excel** (waiting-on-you 4).
6. **Decide `.doc-frame`.** One line, print-only.
7. **Apply the search `rank()` fix, or decide not to.** Worth 3.9 points with
   zero regressions and still the cheapest real improvement available. Treat the
   9 aliases separately and sceptically: 7 are the failing query verbatim.
8. **Run `doc-extract.mjs` against a real government PDF.** Needs a file, not a
   key.
9. **Rotate the Gemini key**, at your timing. Not a blocker on anything, and it
   has never been a blocker on `npm run extract`. Three sessions claimed it was
   and all three were wrong.

---

## Gotchas worth not rediscovering

New this session:

- **`next dev` opens no dropdowns** because the CSP has no `unsafe-eval`.
  Pre-existing, dev-only. Verify with `next start`.
- **A stale `.next` fails the build after a stash** with a `TS2307` pointing at
  the stashed file. `rm -rf .next`.
- **A viewBox-only SVG rasterises to nothing** on a canvas, with no error.
- **`sms:&body=` is dropped by Android.** Use `sms:?body=`.
- **A keydown's target during a text selection is the `body`**, so a
  `user-select` exemption needs a separate selection check to survive Ctrl+C.
- **Excel needs a UTF-8 BOM** or Bangla arrives as Windows-1252 mojibake.
- **Paths containing a dot skip `proxy.ts`.** That is why `/data/x.csv` works.
- **A route can 404 for seconds after a deploy** while the HTML is already new.
  Re-probe before calling it a routing bug.
- **Poll a deploy on a string only the new build produces.** `grep -q '#'`
  matches Next's 404 page.

Still true from earlier sessions:

- **The Gemini free tier is per Google Cloud PROJECT, not per key**, and the key
  is **`AQ.`-prefixed, not `AIza`**, so a secret scan grepping `AIza` misses it.
  Scan for the literal value. It has never been committed; the whole history was
  searched.
- Free-tier capacity is a design input: `gemini-3.7-flash` returns 503 under load
  then 429; `gemini-3.5-flash` answers in ~15s; `2.5-flash` and `-lite` are 404.
- Retries amplify quota burn. A thrown `fetch` error is not an HTTP status.
- anydoc handles Bangla correctly and does no OCR; a scanned PDF stops the run on
  purpose.
- **zsh does not word-split unquoted `$var` in a `for` loop.** Use
  `while read -r`.
- **`curl 127.0.0.1` hangs where `localhost` works** against a local
  `next start` in this sandbox.
- **`noValidate` serialises as `noValidate=""`.** It is still applied.
- **A `required` field inside a `display:none` panel silently blocks submit.**
- **`git stash --keep-index` does not stash untracked files.**
- **`.contains()` is the array operator**; any `eq` on `categories` is wrong.
- **`out/` is gitignored**, so `out/ai/*.json` lives only on this machine.
- Heredocs beat `node -e` for anything with nested quotes.
- `overflow-x: hidden` on `html`/`body` kills `position: sticky`; use `clip`.
- Vercel's serverless runtime has no fonts; the watermark font ships via
  `outputFileTracingIncludes` and a runtime-written `fonts.conf`.
- The watermark can only be proven on the serving runtime.
- `lib/evidence.ts` exports `process()`, shadowing the global.
- `*.vercel.app` is unreachable from this network; verify on the apex.
- A new view 404s with `PGRST205` until `notify pgrst, 'reload schema';`.
- `CREATE OR REPLACE VIEW` can only APPEND columns; dropping a view drops grants.
- Piping a deploy through `tail` hides it: `tail` buffers until the pipe closes.
- React 19 resets uncontrolled forms on every action dispatch.
- Unlayered CSS beats layered CSS regardless of specificity (Tailwind v4).
- **The peek and `/r/[id]` render evidence through different code.** Change one,
  check the other.
- Client component class strings are not in the page HTML. Grep the chunks at
  `/_next/static/immutable/chunks/`, **not** `/_next/static/chunks/`.
- **A production data fix has no git footprint.**

---

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs. This session shipped
  eleven of them and two were in the WhatsApp share message; check with
  `grep -rn '—' app lib components` before committing.
- Bengali is the source language; English is its own copy, never a translation.
  `npm run verify` fails if an English value contains Bangla.
- Bangla says **অভিযোগ**, never রিপোর্ট. English says **complaint**, never report.
- Comments explain *why*, and name the alternative that was rejected.
- Published content names a role and an office, never a person.
- Green, red and blue stay out of the charts. All three are party palettes.

---

## Credentials and deploy

| What | Where |
|---|---|
| `VERCEL_TOKEN` | `~/.somossha/credentials.env` |
| Supabase DB password | `~/.somossha/supabase_db_pass` |
| App secrets | `.env.local`, gitignored, documented in `.env.local.example` |
| Repo | `git@github.com:AkramSid/somossha-web.git`, private |
| Vercel project | `somossha/somossha-web`, `prj_lYoS8P02vBYWaeQAJMag53rPGHGt` |
| Deploy | a push to `main`. No command, no token to remember |

Nothing sensitive is tracked. `.gitignore` covers `.env*` with only
`.env.local.example` exempted, plus `.vercel` and `*.tsbuildinfo`.

**Applying a migration** (none needed this session; the schema is unchanged at
`0018`):

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```
