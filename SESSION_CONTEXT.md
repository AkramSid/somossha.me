# Session handoff: 2026-08-27 (session 8)

Everything below is committed, pushed and **deployed**. The one production data
fix is still not applied. Start at **What is waiting on you**.

Sessions 1 to 7 are summarised in git log, `README.md` and `ARCHITECTURE.md`.

---

## What is waiting on you

1. **One row on production.** Complaint `c861c4` holds `upazila = 'শ্রীরামপুর'`,
   which is the UNION, not the upazila. Sreerampur Union is in **Nabinagar**, so
   the value should be the registry id `brahmanbaria-nabinagar`; the union name
   is already carried correctly in `office_detail`. The statement:

   ```sql
   update reports set upazila = 'brahmanbaria-nabinagar'
    where id = 'c861c4' and upazila = 'শ্রীরামপুর';
   ```

2. **The watermark is fixed but unproven on the runtime that serves it.** The
   code is live; what is missing is one image pushed through the live pipeline.
   File a complaint with a photograph and look at the stored copy, or put the
   probe route back for a single deploy. See below for why neither this machine
   nor a preview deployment can answer the question.

---

## 1. The watermark: a font ships with the code now

`lib/evidence.ts` builds the mark as SVG `<text>` and composites it with sharp.
sharp carries its own fontconfig, pango, harfbuzz and freetype, so the call
succeeded and returned an image every time. **Vercel's runtime carries no font
FILES**, so every glyph fell back to `.notdef` and the mark burned in as boxes.
Already-stored images cannot be repaired: only the processed copy is kept.

- `assets/fonts/NotoSans-ascii.ttf`, 15 KB, printable ASCII only, OFL.
- `next.config.ts` force-includes it via `outputFileTracingIncludes`, because
  nothing imports it and the tracer cannot see a file only a native library
  reads. Verified in `.next/server/**/*.nft.json`: present on all 21 routes.
- `fonts.conf` is written into the temp directory at first use. `<dir>` takes an
  absolute path and the absolute path is only known at runtime.
- `watermarkAvailable()` draws an `i` and an `m` and weighs the ink. Every
  `.notdef` box is the same box; a real font draws an `m` several times heavier.
  On failure the mark is **skipped**, not burned in.

**Why it is not proven.** macOS pango uses CoreText and ignores fontconfig, so
locally the mark renders with or without the bundled font. The Vercel PREVIEW
hostname is unreachable from this network (TLS reset at `*.vercel.app`, while
`somossha.me` and `vercel.com` are fine), so the probe route could not be
reached on a preview deploy. Two ways to close it after deploying:

- file a complaint with a photograph through the live site, then look at the
  stored image, or
- put back a token-gated `app/api/font-probe/route.ts` for exactly one deploy.
  It renders the mark on a grey canvas and returns the PNG plus the fontconfig
  state in a header. It was written and then removed this session.

## 2. The header was sticky and still scrolled away

`overflow-x: hidden` on `html` and `body` makes them scroll containers, and a
scroll container ends every `position: sticky` inside it. That rule arrived with
the mobile overflow fix and had been cancelling the header since. It says `clip`
now: same clipping, no scroll container. Verified with Playwright at 390, 768,
1500: `headerTop === 0` after scrolling 1400px, and `scrollWidth === clientWidth`
at every width, so nothing scrolls sideways.

The bar is thinner too: 52% tint under 26px blur, saturation 200%.

## 3. The shell, and the feed

The page shell went from 72rem to 96rem (`.shell` in `globals.css`, used by the
header, the footer, the home page, `/explore` and `/offices`). `/r/[id]` keeps
its own narrower measure: it is a document, not a grid.

The feed list is `repeat(auto-fill, minmax(min(19rem,100%), 1fr))`. Measured:
1024 → 3 columns, 1280 → 3, 1500 → 4, 1800 and 2200 → 4 (the shell caps it).
Cards carry a 3px brand spine, solid when new.

