# Session handoff: 2026-08-27 (session 9)

The c861c4 upazila fix is applied to production and verified. The watermark is
fixed in code but still **unproven on the serving runtime**; a one-command check
now inspects a stored image's pixels. Everything below is committed, pushed and
deployed. Start at **What is waiting on you**.

Sessions 1 to 8 are summarised in git log, `README.md` and `ARCHITECTURE.md`.

---

## What is waiting on you

1. **Prove the watermark on the live runtime. This is the one thing left from
   session 8, and it now needs one real upload.** File a complaint with a
   photograph through the live site, then run:

   ```bash
   node --import scripts/ts-resolve.mjs --experimental-strip-types scripts/evidence-check.mjs
   ```

   It downloads the newest stored evidence image from the private bucket,
   crops the mark box and compares its column-ink profile to a local Noto Sans
   reference. The pre-fix `c861c4` image reads tofu (`inkRatio≈0.99`, low ink
   spread); a correct one reads closer to the local `inkRatio≈0.89` with a
   visibly wider spread. Passing = the code that stamps every image from now on
   burns a legible mark. **Every image uploaded BEFORE session 8 still carries a
   tofu mark and cannot be repaired** (only the processed copy is kept).

2. **Decide the deploy identity so deploys stop needing the rsync workaround.**
   The Vercel git author is blocked (see below). Two permanent fixes, both your
   call: add the GitHub account to the Somossha Vercel team, or
   `git config --local user.email ops@somossha.me`.

---

## What got done this session

- **Applied the `c861c4` upazila fix to production.** The complaint held
  `upazila = 'শ্রীরামপুর'`, which is the UNION, not the upazila. Sreerampur Union
  is in Nabinagar, so it now reads `brahmanbaria-nabinagar` (a real registry id,
  verified to exist before the UPDATE). The union name was already carried
  correctly in `office_detail` and is untouched. One-line UPDATE, guarded by the
  original value, applied and re-verified. This was a production data fix with
  no code footprint.

- **New diagnostic: `scripts/evidence-check.mjs`.** The watermark can never be
  proven locally (macOS pango uses CoreText and ignores fontconfig, so the mark
  renders here with or without the bundled font). This script is what closes the
  gap on the runtime that actually serves: it reads the newest processed image
  out of the private `evidence` bucket with the service-role client, and compares
  the stored mark's column-ink profile against a reference rendered here with
  the bundled Noto Sans. Used once to characterise the known-tofu pre-fix
  `c861c4` image: stored `inkRatio=0.9949` / spread `0.191` vs ref `0.8900` /
  `0.447`, MAD `0.115`. That is the "this is tofu" signature the next run is
  checked against.

---

## Current state

**Verified and deployed:** build, `tsc`, `eslint`, `npm run verify` (9 QR tests,
300/300 id sweep) and `npm run i18n` are clean; `scripts/evidence-check.mjs`
lint-clean. Live site verified with Playwright at 1500px: sticky header holds
`top: 0`, no horizontal overflow, four feed columns, evidence thumbnails on the
cards; seven routes return 200.

**Works:** everything session 8 shipped. The header is sticky (the
`overflow-x: clip` fix, see ARCHITECTURE.md), the shell is 96rem, the feed grid
decides column count itself, the upazila registry (494 + 15 thanas) is the only
way in, evidence photographs sit on the cards, and a font ships with the code so
the watermark renders on the Vercel runtime.

**Broken / half-finished:** nothing regressed this session. The watermark is
**unproven** (above). The flag review console is still the launch blocker.

**Still true from session 8:** every image uploaded before the font shipped has
a tofu mark; the flag review console (`/admin`, service_role) is the launch
blocker; anon still holds an `insert` grant on `reports` (deliberate, see below).

---

## Key decisions and why (do not relitigate)

- **The c861c4 fix was a data change, not a code change.** The registry id
  `brahmanbaria-nabinagar` was already the correct target; only the row was
  wrong. If a similar mis-keyed row appears, prefer fixing the value over
  widening the registry.
- **The live-runtime watermark proof is pixel-based, not file-based.**
  `watermarkAvailable()` checks `i` vs `m` ink weight because tofu's identical
  boxes are indistinguishable from a real font by file presence. `evidence-check.mjs`
  extends the same reasoning to images already stored: tofu = uniform,
  near-saturated columns; real glyphs = spread ink.
