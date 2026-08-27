# Session handoff — 2026-08-26 (updated evening, final)

Everything below is committed and deployed. Start at **Next steps**.

## Session 2 (evening 2026-08-26)

**Banner copy fix.** The moderation banner used পতাকা (cloth-flag noun, reads oddly
for "report/flag an objection"). Changed to আপত্তি (objection) in the i18n
dictionary, the report model label, and the flag review copy. Committed `5018891`.

**Docs refresh.** README, ARCHITECTURE and this handoff brought up to date with the
publish-then-verify moderation model that replaced pre-publish review. Committed
`6bc4214`.

**Deployed.** `npx vercel --prod --scope somossha` — build clean, all 22 routes
prerendered, aliased to somossha.me. 27 seconds.

**Still true from session 1:** no git remote (local only), no flag review console,
no face detection, no PDF scrub, no right-of-reply flow.

## Session 3 (mobile responsiveness)

**Mobile overflow fix.** Root cause: no `overflow-x: hidden` on html/body. Any
element extending 1px past the viewport created a horizontal scrollbar on all
pages. Fixed in `app/globals.css`.

**Viewport export.** Added `export const viewport` to layout.tsx with
`device-width`, `initialScale: 1`, `maximumScale: 5` for controlled mobile
behavior.

**Header restructured for mobile.** Desktop nav (5 links) is hidden on small
screens; a horizontal-scroll nav strip appears below the header on mobile with
`.scrollbar-none` utility. No hamburger menu was added (that would change the
content); the scroll strip keeps all links accessible without wrapping into 4+
lines.

**Donut chart legend.** Removed `min-w-48` so the legend can shrink below 192px
on narrow screens without forcing overflow.

**Escalation path overflow.** Added `max-w-full truncate` to office-name pills
on report detail and petition detail pages, preventing long Bangla office names
from pushing the layout past the viewport.

**Committed** `2638637`, deployed to production.

## Session 4 (mobile dropdown)

**Creative dropdown under the report button.** New client component
`components/MobileReportMenu.tsx` — a slide-down 2×2 grid of quick actions,
visible only on mobile (`sm:hidden`). Desktop keeps the plain button.

Four items in the grid, each with an SVG icon, label, and one-line description:
- **হিসাব** (ledger) — সব হিসাব এক জায়গায়
- **তথ্যচিত্র** (explore) — তথ্যচিত্র ও প্যাটার্ন
- **আবেদন** (petitions) — কর্তৃপক্ষের কাছে আবেদন
- **রিপোর্ট খুঁজুন** (track) — রিপোর্টের অবস্থা খুঁজুন

Plus a "নতুন রিপোর্ট শুরু করুন" direct link at the bottom. Interaction:
- Tap the orange button → panel slides down with scale+fade animation
- Backdrop blur overlay, closes on outside click or Escape
- Arrow chevron rotates on open/close
- `useEffect` closes on `popstate` (navigation via next/link)

Layout.tsx updated: `MobileReportMenu` imported, desktop button gets
`hidden sm:inline-block`.

**Committed** `a176f2b`, deployed to production.

## What got done

The platform went from a narrow "citizen at a service counter" ledger to a
bilingual accountability platform covering the whole of public office, and then
its moderation model was replaced.

**Data model** (`lib/registry/`, `lib/model/`)
- 8 divisions, 64 districts, 12 city corporations, 190 offices in 8 branches,
  41 categories in 8 groups. Closed sets, all bilingual.
- The **escalation ladder**: who you go to when an office fails you.
- Three ledgers, log-weighted ranking, FMTI-style transparency index, statistical
  pattern detection.

**Features**
- Evidence upload (submission and on any published report): private bucket,
  per-request signed URLs, EXIF stripped, watermarked, SHA-256 published
- Corroboration (confirm / dispute), one per person per report
- Petitions: escalation ladder, thresholds, **inherited support** from a source
  report, filed আবেদনপত্র PDF with QR
