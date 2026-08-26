# Session handoff — 2026-08-26

Read this first. Strategy and infra records live in `~/Projects/obsidian-vault/Somossha/`
(`00_SESSION_CONTEXT.md` strategy, `01_INFRA_DNS.md` DNS/mail/accounts, `02_BUILD.md` build log).

---

## What got done this session

The whole stack went from a domain purchase to a live site reading real data.

**DNS and mail** — `somossha.me` on Cloudflare. Resend sending on `send.somossha.me` (SPF, two
DKIM records, DMARC `p=none` at the apex). Cloudflare Email Routing receiving `ops@somossha.me`
and `somossha@somossha.me` into Gmail, with Gmail send-as over Resend SMTP so replies don't leak
the destination address. Six leftover Namecheap `eforward*` MX records had to be deleted before
Routing would activate.

**Hosting** — Vercel team `somossha`, project `somossha-web`. `somossha.me` and `www` serving,
Let's Encrypt cert valid to 24 Nov 2026, auto-renew.

**Application** (`~/Projects/somossha-web`)
- `lib/taxonomy.ts` — 10 Bangla categories, 8 divisions, 19 office types
- `lib/report.ts` — Zod schema, four post states, `takaLost()` / `daysLost()`
- `lib/counter.ts`, `lib/format.ts` — totals; Bengali numerals with কোটি/লক্ষ scaling
- `lib/db.ts` — anon Supabase client, `fetchTotals()` that fails closed
- `lib/mail.ts` — two sender identities, Resend wrapper
- `app/page.tsx` — async, live dual counter, self-clearing pre-launch banner
- `app/report/page.tsx` + `actions.ts` — submission form and server action
- `lib/seed.ts` — **deleted** once the database went live

**Database** — Supabase, own org, `eu-central-1`. `0001_reports.sql` and `0002_harden_grants.sql`
applied. Security model verified by attacking it with the public anon key.

**Docs** — README.md and ARCHITECTURE.md rewritten from the create-next-app default this session.

## Current state

**Works:** homepage counter reading live from the database (currently `৳০ এবং ০ দিন` with the
pre-launch banner showing, which is correct); `/report` accepting submissions; both routes HTTP
200; mail in both directions; TLS.

**Broken / missing:**
- **No review queue.** Reports can be submitted but nothing can move from `unverified` to
  `documented` except by hand in SQL. Nothing can ever reach the public counter. This is the gap.
- `RESEND_API_KEY` is empty in `.env.local` and not set on Vercel. The app cannot send.
- Evidence upload, office/division pages, right-of-reply flow: not started.
- SSL mode is plain `full`, not `full (strict)`; apex and `www` are grey-clouded (DNS-only).

**Nothing is half-finished.** Everything committed is complete and working; the missing pieces
simply do not exist yet.

## Decisions made — settled, don't relitigate

**Two currencies, enforced twice.** টাকা and দিন, at least one required, checked in Zod *and* as a
table-level constraint with generated columns. Application and database cannot disagree.

**Taka counts only the overcharge above the printed fee.** ৳৮০০ against a ৳৫০৬ fee contributes
৳২৯৪. Smaller number, survives audit.

**The counter fails closed.** Database error → zeros, never a cached or invented figure.

**No identifying columns.** IP, user agent, session, email, phone, name are absent rather than
nullable.

**Accounts created from `ops@somossha.me`.** Mail was built before Vercel and Supabase specifically
so those two could be registered from a domain address — they are the only parts of the stack with
no real-name tie. Cloudflare, Namecheap and Resend are tied, knowingly, after measuring each rather
than assuming. Reuse this ordering for any new service.

**Cloudflare nameservers are assigned per account, not per zone.** That was the one genuine leak
found: any zone in the pliho account inherits the same NS pair, which is publicly visible in
`dig NS`. Vercel and Namecheap were assessed as low risk and left alone.

**Do not launch with Rakib's Sreerampur case.** The LGD petition carries tracking numbers filed
under a real name; publishing it as the founding post identifies the operator through the site's
own content.

## Waiting on you

1. **Rotate two tokens**, both pasted in plaintext this session: the Vercel full-access token
   (`vcp_5slc…`, Vercel → Settings → Tokens) and the Supabase token (`sbp_e0b9…`).
2. **Rotate the Resend key**, then put it in `.env.local` and `vercel env add RESEND_API_KEY`.
3. **Decide the git remote question** (below). Nothing is backed up off this machine right now.

### The git remote question

There is no remote. Pushing to the existing GitHub account would tie Somossha to a real identity
through the account graph, which is exactly what the infrastructure firewall exists to prevent.
Three options:

- **Fresh GitHub account registered with `ops@somossha.me`** — same route that produced the clean
  Vercel and Supabase accounts, and it works today because that inbox is live. Account creation
  needs a password, so this is yours to do; then `git remote add origin …` and push.
- **Self-hosted remote** (a bare repo over SSH, or Gitea on a VPS paid the same way as the rest).
- **Stay local**, and take a copy off-machine some other way. Acceptable short-term, not for long.

## Next steps, in order

1. **Build the review queue.** Highest value by a distance — without it the platform cannot
   publish anything. Server-side only, `SUPABASE_SERVICE_ROLE_KEY`, behind auth. Move
   `unverified → documented`, with a redaction pass that strips personal names before publication.
2. **Evidence upload.** Artifacts only. Strip EXIF and reject faces *on the way in*, not after
   storage — a face that reaches the bucket has already been stored.
3. **Right of reply.** Addressed to the office as an institution, never a named individual, from
   `SENDERS.OFFICE`. Needs the Resend key.
4. **Per-office and per-division pages.** The pattern view — the thing a single report cannot show.
5. **Re-proxy DNS and set SSL to Full (strict).** Safe now that the cert is issued.
6. `report.somossha.me` is free (the Resend tracking CNAME was removed) if a separate reporting
   entry point is ever wanted.

## Gotchas worth remembering

**Cloudflare API tokens are 40 chars with no prefix.** A `cfat_` prefix plus an Access Key
ID/Secret pair means R2 storage credentials, which cannot touch DNS — that cost real time.

**The Supabase Management API sits behind bot protection.** Python `urllib` gets HTTP 403 code
1010. Use `curl` with an explicit `-H "User-Agent: curl/8.7.1"`.

**RLS 42501 on insert is usually not a bug.** `Prefer: return=representation` makes PostgREST
append `RETURNING`, and the SELECT policy correctly refuses to show a just-inserted unreviewed row.
Insert without `.select()`.

**Cloudflare Email Routing refuses to activate while any non-Cloudflare MX exists.** Namecheap
leaves six `eforward*` records; all six must go, not the two obvious ones.

**Turbopack root inference** picked up a stray `package-lock.json` in the home directory.
`next.config.ts` pins `turbopack: { root: __dirname }`.

**Zod circular inference:** helper functions typed with `Pick<ReportInput, …>` and called from
`reportSchema.refine()` produce TS7022/TS2456. Use explicit structural types instead.

**Credentials** are in `~/.somossha/` — `cf_token`, `vercel_token`, `supabase_token`,
`supabase_db_pass`. Infrastructure IDs are in `01_INFRA_DNS.md` in the vault, deliberately not
in this repo.
