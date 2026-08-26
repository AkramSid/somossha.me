-- Rate limiting, without storing who anyone is.
--
-- Nothing was limited before this: an anonymous client could flood the review
-- queue with submissions, spam the suggestions table, or, worst of the three,
-- use /track as an oracle. Given one report id, an attacker could test unlimited
-- email addresses against contact_hash and learn who filed it. On a site whose
-- reporters are accusing the government, that is the most serious finding in the
-- audit, and it is a rate-limit problem rather than a crypto problem.
--
-- The bucket key is an HMAC of the client address under a pepper that rotates
-- daily. The raw address is never sent to the database and never stored. Rows
-- older than a day are meaningless and are swept out.

create table public.rate_limits (
  bucket       text        not null,
  window_start timestamptz not null,
  hits         integer     not null default 0,
  primary key (bucket, window_start)
);

create index rate_limits_sweep_idx on public.rate_limits (window_start);

-- Returns true when the call is allowed. security definer so the caller needs no
-- privileges on the table itself.
create or replace function public.rl_hit(
  p_bucket text,
  p_limit  integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz;
  c integer;
begin
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits (bucket, window_start, hits)
  values (p_bucket, w, 1)
  on conflict (bucket, window_start)
    do update set hits = rate_limits.hits + 1
  returning hits into c;

  -- Opportunistic sweep. Cheap in aggregate, and avoids needing a scheduled job
  -- for a table whose rows stop mattering after an hour.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return c <= p_limit;
end $$;

alter table public.rate_limits enable row level security;

-- No policy for anon, so the table is unreadable and unwritable by the public.
-- The function is called server-side under service_role only: letting anon call
-- it directly would let one client burn through another client's bucket.
revoke all on public.rate_limits from anon, authenticated;
revoke all on function public.rl_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rl_hit(text, integer, integer) to service_role;
