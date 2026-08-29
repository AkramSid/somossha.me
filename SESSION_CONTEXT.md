# Session handoff: 2026-08-29 (sessions 15 and 16)

Session 15 was five commits, `dfdbb88` through `6acefbb`. Session 16 added one,
`44d6ace`, and is a short addendum rather than a session of its own: it went to
the live site to close item 3 below, and closing it turned up a real bug in the
image copy that had never been exercised. The fix and the finding are written up
in item 3; everything else here is session 15's and still stands.

`git status` clean, `main` pushed, **production is at HEAD and verified**:
deployment `dpl_3M2QNaHhxNbcAm1ya6oUi7XWoCBp`, `state: READY`,
`githubCommitSha: 44d6ace`, confirmed against the Vercel API rather than assumed.

This session was **the source line under a chart, and who the data is for**. The
citation went from a printed paragraph and three text links to one icon that
copies it; the CSV download stopped being published and became a keyed route
plus an operator script; the citation learned to name the view the reader was
actually looking at; and last session's footer grid was reverted.

Read the one thing that will otherwise waste your morning first: **the export
key is not set in Vercel**, so `/data/*.csv` is currently closed to you as well
as to the public. It is item 1 below, and it is now the only unverified thing
left in this session's work.

---

## What is waiting on you

### 1. Set `SOMOSSHA_EXPORT_KEY` in Vercel, or accept that `/data` stays shut.

The route is fail-closed by design: with the variable unset it answers 404 to
everybody including you. That is deliberate (a forgotten variable must never be
the thing that publishes a table) but right now it means the keyed route has
never served a byte on production.

```
Vercel > somossha-web > Settings > Environment Variables > Production
SOMOSSHA_EXPORT_KEY=<openssl rand -base64 32>
```

Then redeploy (any push, or Redeploy in the dashboard) and check:

```bash
curl -s -o /dev/null -w '%{http_code}\n' 'https://somossha.me/data/districts.csv?key=<key>'   # 200
curl -s -o /dev/null -w '%{http_code}\n' 'https://somossha.me/data/districts.csv'             # 404
```

All four branches were exercised locally against `next start` with the variable
set: no key 404, wrong key 404, correct key by query 200, correct key by
`x-export-key` header 200, and an unknown slug with a valid key 404 identical to
the closed reply. Only production is unproven, and only because of the variable.

### 2. Decide whether `--contacts` should exist at all.

`npm run export -- --contacts` decrypts every sealed reporter address into a
plaintext CSV. `lib/model/contact.ts` says in as many words that there is no
bulk decrypt and there should never be one, and this flag is that loop.

It was built because you asked for it, it is your data and your key, and the
rule it bends was never *the operator may not read this*. It is that a plaintext
column of people who reported the government is a target list for whoever ends
up holding it. So the flag is the thing that makes the decision explicit: off by
default, output gitignored, `contact_hash` dropped under every flag, and a
printed line telling you to delete the file.

It was tested once against the live database, on the single existing report, and
**that dump was deleted immediately**. If you would rather it not exist, delete
`scripts/export.mjs` and the `export` line in `package.json`; nothing else
depends on it.

### 3. CLOSED in session 16. Both copy buttons verified, and one was broken.

Verified on production (`44d6ace`) with a real click and a real `cmd+v` paste:
the citation copy puts the exact sentence on the clipboard, and the image copy
puts a 520x580 PNG there, which is the 260x260 SVG at 2x plus the citation strip
at 2x. The pasted PNG carries the donut, the `somossha.me` wordmark and the
citation line along the bottom, so it is self-describing wherever it lands.

Doing it found a real bug, now fixed in `44d6ace`. `copyImage` awaited
`render()` and only then called `navigator.clipboard.write`, spending the
roughly five seconds of transient user activation the write needs on rasterising
(about a second on this desktop, and much more on a cheap phone). Once activation
expired the write **never settled**: with the document focused it neither
resolves nor rejects, so the `finally` never cleared the lock. And because a
single `busy` flag guarded both image controls, one stalled copy left the copy
button *and* the download button disabled until the reader reloaded.

The fix is three independent defences: the write is issued first and handed
`render()` still pending, which is what `ClipboardItem`'s promise-valued types
are for; the two controls now hold separate locks so the download fallback
cannot be held down by a failed copy; and the write is raced against a ten second
backstop. Confirmed on production: lock taken, tick shown, lock released in about
100ms, download never disabled at any point.

Note the asymmetry that hid this for two sessions: **unfocused, the write rejects
in about 10ms** and looks like an ordinary permission failure. Only the focused
case hangs.

### 4. Look at a PNG export as a file. Open since session 14, and now changed.

