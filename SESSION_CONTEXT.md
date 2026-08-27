# Session handoff: 2026-08-27

Everything below is committed and deployed. Start at **Next steps**.

Previous sessions (1–4: build-out, security, bilingual, moderation, mobile) are
summarised in git log and `ARCHITECTURE.md`. This file covers session 5 and the
state it left behind.

---

## Session 5 (2026-08-26 evening → 2026-08-27)

Seven commits, `c21d4e5..da3730d`. All deployed and verified live.

```
da3730d Brand: the title line names the purpose, not the owner
2a2f8c2 Home: stop the counter jumping, retitle the feed, close the footer gap
b4f28dd Brand: a real favicon, and a share card that is ours
924cb04 Report form: keep what was typed, and say what is wrong in Bangla
e752903 Home: a live feed, a report read in place, and a reordered page
7488cef Offices: type to search instead of scrolling 196 of them
1f86b10 Nav: one list behind the header, footer and mobile menu
```

### 1. One nav list (`1f86b10`)

**New: `lib/nav.ts`.** The header, the footer and the mobile dropdown each kept
their own copy of the nav, which is how দপ্তর ended up in the header and missing
from the mobile menu. All three read `navLinks(s)` now.

The mobile horizontal-scroll strip under the masthead is **gone**. Every link it
held is in the dropdown, so it was rendering the same five twice on one screen.

Descriptions moved into the dictionary (`nav.desc.*`) instead of inline ternaries.

### 2. Office search (`7488cef`)

**New: `components/OfficePicker.tsx`**, replacing the 196-option `<select>` on
both the report form and the petition form. Type to search, or scroll the same
grouped registry as before.

`searchOffices()` added to `lib/registry/offices.ts`. It finally reads the
`alias` field, which had existed unused since the registry was written; 31
offices carry aliases, so দুদক and ACC both reach the ACC.

Ranking detail worth not rediscovering: plain prefix matching answers "পুলিশ"
with পুলিশ সুপারের কার্যালয় and "ভূমি" with ভূমি মন্ত্রণালয়. Commonly reported
offices are promoted one tier and ties break toward `kind: 'counter'`, which puts
the thana and the union land office first. See ARCHITECTURE.md § Office search.

The chosen id still leaves in a hidden input under the same field name, so both
server actions read it unchanged.

### 3. Live feed + in-place report view (`e752903`)

**New: `components/LiveFeed.tsx`, `components/ReportPeek.tsx`,
`fetchRecentReports()` in `lib/db.ts`, `ago()` in `lib/format.ts`.**

Feed sits under the three ledgers. Newest reports, office, district, taka, and
how long ago. Clicking one opens it over the page in a glass overlay rather than
navigating away.

**Polled every 30s, not pushed. This is a privacy decision, see Decisions below.**

Same commit: coverage section ("কী কী রিপোর্ট করা যায়") moved **below** the two
charts, its paragraph no longer opens on the word ঘুষ, and the category kinds
wrap as chips on mobile instead of stacking one per line.

### 4. Report form fixes (`924cb04`)

Two faults, both reported from the live site.

**Raw Zod text on the page.** "Too small: expected array to have >=1 items" was
being shown to reporters. **New: `lib/model/report-errors.ts`.** The schema now
returns i18n keys, the form posts a hidden `lang`, and each issue maps to a
sentence in the reader's language. The refines had the mirror bug (hard-coded
Bangla shown to English readers) and were converted too.

**A rejected submit wiped the form.** Root cause confirmed in React's source:
`startHostTransition` in `react-dom` calls `requestFormReset` *before* running
the action, unconditionally, for any form whose `action` prop is a function. The
form now dispatches the same server action from `onSubmit` inside
`startTransition`, which never enters that path.

**Verified end to end against the database** (Chrome extension was not connected,
so this was done directly): anon insert with the exact payload the action builds
accepted, published immediately as `documented`, derived columns correct
(৩০০০ paid − ১০০০ fee = ২০০০ citizen loss), visible in `ranked_reports`,
readable as a full report, counters updated. Test row deleted with the service
key and confirmed gone. **The database is empty again.**

