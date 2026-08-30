# Session handoff: 2026-08-30 (session 19)

Session 19 was a long design pass driven by screenshots, plus two pieces of real
mechanism. It shipped **eleven commits**, `501ab0b` at HEAD, all pushed and live.

`git status` clean, `main == origin/main == production`. **The database is
unchanged at `0019`.** Nothing here needs a migration, so there is no
waiting-on-you item blocking any of this work, which is a first for several
sessions.

**The one thing that was blocking a conversation with a government agency is
now resolved.** The outstanding notice on `c861c4` was withdrawn (see item 1
below), so the site no longer makes a false public claim about a named office.
Everything published is now true of a real office.

---

## What is waiting on you

### 1. DONE. The notice on `c861c4` is withdrawn.

You ran `npm run notice -- --report c861c4 --withdraw` this session. It deleted
the reply token first (so no outstanding link survives a partial failure), then
cleared `reply_requested_at` and `reply_deadline`. Running it a second time
answers `No notice is on record for c861c4. Nothing to withdraw.`, which is the
idempotent path confirming the write landed.

Verified live in both languages: `জবাব চাওয়া হয়েছে` and "A reply was requested"
both return zero on `/r/c861c4`. The report itself is untouched and still
published, evidence and PDF included.

**What this bought:** Union Parishad Brahmanbaria is unmeasured on Reply rate
again rather than scored 0/1 on a 0.30-weighted component of its transparency
index, computed from a letter that had gone to our own ops address.

### 2. Scan the printed QR with a real phone. Still open, still worth doing.

The code changed twice this session and is now brand field, brand rings, **pure
black cores**, no emblem, level M, 29 modules in a 124px box. It is verified
about as far as software can verify it:

- `npm run verify` decodes the exact rendered geometry in colour, in greyscale
  and at one bit, at both EC levels, at a 2-module quiet zone, and asserts every
  module centre matches the encoder's matrix.
- Chrome's own rendering of the live page hashes to `523989eb1af7da0e` across
  all 841 module centres at 4, 9, 12 and 16 px per module, identical to
  `encode()`. Exactly two inks reach the canvas: `179,43,0` and `0,0,0`.

None of that is a printed sheet under a fluorescent tube in a government office,
which is the only test that counts.

### 3. Decide whether "Set in New York City" stays.

It is the new colophon line at the foot of every page, in both languages. It is a
city and not a name, and nothing else on the site identifies anyone, but it does
tell a reader that a ledger about Bangladeshi offices is kept from outside
Bangladesh. That is a judgement about how the site is received, not a technical
one. One string pair in `lib/i18n.ts` (`theme.setIn`), removable in a minute.

### 3b. THE ONE REAL BLOCKER: the nameserver fingerprint. Yours, not mine.

`somossha.me` and `pliho.com` resolve to the same Cloudflare nameserver pair,
`alberto` / `michelle`. Cloudflare assigns those **per account**, so the pair is
a public fingerprint: anyone can `dig NS somossha.me`, query a reverse-NS
dataset, and arrive at the real-name entity. WHOIS privacy is working and is
irrelevant to this.

Verified live again at the end of session 19. `SECURITY.md` has carried it as its
most serious item for several sessions.

**Why it is now urgent rather than theoretical.** We took the build credit off
the site this session, and the site was submitted to the search engines. Both
raise the chance somebody looks. The link is also unfixable retroactively: once
somebody has made it, they have made it.

**The fix is yours and takes minutes:** create a separate Cloudflare account,
move this zone into it, and the pair changes. Nothing in the codebase can
compensate.

### 3c. Google Search Console. Also yours.

`npm run submit` handled everything that can be automated: 110 URLs accepted by
IndexNow, which reaches Bing, Yandex, Seznam and Naver. Google participates in
neither IndexNow nor sitemap pings any more, so it needs an account:

1. Search Console, add `somossha.me` as a **Domain** property.
2. Verify with the DNS TXT record it gives you, in Cloudflare.
3. Submit `https://somossha.me/sitemap.xml`.
4. Request indexing on the home page to prime the crawl.

Consider whether the Search Console account itself should be a fresh one. It is
another place the site touches an identity.

### 4. Carried forward, unchanged from session 18

- **Set `SOMOSSHA_EXPORT_KEY` in Vercel.** The keyed `/data` route has still
  never served production traffic.