Still nobody has opened one. It matters more than it did: the citation strip
grew from 26px to 30px with a 10px inset this session, and the wordmark inside
the chart changed colour and position. Its legibility pasted into a WhatsApp
thread is still a guess.

### 5. Sign the live petition. Open since session 14.

Unchanged and still true: `petition_signatures` is empty, the petition's "3" is
entirely inherited from the report (reporter plus two corroborators), and the
20 second poll has never had a number to move.
`somossha.me/petition/f9b393ae21?invite=1#sign` on a phone, second device
watching.

### 6. Upload a PDF through the live site. Open since session 12.

One image, no documents. The document row in the peek has never rendered a real
document.

### 7. Prove the watermark on the live runtime. Open since session 9.

```bash
node --import scripts/ts-resolve.mjs --experimental-strip-types scripts/evidence-check.mjs
```

Locally `watermarkAvailable()` returns true regardless, because macOS pango uses
CoreText. Item 6 produces what this needs.

---

## What got done this session

### `dfdbb88` The citation goes behind one icon, and the CSV link leaves the chart

`components/ChartCite.tsx` rewritten, `components/Charts.tsx` and `lib/cite.ts`
touched.

The source line was three text links (`উদ্ধৃতি কপি করুন`, `CSV নামান`,
`ছবি নামান`) with the full citation sentence printed underneath. It is now the
wordmark and the date on the left, and on the right a clipboard icon, plus a
picture icon and a download arrow where the chart is an SVG.

- The cite button **copies and reveals at the same time**. The reveal is not a
  second feature: it is the fallback for the readers the clipboard call fails
  for (insecure origin, locked-down browser, WebView with no permission), so
  opening it is unconditional and does not depend on the write succeeding.
- `render()` is factored out of the old `png()` so copy and download rasterise
  identically. The blob goes to `ClipboardItem` as a promise, because Safari
  resolves the write inside the user gesture and rejects an already-awaited one.
- `citation()` gained an optional `scope`, printed in parentheses after the
  title, and `ChartCite` gained `scope` and `query`. Nothing passed either until
  the next commit.
- `Watermark` is the branded two-tone wordmark now, ink plus brand orange, with
  a margin. It was flat grey four pixels off the edge, and on the donut the
  baseline was the last row of the viewBox so the descender was clipped.

### `89018f1` The grid's filters go in the URL, so the citation under it is a real one

`lib/model/places.ts`, `components/TransparencyGrid.tsx`,
`app/[lang]/transparency/page.tsx`, `lib/i18n.ts`.

A reader can narrow the grid and then quote it. The citation named the chart and
pointed at `/transparency`, the national default, so the person checking it
found different numbers. That is a false citation, not a weak one.

`PlaceView`, `parseView` and `viewQuery` live in `lib/model/places.ts` because a
parser and a serialiser that disagree produce a link that does not reopen what
it was copied from. The page parses `searchParams` on the server and hands the
grid a `view` prop; the grid writes back with `replaceState`.

Also: the empty grid stopped saying **ছাঁকনি**. It is the literal translation of
"filter" and it is a kitchen sieve. It was the only occurrence in the codebase.

### `35abaad` /data stops being published, and the operator gets the whole database instead

`app/data/[set]/route.ts`, `scripts/export.mjs` (new), `package.json`,
`.gitignore`, `.env.local.example`.

The route wants `SOMOSSHA_EXPORT_KEY` as `?key=` or an `x-export-key` header,
compared with `timingSafeEqual`. A wrong key and a missing variable both get
404, never 403, because a 403 tells a stranger a door exists. The unknown-slug
reply is now byte-identical to the closed one.

`npm run export` writes every table to `exports/` (gitignored) from your own
machine, using the service-role key, through the CSV writer in `lib/cite.ts` so
the quoting, the CRLF and the BOM match. Tested against the live database: all
eight tables, 44 columns on `reports`, `contact_hash` absent, `contact_email`
present and empty.

### `3da0166` Revert: the footer packs into columns again

`components/SiteFooter.tsx`, byte-identical to `43a5993^` apart from the
comment.

### `6acefbb` Docs

`README.md` and `ARCHITECTURE.md`.

---

## Current state

**Production is at `6acefbb`, verified.** Measured against the live site after
the release:

```
CSV নামান / Download CSV in the bundle : 0
ছবি কপি করুন / Copy image              : present
citation sentences printed on the page  : 0
old grey watermark fill #a1a1aa         : 0
branded two-tone tspans in served SVG   : present
/data/districts.csv, no key             : 404
/data/districts.csv?key=nope            : 404
footer                                  : 4 packed columns, 16/15/12/12 links
```

Gate on the local build: `tsc` clean, `npm run lint` clean apart from one
pre-existing unused-variable warning in `scripts/alias-fix.mjs`, `npm run verify`
passing (i18n, key guard, 9 QR cases, 300/300 id sweep), `next build` compiling
115 static pages.