### 5. Favicon and share cards (`b4f28dd`)

`app/favicon.ico` was still **create-next-app's default Next.js icon**: every
tab showed somebody else's mark on this domain. Replaced with the brand cube at
six sizes (16–256), plus `apple-icon.png` (180) and `icon.png` (512).

`app/icon.svg` **deleted, not updated**: it drew the স with a system font stack,
so it rendered correctly here and as a tofu box on any machine without a Bangla
font, and browsers prefer SVG when offered.

**New: `public/og.png`, `public/og-en.png`** (1200×630, light, brand orange, the
real block wordmark) plus full `openGraph` and `twitter` metadata with
`metadataBase`. Also removed the create-next-app leftovers from `public/`,
`vercel.svg` included.

### 6. Polish (`2a2f8c2`, `da3730d`)

- `LiveCount` rendered nothing until its socket connected, then appeared and
  shoved the heading beside it, so the counter panel jumped on every refresh. The
  pill now holds its box from first paint and fades its contents in.
- Feed heading → সদ্য জমা পড়া রিপোর্ট / "Latest reports". The old one
  ("এইমাত্র যা এসেছে") contradicted the empty state under it.
- Footer margin `mt-24` → `mt-12`.
- Title line: `brand.aCitizensLedger` renamed to `brand.titleLine`, value changed
  from নাগরিকের হিসাব to **সরকারি দপ্তরের জবাবদিহি** / "Public offices, held to
  account". Used only in the tab title and the share-card alt text.

---

## Current state

**Works, verified live on somossha.me:**

- All 23 routes, both languages, build clean, `npm run verify` passes
- Live feed renders (empty state, since there are no reports)
- Report form: no `action` attribute, carries `name="lang"`, errors localised
- Office search on both forms
- `og:image`, `og:title`, `twitter:card` all served; `og.png` 200 as `image/png`
- `favicon.ico` 200 as `image/vnd.microsoft.icon`; `/vercel.svg` now 404
- Mobile: no duplicated nav strip

**The database is genuinely empty.** Counters read zero because nothing has been
filed, not because anything is held. The one test row from this session was
deleted and its absence confirmed.

**Not built** (unchanged from last session, in priority order below):
flag review console, face detection, PDF metadata scrub, right of reply,
per-office/per-district pages, BBS populations, AI trend notes, romanised Bangla
search.

**Known cosmetic limit:** at 16px the স in the favicon softens to a shape on the
orange cube. At 32px (what most displays actually use) it is clean. Fixable by
dropping the glyph from the two smallest ICO entries if it ever bothers you.

---

## Decisions: please don't relitigate

Carried forward from earlier sessions: three ledgers never summed;
publish-then-verify with asymmetric flag thresholds; `/flagged` omits subject and
narrative; public-funds figures need a stated basis; reporter email never
plaintext; column-level grants; browser-printed Bangla PDF; copy protection is
friction not a control; Bengali keeps the clean URLs; the logotype is solid and
static; <5 reviewed reports means no transparency score.

New this session:

1. **The live feed polls; Realtime is not used for report data.** Presence is
   memoryless and safe to push. `postgres_changes` on `reports` would put whole
   rows of that table on a socket held open by anonymous clients, and it carries
   `contact_sealed` and `contact_hash`. The published view is the access control,
   as everywhere else in `lib/db.ts`.
2. **The report form submits from `onSubmit`, not `action=`.** Reverting this
   silently deletes reporters' work on every validation failure. The tradeoff
   (no submission without JS) was already true: the category picker and evidence
   list are browser-built.
3. **Validation messages are i18n keys, never sentences in the schema.** The
   schema runs server-side with no idea which language is being read.
4. **Icons and share images are raster, committed, font-baked.** Anything that
   shapes Bangla at request time or on the viewer's machine eventually shows
   boxes where the brand should be. This is why `ImageResponse`/Satori was not
   used for OG images and why `icon.svg` was deleted.