- **Decide `--contacts`** on `npm run export`. Keeping it is worth deciding on
  purpose rather than by default.
- **Sign the petition on production**, then **upload a PDF**, which unblocks
  **the watermark proof** on the live runtime.
- **`/data/districts.csv` cites itself as পুরো তালিকা.** One line plus two i18n
  values. Lower priority since the route is keyed.
- **The search `rank()` fix**: worth 3.9 points with zero regressions. Treat the
  9 proposed aliases separately and sceptically; 7 are the failing query verbatim.
- **`doc-extract.mjs` against a real government PDF.** Needs a file, not a key.
- **Rotate the Gemini key**, at your timing. Never a blocker.

---

## What got done this session

Eleven commits, oldest first. Every one is pushed and live.

### `5b05fef` Figure export as a figure, and a house QR that still scans

**`components/ChartCite.tsx`** The exported PNG was a poster headline over a
picture of a donut: a 17px semibold legend on an image 260px wide, and a grey
footer that came out horizontally squashed because `fillText`'s `maxWidth`
**condenses rather than wraps**. Rebuilt as a print-style figure and the document
is now widened to whatever the type actually measures.

**The colour key was a real hole.** A donut's slices are an SVG and its key is an
HTML list beside them, so the key was simply absent from every exported donut.
`components/Charts.tsx` now declares it with `data-legend` / `data-key` /
`data-fill` / `data-value` so restyling the list cannot silently empty the legend
in the file.

**`lib/qr.ts`** gained level H, `look: 'soft'` and a `finder` split. The eye
radius is measured, not chosen: `√2·(rr − 0.5) ≤ rr` caps it near 1.71, and the
first cut at 2 rendered four modules per eye that the encoder calls dark as
light. Found by sampling Chrome's own rendering and hashing it against
`encode()`.

**`app/[lang]/r/[id]/print/PrintButton.tsx`** Chrome stamps the page URL into the
footer of every printed sheet, so an evidence document went out footed with
`/r/<id>/print`. `replaceState` puts the record's address there for the duration
of the print and back afterwards.

### `654cf32` A page saying who runs this, and a question instead of a contact link

**`app/[lang]/team/page.tsx`**, **`components/ThreadMark.tsx`**,
**`components/Ask.tsx`**, **`lib/contact.ts`**, `app/sitemap.ts`, footer, i18n.

The mark is three nodes and the threads between them, which are the only three
parties this ledger has. SVG geometry plus one CSS keyframe on
`stroke-dashoffset`, about a kilobyte, no library and no JavaScript, and it stops
on the finished picture under `prefers-reduced-motion`.

The address is never labelled contact or email: the label is a question and
`somossha@somossha.me` is the answer.

### `7c479d3` The team page argues from safety, not from risk

Every sentence on it led with what could go wrong. A page about being anonymous
that reads as a page about danger recruits nobody. Rewritten to **nobody is at
risk**, **anonymous and still controlled**, **supported by citizens for
citizens**, with the middle section listing the actual mechanisms.

The footer creed's note went back to the roads-allocations-allowances-votes line
and gained a new lead: **হিসাব চাইতে কারও অনুমতি লাগে না।** The question lost its
second line, because "a person answers these" is a promise every support page in
the world makes.

### `ee7adca` The colophon becomes an entry, and the archive of pulled reports gets a reader

**`scripts/flags.mjs`: `npm run flags -- --pulled [-- --kind <id>]`**

Nothing in this codebase has ever deleted a report. What was missing was a way to
**read** the archive: `/flagged` deliberately omits the subject and narrative,
which is correct and makes it useless for cross-matching. This groups every
hidden report by kind, because five reports about one office all pulled on
`false_claim` inside a week is the signature of an office organising its own
takedowns and is invisible unless they can be read side by side.

Per report it prints which reason tripped it and when (the `created_at` of the
flag that actually crossed the threshold, replayed in order), what is still held
with it, and the exact `--dismiss` commands. A hidden report with nothing
counting against it says so in those words, because that one did not come down
through the breaker.

Exercised against the live database on both the empty path and, through a
temporary copy pointed at `documented`, the full listing path. No data touched.

### `c4a29e2` The first nav item names the thing, not the idea

`হিসাব` to **অভিযোগ** / Complaints. The first item in a nav is where a visitor
decides whether the site is for them.

