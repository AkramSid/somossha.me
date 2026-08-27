-- Somossha 0017: time measured in hours, and abuse recorded as its own fact.
--
-- ---------------------------------------------------------------------------
-- Why hours
-- ---------------------------------------------------------------------------
-- The time ledger only had `trips` and `days_lost`, and "a trip counts as one
-- day" was the conservative fallback. It is conservative in the wrong direction
-- for the commonest case on this site: standing at a counter for three hours is
-- not a lost day, and recording it as one inflates the দিন headline that the
-- whole project is going to be quoted on.
--
-- So hours become the stored precision. `days_counted` is UNTOUCHED, so no
-- number already published moves, and `hours_counted` is added beside it:
--
--   days_lost or hours_lost given  ->  days_lost * 8 + hours_lost
--   neither, trips given           ->  trips * 8      (one trip = one working
--                                                      day, the existing rule,
--                                                      preserved exactly)
--
-- Eight hours, not twenty-four. The unit being counted is a working day out of
-- a citizen's life, not a rotation of the earth: someone who loses a morning has
-- lost half a day of earning, not an eighth of one.
--
-- ---------------------------------------------------------------------------
-- Why abuse is a column and not just a category
-- ---------------------------------------------------------------------------
-- `harassment`, `intimidation` and `custody_abuse` already exist as categories,
-- but a category answers "what kind of wrongdoing was this report about". It
-- cannot answer "was this person mistreated while it happened", which is a
-- different question and true of reports filed under any category. A woman
-- shouted out of a land office and a man threatened at a thana are both
-- recording an overcharge; the abuse is invisible in the taxonomy.
--
-- Recorded about the REPORTER, never about a named official. The values describe
-- what was done to the person filing, which is a statement about their own
-- experience and carries none of the Cyber Security Ordinance s.25 exposure that
-- naming an individual would.

create type abuse_kind as enum ('none', 'humiliation', 'threat', 'physical', 'detention');

-- ---------------------------------------------------------------------------
-- reports
-- ---------------------------------------------------------------------------

alter table public.reports
  add column hours_lost integer check (hours_lost between 0 and 9999),
  add column abuse abuse_kind;

comment on column public.reports.hours_lost is
  'Hours out of the citizen''s life, on top of any whole days. Finer precision than days_lost, which is kept so no published figure moves.';
comment on column public.reports.abuse is
  'What was done TO THE REPORTER while this happened. Never a statement about a named person.';

alter table public.reports
  add column hours_counted integer generated always as (
    case
      when coalesce(days_lost, 0) > 0 or coalesce(hours_lost, 0) > 0
        then coalesce(days_lost, 0) * 8 + coalesce(hours_lost, 0)
      else coalesce(trips, 0) * 8
    end
  ) stored;

-- Widen the load-bearing rule so a report carrying only hours is admissible.
-- The expression is inlined rather than referencing hours_counted: PostgreSQL
-- does not allow a generated column inside a CHECK on the same table.
alter table public.reports drop constraint has_a_unit;
alter table public.reports add constraint has_a_unit check (
  greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0)) > 0
  or coalesce(nullif(days_lost, 0), trips, 0) > 0
  or coalesce(hours_lost, 0) > 0
  or coalesce(public_amount, 0) > 0
  or coalesce(people_affected, 0) > 0
);

-- ---------------------------------------------------------------------------
-- service_logs: the same two facts, so the denominator can carry them too
-- ---------------------------------------------------------------------------

alter table public.service_logs
  add column hours_taken integer check (hours_taken between 0 and 9999),
  add column abuse abuse_kind;

alter table public.service_logs
  add column hours_counted integer generated always as (
    case
      when coalesce(days_taken, 0) > 0 or coalesce(hours_taken, 0) > 0
        then coalesce(days_taken, 0) * 8 + coalesce(hours_taken, 0)
      else coalesce(visits, 0) * 8
    end
  ) stored;

-- ---------------------------------------------------------------------------
-- Views. Appended, never reordered: CREATE OR REPLACE only tolerates new
-- columns at the end, and anything else drops the view and its grants with it.
-- ---------------------------------------------------------------------------

create or replace view public.ranked_reports with (security_invoker = true) as
  select id, state, district_id, division_id, office_id, categories, subject,
         occurred_on, created_at, taka_lost, days_counted, public_amount,
         public_basis, people_affected, has_evidence, confirms, disputes, resolved,
         severity_base * greatest(0.35,
           1.0 / sqrt(1 + extract(epoch from (now() - occurred_on::timestamptz)) / 31536000.0)
         ) as rank_score,
         service_result,
         service_cost,
         hours_counted,
         abuse
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

create or replace view public.public_totals with (security_invoker = true) as
  select
    count(*)::int                                        as reports,
    (count(*) + coalesce(sum(confirms), 0))::bigint      as victims,
    coalesce(sum(taka_lost), 0)::bigint                  as citizen_taka,
    coalesce(sum(days_counted), 0)::bigint               as citizen_days,
    coalesce(sum(public_amount), 0)::bigint              as public_taka,
    count(*) filter (where coalesce(public_amount,0) > 0)::int as public_reports,
    coalesce(sum(people_affected), 0)::bigint            as people_affected,
    count(*) filter (where outcome = 'refused')::int     as refused,
    count(*) filter (where has_evidence)::int            as with_evidence,
    -- New, appended. Hours is the precise total; citizen_days above is left
    -- exactly as it was so nothing already published shifts underneath anyone.
    coalesce(sum(hours_counted), 0)::bigint              as citizen_hours,
    count(*) filter (where abuse is not null and abuse <> 'none')::int as abused
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

-- The ledger union gains both, so a rate can be cut by them later.
create or replace view public.service_ledger with (security_invoker = true) as
  select
    'report'::text   as source,
    id, division_id, district_id, office_id,
    occurred_on, service_result, service_cost,
    charter_days, days_counted, official_fee, amount_paid, taka_lost,
    hours_counted, abuse
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and service_result is not null
    and service_cost   is not null
  union all
  select
    'log'::text      as source,
    id, division_id, district_id, office_id,
    occurred_on, service_result, service_cost,
    charter_days, days_counted, official_fee, amount_paid, taka_lost,
    hours_counted, abuse
  from public.service_logs
  where state in ('documented', 'corroborated', 'replied');

-- ---------------------------------------------------------------------------
-- Grants. Column grants fail closed, so a new column is unreadable until named.
-- ---------------------------------------------------------------------------

grant select (hours_lost, hours_counted, abuse) on public.reports to anon;
grant insert (hours_lost, abuse)                on public.reports to anon;

grant select (hours_taken, hours_counted, abuse) on public.service_logs to anon;
grant insert (hours_taken, abuse)                on public.service_logs to anon;