5. **One nav list in `lib/nav.ts`.** Three copies is how দপ্তর went missing.
6. **The mobile dropdown is the whole mobile nav.** The scroll strip duplicated
   it. If nav discoverability becomes a complaint, the fix is a menu affordance
   on the button, not bringing the strip back.
7. **The title line names the purpose, not the owner.** সরকারি দপ্তরের জবাবদিহি.

---

## Waiting on you

**1. ~~The git remote~~ is done, with a caveat you should know about.**

Pushed to `git@github.com:AkramSid/somossha-web.git`, **private**, all 29
commits. The backup gap is closed.

The caveat: this is the **real-name account**, not the `ops@somossha.me` account
the earlier plan called for. You chose it knowingly after the linkage risk was
raised. What that means concretely:

- The repo is private, so the association is not publicly readable today.
- GitHub itself knows the association, and it becomes public the moment the repo
  is made public, forked publicly, or the account is compromised.
- **Making it public is a one-way door.** Public repos are indexed, mirrored and
  archived within hours; flipping back to private does not un-publish them.
- If you later stand up the `ops@` account, moving is clean while the repo is
  private and has no collaborators, issues or stars: create the new repo, `git
  remote set-url origin`, push, delete the old one. Do that before it ever goes
  public, not after.

**2. A separate Cloudflare account for `somossha.me`.**

`somossha.me` and `pliho.com` still resolve to the **same Cloudflare nameserver
pair** (`alberto` / `michelle`). Cloudflare assigns those per ACCOUNT, so the
pair is a public fingerprint: anyone can read them from WHOIS or `dig NS`, query
a reverse-NS dataset, and reach the real-name entity. WHOIS privacy is working
and is irrelevant to this. No code change compensates; moving the zone to a fresh
account yields a different pair.

**3. Cloudflare DNS.** Apex and `www` are still DNS-only. Re-proxy and set SSL to
Full (strict) in the same pass. DNSSEC is unsigned; worth enabling.