### `5a9ed2c` The escalation chain stops breaking mid-arrow, and the credit comes off

The chain put its separator **before** each step, so a wrap started line two with
a stray `›` in the margin. It trails its chip now. The actions rail moved from
`lg:top-8` to `lg:top-24`, since a sticky ~60px header was covering its first
action. The email footer wordmark took the brand split. The og cards' eyebrow was
recoloured by recovering each pixel's antialiasing coverage and re-compositing in
black, so the letterforms keep their edges.

### `ea62d7d` The language rule in email carries its label in the middle

Three cells, two 50% rules and the label between them, `vertical-align: middle`
on all three so Outlook's Word engine agrees. Label in brand orange.

### `72ffa51` The sheet carries its own margin, and the notice says who is speaking

**The PDF margin bug was real.** Chrome's print dialog overrides an author
`@page` margin whenever the reader picks one, so at "Margins: None" the 15mm rule
evaporated and the document printed to the paper's edge. `.doc-page` holds 14mm
of its own in print; `@page` drops to 10mm and still earns its keep on
continuation pages.

The office notice now says, in its second line and in both languages and in the
plain-text alternative, that it is **one complaint from a single citizen about
one office**. An office that gets an unexpected letter about itself from a
website reads it as the opening of a campaign.

### `f6c1dd3` The QR loses its letter and moves the black to where a scanner looks

The স came out and the 7x7 clearing with it, so the code drops back to level M:
29 modules instead of 33, about a tenth of a millimetre more module on paper. The
eyes are two colours now, brand ring and pure black core, which puts the deepest
contrast at the three points a scanner fixes on first while letting the ring
carry the brand.

`qr-verify` now tests the printed palette rather than a black stand-in, and
asserts the SVG reaches the file with **two** eye colours: a `finderCore` that
silently fell back to the ring would decode, pass every other test, and ship a
code with no black on it.

### `b7a231e` Light, dark, or whatever the phone says

**`components/ThemeSwitch.tsx`**, `app/globals.css`, `app/[lang]/layout.tsx`,
`components/SiteFooter.tsx`, `components/Charts.tsx`,
`components/TransparencyGrid.tsx`, `components/ThreadMark.tsx`, i18n.

The full reasoning is in `ARCHITECTURE.md` under "Light, dark, or the device".
The short version: it is the fourteen tokens and nothing else, there is no
`dark:` variant anywhere, system is the absence of an attribute so the theme
works with JavaScript off, chart ink is set twice on purpose so exports stay
light, and the print block resets every token so nobody hands an office a sheet
of black toner.

### `501ab0b` The exported figure gets a colophon foot and a right-hand key

Key right-aligned at 10px so the counts stack into one column. Foot is a
colophon: date at the left margin, wordmark at the right.

**The wordmark left the chart**, and this is the one trade in the session worth
re-examining. It lived inside the SVG, hidden on screen and revealed for the
export, specifically so it survived a crop. `Watermark` and the `[data-mark]`
reveal are deleted. Crop an exported figure down to the ring alone and it is now
unattributed, where before it was not. One line to put back if that matters more
than the composition.

## Earlier sessions

### Sessions 17 and 18 (2026-08-29)

### Session 18: the breaker got an off switch, and the site got indexed

**`scripts/flags.mjs` / `npm run flags`** The circuit breaker could pull a report
and nothing could put it back. `flags.upheld` has existed since 0010 and
`apply_flags` has always counted `coalesce(f.upheld, true)`, so the reversal
mechanism was there from the start and there was simply no way to write to it.
The only lever over a published complaint was volume, and `names_person` trips at
two: two browsers could pull a report about the office they work for, permanently.

A script and not a page, for a reason stronger than the one behind `npm run
export`. This decides whether a published accusation against a named public
office stays visible; a web console needs a login, and a login can be phished or
subpoenaed.

**Verified against the live database, not reasoned about.** One `names_person`
flag left the report published, a second hid it, dismissing one restored it, and
deleting both left `c861c4` exactly as found. Then the console's own commands:
listing, `--dismiss`, `--uphold`, `--report`. Every test row was removed; the
`flags` table is back to zero.

That test found a real bug: the tool printed "that dismissal brought the report
back into public view" after **every** dismissal, including ones on reports that
were never hidden. It reads the state before the trigger fires now and compares.

