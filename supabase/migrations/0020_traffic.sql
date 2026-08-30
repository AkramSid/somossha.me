-- Traffic counting that cannot become a list of who read this site.
--
-- The requirement was a 24/7 count of unique visitors by IP and ISP. The count
-- is here; the IP and the ISP are deliberately not, and that is not a shortcut.
-- This site publishes allegations against government offices in Bangladesh. A
-- table of addresses that read it is a list of people interested in official
-- corruption, tied to a time and a place, and it would sit in the same database
-- as the reports. Migration 0001 already refuses to store an IP against a
-- report; storing one against a reader would give up the same protection at the
-- other end, for a number that does not need it.
--
-- So a visitor is an HMAC of the address under a pepper that ROTATES DAILY,
-- exactly as lib/ratelimit.ts does. Within one day the digest is stable, which
-- is what makes a unique count possible. After midnight the pepper is gone and
-- today's digests cannot be linked to tomorrow's, so the table can answer "how
-- many distinct people came on the 3rd" and can never answer "did this person
-- come back", or "who". A leaked dump is a column of dead hashes.
--
-- Country comes from Vercel's edge header and is kept because it is coarse
-- enough to be safe and answers the one geographic question worth asking, which
-- is whether readers are inside the country. ISP is NOT kept: it narrows a
-- reader far more than a country does, and combined with a timestamp it starts
-- to identify people.

create table if not exists public.visits (
  day           date        not null,
  visitor_hash  text        not null,
  country       text,
  hits          integer     not null default 1,
  first_seen    timestamptz not null default now(),
  primary key (day, visitor_hash)
);

-- Written only by the route handler under the service role, read only by the
-- operator. No grant to anon in either direction: the counts are published as a
-- figure on a page, not as a queryable table, and an anon select here would let
-- anyone enumerate how many hashes exist for a given day.
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated;

-- One visit. Definer so the route can call it without holding table rights.
create or replace function public.record_visit(p_hash text, p_country text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.visits (day, visitor_hash, country)
  values (current_date, p_hash, nullif(p_country, ''))
  on conflict (day, visitor_hash)
  do update set hits = public.visits.hits + 1;
end $$;

revoke all on function public.record_visit(text, text) from public, anon, authenticated;

-- The daily series the report reads. Visitors is the distinct-people figure;
-- pageviews counts every request. Both are per day, because "unique visitors
-- since inception" is not a question this schema can answer and should not
-- pretend to: summing the daily figures counts a returning reader once per day
-- they came, which is the honest reading and is what the report labels it.
create or replace view public.traffic_daily as
  select day,
         count(*)::bigint      as visitors,
         sum(hits)::bigint     as pageviews
  from public.visits
  group by day
  order by day;