**Two warts left deliberately.**

`/data/districts.csv` still cites itself as **পুরো তালিকা** ("Full list"),
because the set reuses the chart's on-page caption as its citation title. Fine
above a chart, weak in a downloaded file. One line plus two i18n values, carried
from session 14 and now lower priority since the route is keyed.

`components/Dropdown.tsx:304` and `components/TransparencyGrid.tsx:329` each
still hold an em dash. Both are placeholder glyphs for an empty cell rather than
prose, both predate this work, and changing them is a look decision. Note that
`Dropdown.tsx:304` takes a `noMatchLabel` prop that no call site sets except the
transparency grid, so on every other dropdown a search with no matches shows a
bare dash. That is worth a real string.

---

## Key decisions, so they are not relitigated

**The citation hides behind the button, and the reveal is a fallback.** Printing
it under every chart is a paragraph of machine-shaped prose under a figure that
has finished making its point, on a site whose readers pay for pixels. The
reveal exists so that a blocked clipboard leaves something to select by hand,
which is why it opens whether or not the write succeeds.

**A citation must name the view.** This is why the transparency filters are in
the URL at all. It is not a deep-linking feature that happened to be nice; it is
the thing that stops the sentence being a lie.

**The filters are parsed on the server, not read in an effect.** Reading
`location` during render disagrees with the server's HTML; reading it in an
effect paints the national default and corrects it, which is both a flash and a
lint error under `react-hooks/set-state-in-effect`. The page was already
`revalidate = 0`, so `searchParams` costs nothing new.

**`sort` is in the URL and not in the citation sentence.** It reorders columns
and changes no number, so it belongs in the thing that reproduces the view and
not in the thing that describes the data.

**The public CSV goes because a mirror is what it mostly enables**: somebody
else's copy of a ledger about live government misconduct, no longer changing, no
longer correctable, and no longer carrying the guard that says an unmeasured
place is not a place that scored zero. The chart, the citation and the image are
the published surface.

**The operator export is a script, not a page.** There is no admin login here
and there should not be one. A login is a credential that can be phished, reused
or subpoenaed, and it turns "the operator can read this" into "whoever holds the
password can read this, from anywhere". The script needs two secrets that have
never left `.env.local`.

**The footer packs; the aligned grid lost.** Its argument was that a heading
partway down a column reads as a continuation of the list above it. That is
wrong about how these are read: a heading is ink and semibold above a run of
muted links, and the contrast separates the sections, not the altitude. Nobody
scans a footer along a row. What the grid costs is a row as tall as its tallest
section, so নিয়োগ ও পরীক্ষা with three kinds sat beside a ten-kind column and
most of that cell was white. **This has now been tried and reverted once. Do not
try it again without new evidence.**

---

## Fiddly things that cost time this session

### Clipboard *reads* freeze the renderer under CDP. Writes are fine.

Calling `navigator.clipboard.readText()` from `javascript_tool` raises Chrome's
permission prompt, which blocks the renderer, and every subsequent CDP command
times out after 45 seconds. It recovers on its own once the prompt resolves, and
`computer` screenshots keep working throughout, which makes it look like a page
problem rather than a prompt.

Corrected in session 16: the prompt is raised by **reads**, not writes.
`clipboard-write` is already `granted` on this origin, so `writeText` and
`write` are safe to drive; `readText()` is what sits at `prompt` and freezes the
renderer. So never call `readText()`. To check what actually landed, paste
instead: drop a `contenteditable` div on the page, focus it, and send `cmd+v`
with `computer`. A paste needs no read permission and is the real acceptance
test anyway. Beware that the system clipboard is shared with whatever else is
running, so copy and paste back to back or you will read someone else's.

### The Vercel token in the shell is the wrong project's

`echo $VERCEL_TOKEN` is set in a plain Terminal and belongs to **4eye.me**. Used
against this project it returns `{"error":{"code":"forbidden"}}`, which reads
like an expired token and is not. The right one:

```bash
TOKEN=$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)
```

`.env.local` deliberately holds no Vercel token, which is why nothing in the
repo can deploy itself.

### The first probe after `next start` fails whatever host you use

`curl` returns exit 7 or `000` on the first burst against a freshly started
server, on both `localhost` and `127.0.0.1`, even after the log prints
`✓ Ready`. Retry rather than concluding the port is wrong. (Session 14's note
that `127.0.0.1` hangs where `localhost` works is a special case of this; it is
a startup race, not a host difference.)

### A naive line split cannot read these CSVs

`reports.narrative` contains newlines, so splitting on `\r\n` to skip the three
`#` comment lines mangles the file. Parse with a real CSV reader and filter rows
whose first cell starts with `#`.

### `/bn/*` 308-redirects to `/*`