**Indexing** `noindex, nofollow` came off the layout and became per route.
`app/robots.ts` and `app/sitemap.ts` are new. What stays closed: `/reply/[token]`
above all, because those URLs are bearer credentials and a sitemap exists to hand
URLs to strangers; then `/data`, `/track`, and the print duplicates. Each carries
its own `noindex` meta as well as the disallow, because robots.txt stops a crawl
and does not stop an index entry arriving from an external link.

`/track` needed a `layout.tsx` to carry that metadata, since the page is a client
component and cannot export any.

### Session 17: the right of reply, in five pieces

**`supabase/migrations/0019_right_of_reply.sql`** Five public columns on
`reports` (notice sent, deadline, answered, the answer, the designation that
signed), explicitly granted to anon because 0003 replaced the table-wide grant
with a column list and anything unlisted is invisible. `reply_tokens` for the
bearer credential, with **no grant and no policy at all**: it could have been an
ungranted column, but that leaves a secret one forgotten name in a future
`grant select (...)` away from being public.

Also fixes a pre-existing bug found while writing it: `apply_flags` restored a
hidden report to `documented` unconditionally, so a withdrawn flag would have
erased `replied` while the office's answer sat in the column. It now restores to
`replied` where `replied_at` is set.

**`app/[lang]/reply/[token]`** No account and no login. An office is not a user:
the person who answers is whichever officer the letter reached, they answer once,
and asking a UNO to create a password on a citizens' ledger is asking them not to
answer at all. A 256-bit token mailed to the office's published address, stored
only as SHA-256. Burned before the reply is written, with `.is('used_at', null)`
making it a compare-and-set so a double click cannot publish twice.

**`scripts/notice.mjs` / `npm run notice`** The operator sends it, deliberately,
having read the report. Same reasoning as `npm run export`: no admin login on this
site, and sending a letter to a government office over the site's name is not a
thing a button should do. `reply_requested_at` is written **last**, only after the
mail actually left, because that column is the denominator of a public score.

**The scoring fix** `repliesRequested` counts notices sent, in both places it was
wrong (`lib/model/places.ts` and `app/[lang]/offices/page.tsx`). `medianReplyDays`
is a real median now instead of a hardcoded null. An office nobody wrote to is
**unmeasured**, and drops out of the domain, rather than scoring zero.

Also: the `reply_speed` note was the Bangla string `'জবাব আসেনি'` in a field that
is one string shown on both sites, so it would have printed unchanged on `/en`.

**`lib/email/templates.ts`** The notice told the office "Replying to this message
is enough; your response will be recorded". There is no inbound mail parsing and
there never was, so that was false. It now carries the one-time link.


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

`main == origin/main == production` at **`501ab0b`**. Working tree clean, nothing
untracked, nothing staged. Database unchanged at `0019`.

Local gates, all green as of the end of the session:

```
tsc --noEmit            clean
npm run lint            clean except one pre-existing unused-var warning
                        in scripts/alias-fix.mjs (TOP_N)
npm run verify          i18n clean, key-guard clean, 9 QR cases,
                        300/300 id sweep, styled QR ok at both EC levels,
                        module centres match the matrix
next build              compiles, 2 new static pages (/bn/team, /en/team)
```

Live verification, run against `https://somossha.me` after the last deploy:

```
every route 200         / /en /explore /transparency /offices /petition
                        /served /team /en/team /report /track /privacy
                        /flagged /suggest /r/c861c4 /r/c861c4/print
                        /robots.txt /sitemap.xml
colophon                "Set in New York City" and নিউ ইয়র্ক সিটিতে বানানো present
theme                   no-flash script present, three switch labels present
QR                      4 brand fills (body + 3 rings), 3 black cores,
                        no emblem <text>, viewBox 0 0 33 33
PDF margin              .doc-page present on both print documents
team page               zero occurrences of "pliho"
notice                  "A reply was requested" returns 0
og cards                SOMOSSHA 1547 dark px / 0 orange; .ME 421 orange / 0 dark
data-mark               0 (Watermark fully removed)
```

**What works.** Everything listed in README's current-state table. The theme,
`/team`, the ask block, the pulled-report archive, the two-tone QR, the print
margin and the colophon figure export are all live and all exercised on
production rather than only locally.

**What is broken.** Nothing known.

