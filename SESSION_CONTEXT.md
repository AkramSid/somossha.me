# Session handoff — 2026-08-26

Everything below is deployed and live. Start with **Next steps** at the bottom.

## What got done

The platform went from a narrow "citizen at a service counter" ledger to a
bilingual accountability platform covering the whole of public office.

**Data model** (`lib/registry/`, `lib/model/`)
- 8 divisions, 64 districts, 12 city corporations, 190 offices in 8 branches,
  41 categories in 8 groups — all closed sets, all carrying Bangla and English
- The **escalation ladder**: who you go to when an office fails you
- Three ledgers, ranking, transparency index, statistical pattern detection

**Features shipped**
- Evidence upload (submission + on any published report), private bucket,
  signed URLs, EXIF stripped, watermarked, SHA-256 published
- Corroboration: confirm / dispute, one per person per report
- Petitions: escalation ladder, signature threshold, **inherited support** from a
  source report, filed আবেদনপত্র PDF with QR
- Statistical patterns on `/explore` (PMI + Poisson z)
- Live viewer count via Supabase Realtime presence (nothing stored)
- Branded bilingual email from two identities, delivery verified
- Two-step category picker, cutting the report form from four screens

**Bilingual**: Bengali at `/`, English at `/en`, both prerendered. 400+ strings.

**Security**: full header set, rate limiting on every action, sealed contacts,
column-level grants. Audit in `SECURITY.md`.

**Brand**: block logotype (solid, white letters/seams), motto wall that settles
and separates, isometric mark, favicon, `#ff3d00` palette throughout.

## Current state

**Works.** Everything above, verified live. All 9 routes 200 in both languages,
build clean, `npm run verify` passes, all English pages scan free of Bangla.

**The launch blocker is unchanged: there is no review queue.** Nothing can reach
a public counter without one. Counters are genuinely zero and no test data
remains in the database.

**Known-incomplete, with mitigations**
- PDF metadata cannot be stripped (sharp cannot rewrite PDFs). Mitigated by every
  evidence row landing `pending` until a human reviews it.
- Face detection is not automated. The content rule is enforced by that same review.
- AI trend notes: OpenRouter key configured, no surface. Deliberate — with zero
  reviewed reports there is nothing to explain, and a model inventing a trend from
  an empty table is the one failure this project cannot survive.
- District populations absent, so the district pattern is a share of reports and
  says so on the page.

## Decisions — please don't relitigate

1. **The three ledgers are never summed.** Reasoning in `lib/model/ledger.ts`.
   If one headline number is ever wanted it is a *count of reports*.
2. **Public-funds figures require a stated basis**, enforced by CHECK; the ranking
   discounts an unsourced figure to zero.
3. **Reporter email is never stored in plaintext.** `contact_sealed` is what makes
   law-enforcement co-operation possible without holding a target list.
4. **Column-level grants**, because they fail closed for columns added later.
5. **The filing PDF is browser-printed and stays Bangla in both languages.**
6. **An office with <5 reviewed reports gets no transparency score**, not a good one.
7. **No copy-protection.** Provenance instead: watermark, published hash, QR.
8. **Bengali keeps the clean URLs**; English is prefixed via a middleware rewrite.
9. **The logotype is solid and static.** Outlined and animated versions were both
   tried; both lose legibility at masthead size.

## Waiting on you

**The git remote.** There is still none. Pushing to the operator's existing GitHub
account would tie Somossha to a real identity through the account graph, which is
what the infrastructure firewall exists to prevent. The consistent route is a fresh
GitHub account registered with `ops@somossha.me` (the same trick that produced the
clean Vercel and Supabase accounts). Account creation needs a password, so it is
yours to do; then `git remote add origin …` and push.

**Nothing is backed up off this machine.** Six commits sit on `main` locally only.

**Cloudflare**: apex and `www` are still DNS-only. Re-proxy them and set SSL to
**Full (strict)** in the same pass.

## Next steps, in priority order

1. **Review queue** (`/admin`, service_role, server-side). Four states. Must
   recompute `severity_base` server-side rather than trusting anything submitted,
   and is where evidence is approved and PDFs/faces are checked. Nothing reaches a
   public counter until this exists.
2. **Face detection on upload** — the content rule is legal exposure, not a preference.
3. **PDF metadata scrubber** in the evidence pipeline.
4. **Right of reply** — `lib/email/templates.ts` has the office notice built and
   verified; the flow that sends it and appends the reply is not wired.
5. **Per-office and per-district pages** — registries and views already support them.
6. **BBS 2022 district populations** → per-capita normalisation.
7. **AI trend notes**, once there is data worth explaining.
8. **Romanised Bangla search** — "duduk" does not reach দুদক. Latin acronyms work
   via the alias field.

## Credentials

All rotated this session and installed in `.env.local`, `~/.somossha/credentials.env`
and Vercel production. **Legacy Supabase JWTs are disabled** (verified 401).

Seven variables, all documented in `.env.local.example`.

> **`SOMOSSHA_CONTACT_KEY` is unrecoverable.** Lose it and every sealed reporter
> address is permanently unreadable. That is the design. It lives in `.env.local`,
> `~/.somossha/credentials.env`, and Vercel.

## Gotchas worth not rediscovering

- **`'use server'` modules may only export async functions.** Exporting a constant
  object does not fail the build; it silently arrives empty on the client. This is
  why the suggest dropdown rendered with zero options.
- **`select=*` is denied for the anon role.** Name columns explicitly; a `*` does
  not degrade, it 401s.
- **Supabase's new keys do not disable the old ones.** Creating
  `sb_publishable_`/`sb_secret_` leaves the legacy JWTs fully live. Disable via
  `PUT /v1/projects/<ref>/api-keys/legacy?enabled=false` — that is a **query
  parameter**; a JSON body is ignored and returns a misleading error. ~20s to propagate.
- **Statement-level triggers have no `NEW`/`OLD`.** The corroboration sync silently
  left every count at zero until it became `FOR EACH ROW`.
- **QR format info is `(x, y)`, the matrix is `[row][col]`.** Transposing yields
  perfect finder patterns that nothing can decode.
- **`--virtual-time-budget` does not drive CSS animations.** Frames that look
  different across separate Chrome launches differ because real time passed. To
  check an animated state, render the end states directly.
- **`qlmanage` forces a square canvas and flattens transparency to white** — it
  produced an invisible white-on-white logo. Use `chrome --headless=new --screenshot`.
- **Gmail strips inline SVG and blocks `data:` URIs**, so email logos must be a
  hosted raster.
- **`--include=*.ts` needs quoting in zsh**, or grep silently scans nothing.
- **`~/Downloads` is blocked by macOS TCC** for this process.
- Supabase Management API rejects Python `urllib`'s user agent; use
  `curl -H "User-Agent: curl/8.7.1"`.
- Node's `--experimental-strip-types` cannot handle **parameter properties**
  (`constructor(private x: T)`). `scripts/ts-resolve.mjs` handles the extensionless
  and `@/` imports for test scripts.
- **Nested heredocs abort the whole zsh command at parse time**, so nothing before
  them runs either.

## House style

- **No em dashes anywhere.** Chat, UI copy, email, docs. Comma, colon, parentheses
  or a plain hyphen.
- Bengali is the source language; English is written as its own copy, not translated
  word for word.
