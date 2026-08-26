# সমস্যা — somossha.me

A public, anonymous, evidence-backed ledger of how Bangladeshi public offices treat citizens.
Deliberately broader than bribery: overcharging above the printed fee, unreceipted cash,
absenteeism, denial of service, harassment, deliberate delay, favouritism, and misuse of
public funds.

**Tagline:** সমস্যাই সব সমস্যার সমাধান।

Live at **https://somossha.me** — pre-launch, counter reads zero because no report has been
reviewed yet.

---

## The one design idea

Every report must carry at least one countable unit: **টাকা** or **দিন**. The homepage reads

> ৳X কোটি এবং Y লক্ষ দিন, নাগরিকের জীবন থেকে।

টাকা counts only the **overcharge above the printed official fee** — ৳৮০০ paid against a ৳৫০৬
fee contributes ৳২৯৪, not ৳৮০০. দিন gives every non-monetary abuse a countable unit, which is
what a broad-scope platform otherwise gives up against a bribery-only one.

Both rules are enforced twice: in `lib/report.ts` for the form, and as PostgreSQL **generated
columns** in `supabase/migrations/0001_reports.sql`. They cannot drift.

## Current state

| | |
|---|---|
| ✅ Homepage | live dual counter, reads from the database, Bangla |
| ✅ `/report` | submission form, per-field Bangla validation, no name/phone/email fields |
| ✅ Database | Supabase + RLS, verified against the public anon key |
| ✅ Mail | Resend sends on `send.somossha.me`; `ops@` and `somossha@` receive via Cloudflare Routing |
| ✅ Domain + TLS | Vercel, Let's Encrypt, auto-renew |
| ❌ Review queue | **not built** — nothing can reach the public counter yet |
| ❌ Evidence upload | not built (EXIF strip + face reject required before it ships) |
| ❌ Right of reply | `lib/mail.ts` exists, no flow wired |
| ❌ Office / division pages | not built |

## Run it

```bash
npm install
cp .env.local.example .env.local   # then fill it in — see below
npm run dev                        # http://localhost:3000
```

Requires Node 20+. `npm run build` for a production build, `npm run lint` for eslint.

### Environment

Four variables, documented in `.env.local.example`.

- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — public by design; RLS is the
  protection, not secrecy of the key.
- `SUPABASE_SERVICE_ROLE_KEY` — bypasses RLS. Server-only. Never `NEXT_PUBLIC_`.
- `RESEND_API_KEY` — **currently empty.** The key exists and works (Gmail SMTP uses it) but was
  pasted in plaintext, so rotate before filling this in.

Live values are in `~/.somossha/` and in the Vercel project's env settings.

### Database

Migrations in `supabase/migrations/`, applied in order. `0001` creates the table, generated
columns, the `has_a_currency` constraint, RLS policies and the `public_totals` view. `0002`
revokes the default `ALL` grant Supabase hands `anon` — see ARCHITECTURE.md for why that one
matters more than it looks.

## Deploy

```bash
npx vercel --prod --scope somossha
```

There is **no git remote** — see SESSION_CONTEXT.md. Deployment is CLI-driven, not
push-triggered.

## Content rules — not style preferences

These come from Cyber Security Ordinance 2025 exposure, which sits on the **operator**, not the
poster. Anonymising the submitter does not protect the person running the site.

- **No personal names** in any public post. Role plus office only.
- **No faces** in uploaded photos. Evidence artifacts only: receipts, documents, signage, buildings.
- **Pre-publish review** before anything is indexed or counted. This is the editorial-diligence
  defence.
- **Right of reply belongs to the office**, never the individual.

## Docs

- `ARCHITECTURE.md` — stack, data flow, security model, decisions and reasoning
- `SESSION_CONTEXT.md` — handoff: current state, open items, next steps
- `~/Projects/obsidian-vault/Somossha/` — strategy, competitive read, DNS/infra records