**What is half-finished.** Nothing structurally. Three loose ends, all cosmetic
or carried:

- `/data/districts.csv` still cites itself as পুরো তালিকা.
- **One** em dash remains, `components/TransparencyGrid.tsx:363`, a placeholder
  glyph for an unmeasured cell rather than prose. The `Dropdown.tsx` one is gone:
  `noMatchLabel` now falls back to `strings(lang).grid.noMatch`, so a dropdown
  with no matches shows a real string. Session 18's note about a bare dash there
  is out of date.
- Level H in `lib/qr.ts` has no caller. Deliberate, documented, and the verifier
  round-trips it, so it is not dead weight; just know it is unused.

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

**The theme is the tokens, and system is the absence of an attribute.** No
`dark:` variant anywhere in the tree. The palette is written twice because CSS
cannot share a declaration block across a media-query boundary, and resolving
"system" in JavaScript would be simpler and would take the theme away from
readers with JavaScript off. Do not "simplify" this without re-reading the
reasoning in `ARCHITECTURE.md`.

**A figure exports light whatever the page is.** Screen theming for charts is CSS
classes; the literal `fill` / `stroke` attributes stay light because they are
what gets serialised into somebody else's white-page document.

**Paper is always light.** The print block resets all fourteen tokens.

**The QR's black lives in the eye CORES, not the whole eye.** The 1:1:3:1:1 run
only needs ring and core to binarise dark, and `#b32b00` flattens to 38% grey,
so the ring can carry the brand while the deepest contrast sits where a scanner
looks first. The eye radius is 1 and that number is measured: see
`ARCHITECTURE.md`. Do not raise it.

**Pulled is not deleted.** No migration contains a delete against `reports`.
`npm run flags -- --pulled` is the archive and it groups by kind because that is
what cross-matching reads along.

**The printed sheet carries its own margin.** `@page` alone is not enough,
because Chrome's dialog overrides it.

**The address is a question, not a contact link.** "Contact" and "Email us" are
furniture and get skipped. The label is the question; the address is the answer.

**`/team` argues from safety, not risk.** A page about being anonymous that reads
as a page about danger recruits nobody. It lists jobs, never posts.

**No build credit on the site.** Removed on request, and it also closes the
exposure of tying this domain to a registered company.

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

### The clipboard write in `ChartCite` freezes the renderer under CDP

New shape of an old problem. Clicking the **image download** button and then
reading the captured blob back in the SAME `javascript_tool` call times out after
45 seconds, every time. Two separate calls work: click in one, read in the next.
The download itself is fine; it is the round trip that hangs.

Two working ways to inspect an exported PNG:

1. Let it download and `Read` the file from `~/Downloads`. This is the reliable
   one. **Delete the file afterwards** so it does not accumulate.
2. Swap the page for the blob: `document.documentElement.innerHTML = '<body
   ...><img src="' + URL.createObjectURL(window.__png) + '">'` then screenshot.
   This survived where `getImageData` did not.

Also: `URL.createObjectURL` must be shimmed as
`(b) => { if (b instanceof Blob) window.__png = b; return real(b) }`. Without the
`instanceof` guard the shim swallows `MediaSource` arguments and throws
`Overload resolution failed`.

### CDN scripts are blocked in the page, so jsQR cannot be loaded client-side

`cdnjs.cloudflare.com` is refused by the site's own CSP, so decoding a QR inside
the page is not possible. What worked instead: sample the **module centres** of
the browser-rendered SVG, hash the bit string, and compare that hash to the same
walk over `encode()`'s matrix in Node. That is a stronger test than decoding
anyway, because a decoder's error correction hides exactly the fixed-pattern bugs
we were hunting.

A local HTTP receiver on port 3999 to POST the bitmap out of the page **does not
work**: `fetch` to localhost from an https page is blocked, and `sendBeacon`
returns `true` while delivering nothing. Do not spend time on it again.

### `file://` cannot be navigated by the browser tool

To preview a rendered email, write the HTML to the scratchpad and serve it:
`python3 -m http.server 4321` in that directory, then navigate to
`http://localhost:4321/notice.html`. Kill the server afterwards.

### The dev server must be running before the browser tool is pointed at it