Bengali is the default language and its prefix is stripped. Follow redirects, or
fetch the unprefixed path.

---

## Next steps, in priority order

1. **Set `SOMOSSHA_EXPORT_KEY` in Vercel** (waiting-on-you 1). Until then the
   keyed route has never served production traffic.
2. **Decide `--contacts`** (waiting-on-you 2). Keeping it is a decision worth
   making on purpose rather than by default.
3. **Look at a PNG export as a file** (waiting-on-you 4).
4. **Sign the petition on production** (waiting-on-you 5), then **upload a PDF**
   (6), which unblocks **the watermark proof** (7).
5. **Give `Dropdown`'s `noMatchLabel` a default**, or set it at every call site.
   A bare em dash is the current empty state on every dropdown but one.
6. **Give `/data/districts.csv` its own citation title.** One line plus two i18n
   values.
7. **Apply the search `rank()` fix, or decide not to.** Worth 3.9 points with
   zero regressions. Treat the 9 aliases separately and sceptically: 7 are the
   failing query verbatim.
8. **Run `doc-extract.mjs` against a real government PDF.** Needs a file, not a
   key.
9. **Rotate the Gemini key**, at your timing. Never a blocker on anything.

---

## Gotchas worth not rediscovering

New this session:

- **Only clipboard *reads* prompt and freeze the renderer under CDP.** Writes
  are granted. Verify with a real `cmd+v` paste, never `readText()`. See above.
- **The shell's `VERCEL_TOKEN` is 4eye.me's**, and a wrong-project token returns
  `forbidden`, not an auth error you would recognise as the wrong account.
- **The first curl after `next start` fails on any host.** Retry.
- **`reports.narrative` contains newlines**, so a CSV from this database cannot
  be read by splitting lines.
- **`/bn/*` 308-redirects to `/*`.**
- **`react-hooks/set-state-in-effect` blocks reading the URL in an effect.**
  Parse on the server and pass a prop.
- **The React Compiler bails out of a `useMemo` that depends on a strings
  object** (`react-hooks/preserve-manual-memoization`). A three-element join does
  not need memoising anyway.

Still true from earlier sessions:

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
- **Poll a deploy on a string only the new build produces.** `grep -q '#'`
  matches Next's 404 page.
- **The Gemini free tier is per Google Cloud PROJECT, not per key**, and the key
  is **`AQ.`-prefixed, not `AIza`**, so a secret scan grepping `AIza` misses it.
- Free-tier capacity is a design input: `gemini-3.7-flash` returns 503 under load
  then 429; `gemini-3.5-flash` answers in ~15s; `2.5-flash` and `-lite` are 404.
- Retries amplify quota burn. A thrown `fetch` error is not an HTTP status.
- anydoc handles Bangla correctly and does no OCR; a scanned PDF stops the run.
- **zsh does not word-split unquoted `$var` in a `for` loop.** Use
  `while read -r`.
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
- **The peek and `/r/[id]` render evidence through different code.**
- Client component class strings are not in the page HTML. Grep the chunks at
  `/_next/static/immutable/chunks/`, **not** `/_next/static/chunks/`.
- **A production data fix has no git footprint.**

---

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs. Check with
  `grep -rn '—' app lib components` before committing. This session shipped
  none; two pre-existing placeholder glyphs remain, listed under Current state.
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
| `VERCEL_TOKEN` | `~/.somossha/credentials.env`. **Not** the `$VERCEL_TOKEN` in your shell, which is 4eye.me's |
| Supabase DB password | `~/.somossha/supabase_db_pass` |
| App secrets | `.env.local`, gitignored, documented in `.env.local.example` |
| `SOMOSSHA_EXPORT_KEY` | new this session. Unset everywhere; `/data` is shut until you set it |
| Repo | `git@github.com:AkramSid/somossha-web.git`, private |
| Vercel project | `somossha/somossha-web`, `prj_lYoS8P02vBYWaeQAJMag53rPGHGt` |
| Deploy | a push to `main`. No command, no token to remember |

Nothing sensitive is tracked. `.gitignore` covers `.env*` with only
`.env.local.example` exempted, plus `.vercel`, `*.tsbuildinfo` and, new this
session, `/exports/`.

**Confirming a release:**

```bash
TOKEN=$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)
curl -s -H "Authorization: Bearer $TOKEN" \
  'https://api.vercel.com/v6/deployments?projectId=prj_lYoS8P02vBYWaeQAJMag53rPGHGt&teamId=team_QORllSTtzyLywAqMAsWVoZdX&limit=1&target=production'
```

`state` should read `READY` and `meta.githubCommitSha` should be your commit.
Hard-refresh before judging anything by eye.

**Applying a migration** (none needed this session; the schema is unchanged at
`0018`):

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```