**4. Chrome extension is not connected**, so browser-driven verification was
unavailable this session (`tabs_context_mcp` returns "Browser extension is not
connected"). Screenshots were done with headless Chrome instead. If you want
interactive verification next session, reconnect it.

---

## Next steps, in priority order

1. **Flag review console** (`/admin`, service_role). Flags auto-hide at
   threshold, but nothing can be marked upheld or dismissed and nothing can be
   restored except by hand in SQL. Columns already exist (`flags.upheld`,
   `handled_at`).
2. **Face detection on upload.** The content rule is legal exposure; the
   `shows_face` flag (threshold 2) is only a backstop.
3. **PDF metadata scrubber** in the evidence pipeline.
4. **Right of reply**: the office notice template in `lib/email/templates.ts` is
   built and delivery-verified; the flow that sends it and appends the reply is
   not wired.
5. **Per-office and per-district pages**: registries and views already support
   them.
6. **BBS 2022 district populations** → per-capita normalisation on the scatter.
7. **Romanised Bangla search**: "duduk" still does not reach দুদক. Latin
   acronyms work through `alias`; a transliteration table is the missing piece,
   and `searchOffices()` is now the obvious place to put it.
8. **Robots.** Pages are still `noindex` pre-launch. Most chat apps fetch link
   previews regardless, but a crawler that honours robots for preview generation
   may skip the share card. Revisit at launch.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`: private, `main` tracks
`origin/main`. Push normally. See the caveat under **Waiting on you** about which
account this is and why moving it later gets harder once it is public.

Deploys are **not** wired to the push; Vercel is CLI-driven, see below.

## Credentials and deploy

All rotated. Installed in `.env.local`, `~/.somossha/credentials.env`, and Vercel
production. **Legacy Supabase JWTs are disabled** (verified 401). Seven variables,
documented in `.env.local.example`.

> **`SOMOSSHA_CONTACT_KEY` is unrecoverable.** Lose it and every sealed reporter
> address is permanently unreadable. That is the design.

**Deploying (this took real time to work out):**

```bash
set -a && . ~/.somossha/credentials.env && set +a   # VERCEL_TOKEN lives here
npx vercel --prod --scope somossha
```

The Vercel CLI is **not logged in** on this machine, `npx vercel whoami` returns
`Not authorized`. Without the token sourced first, the deploy fails with
**`The specified scope does not exist`**, which reads like a wrong `--scope`
argument and is not. `~/.somossha/credentials.env` holds `VERCEL_TOKEN` for this
project specifically; do not deploy this project with any other account's token.

A successful run prints `▲ Aliased  https://somossha.me`. If it prints
"Promote to production" in the next-steps block, check the alias line anyway:
it aliased correctly all three times this session.

---

## Gotchas worth not rediscovering

New this session:

- **React 19 resets uncontrolled forms on every action dispatch.**
  `startHostTransition` → `requestFormReset`, before the action runs, for any
  `<form action={fn}>`. Not conditional on success. Verified in
  `node_modules/react-dom/cjs/react-dom-client.development.js`.
- **Zod v4 issue codes** are `too_small` / `too_big` / `invalid_type` /
  `invalid_value` / `invalid_format` / `custom`. A refine surfaces as `custom`
  with its `message` intact, which is how i18n keys survive to
  `report-errors.ts`.
- **`git diff -U0` + `git apply --cached --unidiff-zero`** is how the shared
  files (`lib/i18n.ts`, `app/[lang]/report/page.tsx`) were split across commits
  without interactive staging. Hunk numbers shift after each commit, so re-list
  them between commits.
- **Chrome headless has a minimum window width of ~500px on macOS.** A
  `--window-size=390,…` screenshot renders a ~500px layout and crops it, which
  looks exactly like a horizontal-overflow bug and is not. Shoot at 500 and
  trust the media queries.
- **`sips -c H W --cropOffset Y X`** crops a tall screenshot to a region; useful
  for reviewing one section of a long page without reading a 3000px image.
- **A server component cannot pass `onClose` to a client component.** The
  throwaway preview route used to screenshot `ReportPeek` had to be
  `'use client'`.
- **Deleting a route leaves a stale entry in `.next/types/validator.ts`**, so
  `tsc --noEmit` fails until the next `next build`. Rebuild, then typecheck.
- **Vercel deploy: see the scope-not-existent note above.**

Still true from earlier sessions:

- `'use server'` modules may only export async functions; a constant object
  silently arrives empty on the client.
- A `security_invoker` view cannot read what its invoker cannot. `flag_counts`
  and `hidden_reports` are owner-run for that reason, and both omit the columns
  that would make that unsafe.
- `select=*` is denied for anon; name columns explicitly or it 401s.
- Supabase's new keys do not disable the old ones. Disable via
  `PUT /v1/projects/<ref>/api-keys/legacy?enabled=false`: a **query parameter**;
  a JSON body is ignored and returns a misleading error.
- Statement-level triggers have no `NEW`/`OLD`.
- `sb_secret_` in the client bundle is supabase-js's own format check, not a leak.
- QR format info is `(x, y)`, the matrix is `[row][col]`.
- `--virtual-time-budget` does not drive CSS animations; render end states directly.
- `qlmanage` forces a square canvas and flattens transparency to white; use
  `chrome --headless=new --screenshot`.
- Gmail strips inline SVG and blocks `data:` URIs, so email logos must be raster.
- `--include=*.ts` needs quoting in zsh.
- `~/Downloads` is blocked by macOS TCC for this process.
- Supabase Management API rejects Python `urllib`'s UA; use curl with a curl UA.
- Node's `--experimental-strip-types` cannot handle parameter properties;
  `scripts/ts-resolve.mjs` handles extensionless and `@/` imports for test scripts.
- Nested heredocs abort the whole zsh command at parse time.

---

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs.
- Bengali is the source language; English is written as its own copy, never a
  translation. `npm run verify` fails if an English value contains Bangla.
- Comments explain *why*, and name the alternative that was rejected.