Obvious in hindsight, but two screenshots this session were taken against a
Supabase tab that happened to be tab 1, which returned "legend: false" and looked
like a code bug. **Always `tabs_create_mcp` a fresh tab**, and check the tab
title in the result matches the site.

### `grep -F` is mandatory for the token strings in this repo

The machine's `grep` is `ugrep`, which parses `--color-paper:#0f0f10` as a
malformed long option. Every CSS-token check needs `grep -o -F`.

### Screenshot coordinates drift from the viewport

The screenshot is scaled relative to the real viewport, so a coordinate read off
one image can miss by 80px. Get the real rectangle with
`getBoundingClientRect()` through `javascript_tool` and zoom to that instead of
eyeballing it.

### Still true from earlier sessions

**Only clipboard *reads* prompt and freeze the renderer.** `clipboard-write` is
granted on this origin; `readText()` sits at `prompt` and blocks. Never call it.

**The shell's `VERCEL_TOKEN` is 4eye.me's** and returns `forbidden`, which reads
like an expired token and is not. The right one is in
`~/.somossha/credentials.env`.

**The first curl after starting a server fails on any host.** Retry.

**`/bn/*` 308-redirects to `/*`.**

## Next steps, in priority order

Nothing in this list blocks anything else, which is the first time that has been
true. The site is in a state where it can be shown to a government agency.

1. **Split the Cloudflare account** (3b). The only item that gets worse with
   time, and the site has just been handed to search engines.
2. **Google Search Console** (3c). The one indexing route that cannot be
   automated.
3. **Print `/r/c861c4/print` and scan the QR with a real phone.** The only
   unproven thing in the design work, on a document meant to be handed across a
   desk. Two minutes with a printer.
4. **Decide on "Set in New York City"** (waiting-on-you 3). One string pair.
5. **Set `SOMOSSHA_EXPORT_KEY` in Vercel.** The keyed route has never served
   production traffic.
6. **Talk to the agency.** No known false claim remains on the site. Expect the
   first question to be "how many complaints do you have", and the honest answer
   is one; the front page already says so in its own words.
7. **Decide about analytics.** There is none, so marketing would be blind. It
   also cuts against the privacy posture, which makes self-hosted the only
   version worth having. A real decision, not an oversight.
5. **Decide `--contacts`** on `npm run export`.
6. **Sign the petition on production**, then **upload a PDF**, which unblocks
   the watermark proof on the live runtime.
7. **Give `/data/districts.csv` its own citation title**, and give
   `Dropdown.tsx` a real `noMatchLabel` default.
8. **Apply the search `rank()` fix, or decide not to.** 3.9 points, zero
   regressions. The 9 aliases are a separate and more sceptical decision.
9. **Run `doc-extract.mjs` against a real government PDF.**
10. **Rotate the Gemini key**, at your timing.

## Gotchas worth not rediscovering

New this session:

- **Next 16 STREAMS metadata.** Appended to `<body>` for JS-capable clients,
  blocking in `<head>` only for HTML-limited bots. `curl | grep '<title>'` shows
  the layout's title and looks identical to `generateMetadata` being ignored.
  Verify with `-A facebookexternalhit`.
- **Check `lsof -ti:3000` before trusting any local result.** Three stale
  `next start` processes served an old build and sent me chasing a framework bug
  that did not exist.
- **`cache: 'no-store'` on a fetch opts the whole route out of ISR**, which
  silently kills every `export const revalidate` in the tree.
- **Segment `revalidate = 0` does NOT override a positive fetch revalidate.**
  Only `force-dynamic` forces `no-store` on every fetch. So a page declaring 0
  for citation accuracy is not protected from a default set in a shared helper.
- **A client component cannot export `generateMetadata`.** It needs a
  `layout.tsx`, which is why `/report`, `/served` and `/suggest` have one.
- **IndexNow answers 200 and silently discards** a submission whose key file
  does not resolve. Verify the key URL first; `npm run submit` does.
- **Google retired sitemap pings in 2023.** Search Console is the only route.

- **Clicking an export button and reading its blob in ONE CDP call times out.**
  Split it across two calls, or read the downloaded file from `~/Downloads`.
- **A `URL.createObjectURL` shim needs an `instanceof Blob` guard**, or it throws
  `Overload resolution failed` on `MediaSource`.
- **CDN scripts are CSP-blocked in the page.** No client-side jsQR. Sample module
  centres and hash instead.