- Statistical patterns on `/explore` (PMI + Poisson z)
- Live viewer count via Realtime presence (nothing stored)
- Branded bilingual email from two identities, delivery verified
- Two-step category picker (cut the report form from four screens)
- **Publish-then-verify moderation**: flags, asymmetric thresholds, automatic
  takedown, public `/flagged`
- **Copy discouragement** (`components/CopyGuard.tsx`)

**Bilingual**: Bengali at `/`, English at `/en`. 400+ strings, both prerendered.

**Brand**: solid-block logotype, motto wall that settles and separates, isometric
mark, favicon, `#ff3d00` palette.

## Current state

**Works.** Everything above, verified live. All routes 200 in both languages,
build clean, `npm run verify` passes, all 8 English pages scan free of Bangla.

**Mobile responsive.** Horizontal-scroll nav strip, overflow containment,
viewport export, and a creative 2×2 dropdown under the report button. All
deployed, all committed (`2638637`, `a176f2b`).

**The database is genuinely empty.** I purged leftover rows from an interrupted
test script; counters read zero because nothing has been filed, not because
anything is held.

**Not built**
- **Flag review console.** Flags auto-hide at threshold, but nobody can mark a
  flag `upheld` or dismissed. The columns exist (`flags.upheld`, `handled_at`);
  there is no UI. This is now the top gap.
- Face detection: the `shows_face` flag (threshold 2) is the backstop.
- PDF metadata scrub: sharp cannot rewrite PDFs; `names_person` is the backstop.
- Right of reply: `lib/email/templates.ts` has the office notice built and
  delivery-verified; the flow that sends it and appends the reply is not wired.
- AI trend notes: key configured, no surface. Deliberate, see decisions.

## Decisions — please don't relitigate

1. **The three ledgers are never summed** (`lib/model/ledger.ts`). If one headline
   number is ever wanted it is a *count of reports*.
2. **Publish-then-verify, not pre-publish review.** There is no reviewer; a queue
   nobody staffs guarantees the counter reads zero forever. The editorial-diligence
   defence moved to automated gates plus a flag circuit breaker.
3. **Flag thresholds are asymmetric.** `names_person` / `shows_face` at 2 (legal
   exposure, reversible takedown); `false_claim` at 5 **plus a written note**,
   because a low bar there is a delete button for reports about one's own office.
4. **`/flagged` omits subject and narrative.** Republishing the text of a report
   pulled for naming a person defeats the takedown on the page explaining it.
5. **Public-funds figures require a stated basis**; the ranking discounts an
   unsourced figure to zero.
6. **Reporter email is never plaintext.** `contact_sealed` is what makes lawful
   co-operation possible without holding a target list.
7. **Column-level grants**, because they fail closed for columns added later.
8. **The filing PDF is browser-printed and stays Bangla in both languages.**
9. **Copy protection is friction, not a control**, and is documented as such.
   Provenance (watermark, hash, QR) is the real protection.
10. **Bengali keeps the clean URLs**; English is prefixed via a middleware rewrite.
11. **The logotype is solid and static.** Outlined and animated versions both lose
    legibility at masthead size.
12. **An office with <5 reviewed reports gets no transparency score**, not a good one.

## Waiting on you

**1. A separate Cloudflare account for `somossha.me`. Highest priority.**

`somossha.me` and `pliho.com` resolve to the **same Cloudflare nameserver pair**
(`alberto` / `michelle`). Cloudflare assigns those per ACCOUNT, not per zone, so
the pair is a public fingerprint. Verified live this session.

WHOIS privacy is working correctly and is irrelevant here: anyone can read the
nameservers from WHOIS or `dig NS`, query a reverse-NS dataset for the same pair,
and reach the real-name entity. **No code change can compensate.** Moving the zone
to a fresh Cloudflare account yields a different pair.

