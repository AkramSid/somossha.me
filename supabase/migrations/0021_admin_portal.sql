-- The admin portal: xtx.somossha.me.
--
-- Two people, no password. Signing in mails two separate links to two separate
-- inboxes -- one to ops@somossha.me, one to developer@pliho.com -- and BOTH
-- must be clicked within 30 minutes before either one opens the dashboard.
-- Whichever click lands second is the one that mints the session, in whatever
-- browser that click happens in. That is the "2FA once a month" asked for: a
-- 30-day session means this pair of clicks happens roughly monthly, and a
-- single compromised inbox is not enough on its own to reach the dashboard.
--
-- Same discipline as reply_tokens (migration 0019): only a SHA-256 of each
-- token is ever stored, the raw value exists only in the one email it was
-- sent in, RLS is enabled with no policy at all, and there is no grant to
-- anon or authenticated. PostgREST cannot see either table; only the
-- service-role client (lib/db-admin.ts) reaches them.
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