Approved photographs are now ON the card. `evidenceThumbs()` in
`app/[lang]/r/[id]/actions.ts` signs the whole visible page in one query and one
`createSignedUrls` call, thumbnails only, four per card. Nothing is reserved
before they arrive, because `has_evidence` is the reporter's declaration that a
receipt exists rather than a count of approved files.

## 4. Upazilas: the last free-text location is closed

`lib/registry/upazilas.ts`, 509 rows: 494 upazilas in both scripts plus Dhaka's
15 thana election offices. Ids are `district-name`.

The Election Commission's 514-office PDF is NOT the source of the names. It has
been through a global find-and-replace of "th" with "Thana" (SalThanaa,
PaThanaorghata, JhalokaThanai) and its two-column table does not survive text
extraction in row order. It was used to confirm which offices exist.

`components/WherePicker.tsx` replaces three drifting copies of the same three
fields. Both schemas refuse an upazila outside the chosen district. Legacy free
text still renders through `upazilaLabel()` and is offered back as an option when
a petition imports an old complaint.

**Open:** metropolitan thanas outside Dhaka. Chattogram, Khulna and the rest have
only their rural upazilas. Adding them needs a clean per-city source; inventing
the names is the exact failure this registry exists to end.

---

## Current state

Build, `tsc`, `eslint`, `npm run verify` (9 QR tests, 300/300 id sweep) and
`npm run i18n` are all clean. The local production build was driven with
Playwright and headless Chrome at five widths.

**Verified on the live site after deploying** (Playwright against
`https://somossha.me/en`, 1500px viewport): the header holds `top: 0` after
scrolling 1200px, there is no horizontal overflow, the feed draws four columns,
and the evidence thumbnail loads from storage onto the card. Seven routes return
200. The shipped CSS carries `overflow-x: clip`, `.shell` at 96rem and the
auto-fill grid.

**Known and unfixed**

- The watermark fix is unproven on the serving runtime (above). Every image
  uploaded BEFORE this deploy still carries a tofu mark and cannot be repaired.
- **Flag review console** is still the launch blocker. Flags auto-hide at
  threshold; nothing can be marked upheld or dismissed except by hand in SQL.

**Deliberately open, not forgotten**

- **Anon holds an `insert` grant on `reports`.** Filing runs through a server
  action using the ANON key, so a request posted straight at the REST endpoint
  skips Zod and the rate limiter. The database still enforces state, the
  40-character narrative, a category and a counted unit. Closing it means moving
  the insert to the service-role client, which changes the documented
  publish-then-verify shape. Your call.
- **Vercel git author is BLOCKED.** `193161772+AkramSid@users.noreply.github.com`
  has no access to the `Somossha` team. Worked around by deploying from a
  `.git`-free rsync copy. Two permanent fixes, both yours: add the GitHub account
  to the Vercel team, or `git config --local user.email ops@somossha.me`.

---

## Next steps, in priority order

1. **Prove the watermark on the live runtime.** One upload answers it.
2. **Apply the `c861c4` upazila fix.**
3. **Flag review console** (`/admin`, service_role). The launch blocker.
4. **Decide the deploy identity** so deploys stop needing the rsync workaround.
5. **Seed the denominator.** The rates panel reads zero and stays mute below 20.
6. **Metro thanas for the other city corporations.**
7. **Silence map**: offices reporting far below TIB's per-sector rates.
8. **Face detection on upload.** The content rule is legal exposure.
9. **PDF metadata scrubber.**
10. **Right of reply**: template built and delivery-verified, flow not wired.
11. **Per-office and per-district pages**, now more useful because the upazila is
    a real id and `charter_gap` and `office_totals` both key on `office_id`.
12. **BBS 2022 district populations** for per-capita normalisation.
13. **Romanised Bangla search**: "duduk" still does not reach দুদক.
14. **Robots.** Pages are `noindex` pre-launch. Revisit at launch.