**2. The git remote.** Still none. 19 commits are local only, so nothing is
backed up off this machine. Pushing to your existing GitHub account would recreate
exactly the linkage problem above; a fresh account registered with
`ops@somossha.me` is the consistent route. Account creation needs a password, so
it is yours to do.

**3. Cloudflare DNS**: apex and `www` are still DNS-only. Re-proxy and set SSL to
**Full (strict)** in the same pass. DNSSEC is unsigned; worth enabling.

## Next steps, in priority order

1. **Flag review console** (`/admin`, service_role). Mark a flag upheld or
   dismissed, restore a wrongly-pulled report, and see the queue. Auto-takedown
   works without it, but nothing can currently be *un*-done except by hand in SQL.
2. **Face detection on upload.** The content rule is legal exposure; the flag is
   only a backstop.
3. **PDF metadata scrubber** in the evidence pipeline.
4. **Right of reply** — the template is ready, the flow is not.
5. **Per-office and per-district pages** — registries and views already support them.
6. **BBS 2022 district populations** → per-capita normalisation on the scatter.
7. **AI trend notes**, once there is data worth explaining.
8. **Romanised Bangla search** — "duduk" does not reach দুদক. Latin acronyms work
   via the alias field.

## Credentials

All rotated. Installed in `.env.local`, `~/.somossha/credentials.env`, and Vercel
production. **Legacy Supabase JWTs are disabled** (verified 401).

Seven variables, documented in `.env.local.example`.

> **`SOMOSSHA_CONTACT_KEY` is unrecoverable.** Lose it and every sealed reporter
> address is permanently unreadable. That is the design.

## Gotchas worth not rediscovering

- **`'use server'` modules may only export async functions.** Exporting a constant
  object does not fail the build; it silently arrives empty on the client. This is
  why the suggest dropdown rendered with zero options.
- **A `security_invoker` view cannot read what its invoker cannot.** `flag_counts`
  aggregates `flagger_hash` (no anon column grant) and `hidden_reports` reads
  hidden rows (excluded by policy). Both failed silently — one 401'd, one returned
  an empty list forever. Owner-run views are correct when the view *is* the access
  control, and both omit the columns that would make that unsafe.
- **`select=*` is denied for the anon role.** Name columns explicitly; a `*` does
  not degrade, it 401s.
- **Supabase's new keys do not disable the old ones.** Disable via
  `PUT /v1/projects/<ref>/api-keys/legacy?enabled=false` — that is a **query
  parameter**; a JSON body is ignored and returns a misleading error. ~20s to propagate.
- **Statement-level triggers have no `NEW`/`OLD`.** The corroboration sync silently
  left every count at zero until it became `FOR EACH ROW`.
- **`sb_secret_` in the client bundle is NOT a leak.** It is supabase-js's own
  format check (`e.startsWith("sb_secret_")`). The live key appears zero times.
  Anyone re-running the bundle scan will hit this.
- **QR format info is `(x, y)`, the matrix is `[row][col]`.** Transposing yields
  perfect finder patterns nothing can decode.
- **`--virtual-time-budget` does not drive CSS animations.** To check an animated
  state, render the end states directly.
- **`qlmanage` forces a square canvas and flattens transparency to white**; it
  produced an invisible white-on-white logo. Use `chrome --headless=new --screenshot`.
- **Gmail strips inline SVG and blocks `data:` URIs**, so email logos must be raster.
- **`--include=*.ts` needs quoting in zsh**, or grep silently scans nothing.
- **`~/Downloads` is blocked by macOS TCC** for this process.
- Supabase Management API rejects Python `urllib`'s UA; use `curl -H "User-Agent: curl/8.7.1"`.
- Node's `--experimental-strip-types` cannot handle **parameter properties**.
  `scripts/ts-resolve.mjs` handles extensionless and `@/` imports for test scripts.
- **Nested heredocs abort the whole zsh command at parse time.**

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs.
- Bengali is the source language; English is written as its own copy.