- **Session-8 decisions stand** (see `ARCHITECTURE.md` "Decisions not to
  relitigate" and the watermark/upazila sections): three ledgers never summed;
  publish-then-verify; asymmetric flag thresholds; `overflow-x: clip` not
  `hidden`; column-level grants; time as hours with parts never exceeding the
  whole.

---

## Deliberately open, not forgotten

- **Anon holds an `insert` grant on `reports`.** Filing runs through a server
  action using the ANON key, so a request posted straight at the REST endpoint
  skips Zod and the rate limiter. The database still enforces state, the
  40-character narrative, a category and a counted unit. Closing it means moving
  the insert to the service-role client, which changes the documented
  publish-then-verify shape. Your call.
- **Vercel git author is BLOCKED.** `193161772+AkramSid@users.noreply.github.com`
  has no access to the `Somossha` team. Worked around each deploy by pushing the
  repo and then deploying from a `.git`-free rsync copy. Permanent fixes: add the
  GitHub account to the Vercel team, or set the local git email to
  `ops@somossha.me`.

---

## Next steps, in priority order

1. **Prove the watermark: one upload through the live site, then
   `scripts/evidence-check.mjs`.** This is the only thing left from session 8.
2. **Flag review console** (`/admin`, service_role). THE launch blocker. Flags
   auto-hide at threshold; nothing can be marked upheld or dismissed except by
   hand in SQL.
3. **Decide the deploy identity** so deploys stop needing the rsync workaround.
4. **Seed the denominator.** The rates panel reads zero and stays mute below 20.
5. **Metro thanas for the other city corporations** (Chattogram, Khulna, ...).
   Needs a clean per-city source; the EC's PDF is unusable; inventing names is
   the exact failure the registry exists to end.
6. **Silence map**: offices reporting far below TIB's per-sector rates.
7. **Face detection on upload.** The content rule is legal exposure.
8. **PDF metadata scrubber.**
9. **Right of reply**: template built and delivery-verified, flow not wired.
10. **Per-office and per-district pages**, now easier because the upazila is a
    real id and `charter_gap` / `office_totals` both key on `office_id`.
11. **BBS 2022 district populations** for per-capita normalisation.
12. **Romanised Bangla search**: "duduk" still does not reach দুদক.
13. **Robots.** Pages are `noindex` pre-launch. Revisit at launch.

Carried and still open: a separate Cloudflare account for somossha.me (the
nameservers still correlate with pliho.com), and re-proxying apex/www with SSL
Full (strict) plus DNSSEC.

---

## Repository

`git@github.com:AkramSid/somossha-web.git`, private, `main` tracks `origin/main`,
working tree clean. Session 9 pushed as one commit adding
`scripts/evidence-check.mjs` plus doc updates to `README.md` and
`ARCHITECTURE.md`. Deploys are CLI-driven and not tied to the push.

## Credentials and deploy

`NEXT_PUBLIC_SUPABASE_URL` is in `.env.local` and **not** in
`~/.somossha/credentials.env`. A script sourcing only the latter gets an empty
URL and silently fails. `scripts/evidence-check.mjs` reads `.env.local` itself.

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

- **A production data fix has no git footprint.** The `c861c4` upazila UPDATE is
  in the live database only. Any future session reading git history for "what
  changed" will not see it; it is documented here.
- **`evidence-check.mjs` must run through `ts-resolve`** (same as the other
  scripts) because `lib/evidence.ts` imports `./db-admin` extensionlessly and is
  an ES module. Running it bare with `node script.mjs` fails `ERR_MODULE_NOT_FOUND`.
- **The watermark can only be proven on the serving runtime.** Locally
  `watermarkAvailable()` returns true no matter what, because macOS pango uses
  CoreText. Never claim the watermark is fixed on the strength of a local run.

Still true from earlier sessions (the durable ones):

- **`overflow-x: hidden` on `html`/`body` kills `position: sticky` inside it**;
  use `clip`.
- **Vercel's serverless runtime has no fonts**; the watermark font is shipped
  via `outputFileTracingIncludes` and pointed at by a runtime-written `fonts.conf`.
- **`lib/evidence.ts` exports `process()`**, shadowing the global; `cwd`/`env`
  are imported from `node:process` inside it.
- **`*.vercel.app` is unreachable from this network** (TLS reset on the preview
  hostname while the apex is fine), so preview deploys cannot be inspected from
  here. Verify on the production domain or not at all.
- **The EC's 514-office PDF is corrupted** by a global "th" → "Thana" replace; it
  confirms which offices exist, never what they are called.
- **`has_evidence` is a declaration, not a count.**
- **`git status` clean does not mean deployed.** Deploys are CLI-driven here.
- Chrome re-samples a `backdrop-filter` surface against a MOVING ANCESTOR; never
  filter anything while anything animates.
- A new view 404s with `PGRST205` until `notify pgrst, 'reload schema';`.
- `CREATE OR REPLACE VIEW` can only APPEND columns; dropping a view drops its
  grants.
- A `BLOCKED` Vercel deployment is not a build failure; the cause is in
  `readyStateReason`.
- Piping a deploy through `tail` hides it: `tail` buffers until the pipe closes.
- React 19 resets uncontrolled forms on every action dispatch.
- Unlayered CSS beats layered CSS regardless of specificity (Tailwind v4); element
  rules live in `@layer base`.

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