- **`fetch` and `sendBeacon` to `localhost:PORT` from an https page deliver
  nothing.** `sendBeacon` even returns `true`.
- **`file://` cannot be navigated by the browser tool.** Serve the scratchpad
  over `python3 -m http.server`.
- **This machine's `grep` is `ugrep`** and reads `--color-paper:#fff` as a long
  option. Use `grep -F`.
- **`fillText`'s `maxWidth` condenses, it does not wrap.** Measure and widen the
  canvas instead.
- **`CREATE OR REPLACE VIEW` and Chrome's print dialog have the same shape of
  trap:** an author declaration that a later actor silently overrides. `@page`
  margin is overridden by the reader's dialog choice; give the document its own.
- **`react-hooks/set-state-in-effect` also blocks the obvious localStorage read.**
  `useSyncExternalStore` with a server snapshot is the sanctioned shape, and it
  gets cross-tab sync free via the `storage` event.
- **Bangla has no upper case**, so `uppercase` plus `tracking-*` on a Bangla
  label prises conjuncts apart. Gate both on `lang === 'en'`.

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
  `grep -rn '—' app lib components` before committing. Session 19 shipped none;
  the same two pre-existing placeholder glyphs remain, listed under Current
  state.
- Bengali is the source language; English is its own copy, never a translation.
  `npm run verify` fails if an English value contains Bangla.
- Bangla says **অভিযোগ**, never রিপোর্ট. English says **complaint**, never report.
- Comments explain *why*, and name the alternative that was rejected.
- Published content names a role and an office, never a person.
- Green, red and blue stay out of the charts. All three are party palettes.

---

## Session 19b: caching, SEO, and the tracker

Four more commits after the handoff above was first written.

**`ebe1eaf` / `b890fa7`** the per-session tracker. See `SESSIONS.md` and the
"Closing a session" section below. The thing worth knowing: commit-interval
arithmetic cannot measure this repo, because it commits in batches, and put six
real sessions at 0.0 hours. Transcripts are the only honest source.

**`5441998`** caching plus per-page metadata. Both were silent failures:

- `cache: 'no-store'` in `lib/rest.ts` opted every route out of ISR, so fourteen
  `revalidate = 60` declarations were dead and the front page made seven Supabase
  round trips per visitor. Now opt-in, aggregates only, and `/explore`,
  `/offices`, `/flagged`, `/privacy` prerender. TTFB 0.5-7.6s to 0.11s, and
  `x-vercel-cache` reads HIT.
- Every complaint and petition shared the site's generic title, so 110 pages had
  one identity and none could rank. Now subject plus office and district, with
  the narrative as the description.

**`494e53f`** `npm run submit`, IndexNow. 110 URLs accepted.

**The trap that cost the most time, written down properly in ARCHITECTURE:** Next
16 streams metadata, appending it to `<body>` for JS-capable clients and blocking
in `<head>` only for HTML-limited bots. `curl | grep '<title>'` therefore shows
the layout's title and looks exactly like `generateMetadata` being ignored. It
also cost three probe builds because **three stale `next start` processes** were
serving an old build on port 3000. Check `lsof -ti:3000` before believing a local
result.

---

## Closing a session

Standing instruction, from session 19 onward: **every session ends by updating
the per-session ledger.** The numbers are tracked per session on purpose, so a
session that skips this loses a row.

```bash
git tag session-N              # on the last commit of the session
npm run stats -- --write       # regenerates SESSIONS.md
git add SESSIONS.md && git commit && git push origin main --tags
```

`npm run stats -- --this` prints just the session in progress, which is the quick
answer to "how long has this taken". The table needs no tag to be correct, since
commits are attributed by timestamp; the tag exists because transcripts live in
`~/.claude/` outside the repository and can be pruned, and a committed
`SESSIONS.md` outlives them.

---

## Credentials and deploy

| What | Where |
|---|---|
| `VERCEL_TOKEN` | `~/.somossha/credentials.env`. **Not** the `$VERCEL_TOKEN` in your shell, which is 4eye.me's |
| Supabase DB password | `~/.somossha/supabase_db_pass` |
| App secrets | `.env.local`, gitignored, documented in `.env.local.example` |
| `SOMOSSHA_EXPORT_KEY` | still unset everywhere; `/data` is shut until you set it |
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
`0019`):

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```