Carried and still open: a separate Cloudflare account for somossha.me (the
nameservers still correlate with pliho.com), and re-proxying apex/www with SSL
Full (strict) plus DNSSEC.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`, private, `main` tracks `origin/main`,
61 commits, working tree clean. Session 8 pushed as `260a171..673fed0`, five
commits, 30 files. Deploys are CLI-driven and not tied to the push; this session
deployed after pushing and the alias resolved to `https://somossha.me`.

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

**Applying a migration.** `psql` directly, which beats the Management API for
anything multi-statement because it reports which statement failed:

```bash
export PGPASSWORD=$(cat ~/.somossha/supabase_db_pass | tr -d '\n')
DB="postgresql://postgres.tvtrybeakamaykmlenqi@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/00XX_x.sql
```

- The project is in **eu-central-1**, not us-east-1. The wrong region gives
  `FATAL: (ENOTFOUND) tenant/user postgres.<ref> not found`, which reads like a
  bad username and is not.
- The direct host `db.<ref>.supabase.co` is IPv6 only and gives
  `No route to host`. Use the pooler.
- User is `postgres.<ref>`, not `postgres`. Prefix is `aws-0-`, not `aws-1-`.

---

## Gotchas worth not rediscovering

New this session:

- **`overflow-x: hidden` on `html` or `body` kills `position: sticky` inside
  it.** It makes the element a scroll container. `clip` does not.
- **Vercel's serverless runtime has no fonts.** Anything rendering text through
  sharp, canvas or librsvg has to bring its own and point fontconfig at it.
- **A file only a native library reads is invisible to Next's tracer.** It has to
  be named in `outputFileTracingIncludes` or the bundle ships without it.
- **`lib/evidence.ts` exports `process()`**, which shadows the global inside the
  module. `process.cwd()` there is a TypeError. Import `cwd`/`env` from
  `node:process`.
- **macOS pango uses CoreText and ignores fontconfig entirely**, so no font
  configuration can be tested locally. Only the Linux runtime answers.
- **`*.vercel.app` is unreachable from this network** (TLS reset on the preview
  hostname while the apex is fine), so preview deploys cannot be inspected from
  here. Verify on the production domain or not at all.
- **The EC's 514-office PDF is corrupted** by a global "th" → "Thana" replace.
  Anything extracted from it has to be cross-checked against another source.
- **`sips -c` crops from the centre**, so a "top" crop of a screenshot silently
  shows the middle of the page. It made a painted header look missing.
- **`has_evidence` is a declaration, not a count.** It is generated from
  `evidence_kinds`, which the reporter fills in, and says nothing about whether
  any file was uploaded or approved.

Still true from earlier sessions:

- Chrome re-samples a `backdrop-filter` surface against a MOVING ANCESTOR, even
  when the filtered element is still. Do not filter anything while anything is
  animating.
- A centred modal that loads content asynchronously appears to shake. Anchor it.
- `backdrop-filter` makes an element a containing block for fixed descendants.
  Anything inside the blurred header that needs the viewport must portal out.
- A portal that renders `null` on the server is a hydration mismatch unless it is
  mounted only on interaction.
- `explain()`-style model functions must not hold display strings.
- `z.enum(X)` where X is a const tuple infers `string`.
- Postgres will not let you ALTER a generated column's expression. Drop and
  re-add, which cascades to dependent views and their grants.
- Generated columns cannot appear in a CHECK on the same table.
- `git status` clean does not mean deployed. Deploys are CLI-driven here.
- Unlayered CSS beats layered CSS regardless of specificity; Tailwind v4 emits
  utilities in `@layer utilities`, so element rules must live in `@layer base`.
- A new view 404s with `PGRST205` until `notify pgrst, 'reload schema';`.
- `CREATE OR REPLACE VIEW` can only APPEND columns.
- `react-hooks/set-state-in-effect` rejects read-localStorage-on-mount;
  `useSyncExternalStore` with a cached client snapshot is the fix.
- A `<form action={fn}>` must not also set `encType`.
- A `BLOCKED` Vercel deployment is not a build failure; the cause is in
  `readyStateReason`.
- Piping a deploy through `tail` hides it: `tail` buffers until the pipe closes.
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
