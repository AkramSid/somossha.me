-- The admin portal: xtx.somossha.me.
--
-- No password. Signing in mails two separate links, and BOTH must be clicked
-- within 30 minutes before either one opens the dashboard.
--
-- CORRECTED 2026-09-03, twice, and the second correction retires a claim rather
-- than restating it. As applied, this migration said the two links went to two
-- separate inboxes, the second being a personal address. That address was
-- removed because that domain is registered under the operator's real name, this
-- project is anonymous, and mailing it from this project's Resend account
-- joined the two. It was replaced by admin@somossha.me for part of a day and
-- then by ops@somossha.me: admin@ forwarded to the same mailbox as ops@, so it
-- was the appearance of a second inbox and not the fact of one.
--
-- So BOTH LINKS NOW GO TO ops@somossha.me, and this is no longer a second
-- factor. Two messages to one mailbox are one thing to steal. What survives is
-- narrower and worth stating exactly: two distinct 30-minute tokens, so a
-- single link leaked on its own is not a session, and whichever click lands
-- second mints it in whatever browser that click happens in. A 30-day session
-- means the pair of clicks happens roughly monthly, which is the "2FA once a
-- month" originally asked for -- but against anyone holding the mailbox it buys
-- nothing. Nothing in the schema below changes; the addresses live in
-- lib/admin-auth.ts, which explains what would be needed to make it real again.
--
-- Same discipline as reply_tokens (migration 0019): only a SHA-256 of each
-- token is ever stored, the raw value exists only in the one email it was
-- sent in, RLS is enabled with no policy at all, and there is no grant to
-- anon or authenticated. PostgREST cannot see either table; only the
-- service-role client (lib/db-admin.ts) reaches them.
--
-- THAT LAST CLAIM WAS FALSE FOR BOTH TABLES UNTIL 2026-09-03, and moving the
-- sign-in to ops@ is what surfaced it. Mail to ops@ is recorded by the inbound
-- worker into mail_inbound.body_text, so a sign-in link mailed there was
-- written to the database verbatim -- and an office quoting our reply notice
-- underneath its answer did the same for its reply token, which is single-use
-- and does not expire. Both are stripped now, in workers/inbound-email.js and
-- again in app/api/inbound/route.ts. The lesson generalises past this table:
-- "the raw value exists in exactly one place" is a claim about every path that
-- writes, not only about the path that mints.
--
-- This dashboard is read-only. It has no path back into `reports` or `flags`
-- that can hide, unhide or edit anything -- that stays exactly where migration
-- 0010 put it, on `npm run flags` with no login at all, because THAT is the
-- power a phished or subpoenaed credential must never carry. A login that can
-- only read traffic and outreach numbers does not carry the same exposure.

create table public.admin_challenges (
  login_hash   text primary key,
  factor_hash  text not null unique,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  login_at     timestamptz,
  factor_at    timestamptz
);

alter table public.admin_challenges enable row level security;
revoke all on public.admin_challenges from anon, authenticated;

create table public.admin_sessions (
  token_hash  text primary key,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz
);

alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Hourly traffic
-- ---------------------------------------------------------------------------
-- `visits` (migration 0020) buckets by DAY because that is what "unique
-- visitor" needs to mean anything, and deliberately carries no finer-grained
-- per-person timestamp: adding one would let the dashboard reconstruct when in
-- the day a specific hashed visitor came back, which is more than a day-level
-- bucket was ever meant to reveal about any one reader.
--
-- Hourly is answered a different way instead: a bare counter with no hash and
-- no visitor identity at all, strictly less identifying than `visits` already
-- is. It answers "how much traffic, this hour", never "who".
create table public.hourly_hits (
  bucket  timestamptz primary key,
  hits    bigint not null default 0
);

alter table public.hourly_hits enable row level security;
revoke all on public.hourly_hits from anon, authenticated;

create or replace function public.record_hourly_hit() returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.hourly_hits (bucket, hits)
  values (date_trunc('hour', now()), 1)
  on conflict (bucket) do update set hits = public.hourly_hits.hits + 1;
end $$;

revoke all on function public.record_hourly_hit() from public, anon, authenticated;
