# Architecture — somossha.me

Last updated 2026-08-26.

## Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.3.3, App Router, Turbopack | server components by default; the form is the only client component |
| Language | TypeScript 5, strict | |
| Styling | Tailwind v4 (`@theme` block in `app/globals.css`) | no config file, tokens live in CSS |
| Validation | Zod 4 | one schema, shared by form and server action |
| Database | Supabase (PostgreSQL), `eu-central-1` | own org, no shared tenancy |
| Mail out | Resend, sending on `send.somossha.me` | |
| Mail in | Cloudflare Email Routing → Gmail | `ops@`, `somossha@` |
| DNS | Cloudflare | |
| Hosting | Vercel, team `somossha` | CLI deploys, no git integration |

## Files

```
lib/
  taxonomy.ts   10 Bangla categories, 8 divisions, 19 office types
  report.ts     Zod schema, the four post states, takaLost() / daysLost()
  counter.ts    totals() — sums both currencies in one pass
  format.ts     toBn(), taka() with কোটি/লক্ষ scaling, days()
  db.ts         anon Supabase client + fetchTotals(), fails closed
  mail.ts       two sender identities, Resend wrapper
app/
  page.tsx      async server component, revalidate 60, live counter
  report/
    page.tsx    client form, useActionState, per-field Bangla errors
    actions.ts  server action: parse → insert → return short id
supabase/migrations/
  0001_reports.sql        table, generated columns, constraint, RLS, view
  0002_harden_grants.sql  revoke the default anon grant
```

## Data flow

**Submission.** Form posts to the `submitReport` server action → Zod parse → insert through the
**anon** key → row lands at `state = 'unverified'`, excluded from every public number. The action
mints a 6-hex short id client-side and returns it. It does **not** use `.select()`.

Why: `Prefer: return=representation` makes PostgREST append `RETURNING`, which the SELECT policy
then filters — the submitter cannot read back their own unreviewed row. That is correct and
deliberate; it is what stops the public key enumerating the review queue. The id is minted rather
than read back so the submitter still gets a reference.

**Counter.** `app/page.tsx` (`revalidate = 60`) → `fetchTotals()` → `public_totals` view. The view
applies the review-state rule in SQL, so the page cannot accidentally count unreviewed reports.
On any error `fetchTotals()` returns zeros and `ok: false`. The pre-launch banner triggers on
`reports === 0`, so it disappears by itself when the first reviewed report lands.

## Data model

```sql
taka_lost    generated always as (greatest(0, coalesce(amount_paid,0) - coalesce(official_fee,0))) stored
days_counted generated always as (coalesce(nullif(days_lost,0), trips, 0)) stored

constraint has_a_currency check (taka_lost expression > 0 or days_counted expression > 0)
```

Post states, only the last three feed public numbers:

1. `unverified` — অযাচাইকৃত, submitted, excluded from all statistics
2. `documented` — নথিভুক্ত, evidence artifact attached and reviewed
3. `corroborated` — সমর্থিত, N independent reports, same office, same service
4. `replied` — জবাব এসেছে, the office exercised right of reply

## Security model

RLS policies against the public anon key:

```sql
insert to anon with check (state = 'unverified')   -- cannot self-publish
select to anon using  (state <> 'unverified')      -- cannot read the queue
```

Verified 2026-08-26 by attacking it with the anon key directly: submit 201; self-publish 401;
read the unreviewed queue `[]`; update 401; delete 401; submit with neither currency 400.

**`0002_harden_grants.sql` is the one that matters.** Supabase grants `ALL` on new `public` tables
to `anon`, and **TRUNCATE is not subject to RLS** — a role holding it empties the table regardless
of any policy you write. PostgREST does not expose TRUNCATE, so it was latent rather than
exploitable, but the grant should never have been there. `anon` now holds exactly `INSERT, SELECT`.

**Columns that do not exist:** IP, user agent, session id, email, phone, submitter name. Absent,
not nullable — there is nothing to hand over later, and no schema change can quietly start
collecting it without showing up in a migration.

## Architectural decisions

**Two currencies, enforced in two places.** টাকা and দিন are the product. Enforcing "at least one"
in Zod alone would let a direct API call bypass it, so the same rule is a table-level CHECK. The
derivations are generated columns rather than application arithmetic for the same reason: the
headline number cannot drift from the rule even if application code changes.

**Taka counts only the overcharge.** ৳৮০০ against a ৳৫০৬ printed fee contributes ৳২৯৪. The bigger
number would be easy and would be wrong — the fee was owed. A ledger's only asset is that its
number survives audit.

**The counter fails closed.** No cached figure, no last-known-good. Zeros and an honest banner beat
a number the site cannot substantiate.

**Apex CNAME, not an A record.** `somossha.me` and `www` are CNAMEs to `cname.vercel-dns.com`;
Cloudflare flattens at the apex. The site survives Vercel rotating anycast addresses. Both are
currently DNS-only because proxying blocks Vercel's cert issuance — re-proxy after the cert exists,
and move SSL to Full (strict) in the same pass.

**Send and receive coexist by living at different names.** Resend owns MX on `send.somossha.me`;
Cloudflare Email Routing owns MX at the apex. DMARC still aligns because DKIM is published at the
apex (`resend._domainkey.somossha.me`) even though the envelope domain is the subdomain.

**Accounts created from `ops@somossha.me`, in that order.** Mail was stood up first specifically so
that Vercel and Supabase could be registered from a domain address. They are the only two pieces of
this stack with no real-name tie. Namecheap, Cloudflare and Resend are tied, knowingly. Any further
service goes through the same ordering.

**No git remote, on purpose.** Pushing to the operator's existing GitHub account would link the
platform to a real identity through the account graph — the same failure mode the infrastructure
firewall exists to prevent. See SESSION_CONTEXT.md for the options.

**Specificity lives in the taxonomy, not the name.** সমস্যা is a deliberately general word; the 10
categories carry the precision. This is what lets the platform hold non-bribery abuse without
competing on ghush.site's axis.
