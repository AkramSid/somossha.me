-- Somossha 0018: where the time actually went, and the leave it cost.
--
-- ---------------------------------------------------------------------------
-- The gap this closes
-- ---------------------------------------------------------------------------
-- 0017 made hours the unit. It did not ask what the hours WERE, and the
-- commonest complaint in this country is made almost entirely of the parts it
-- could not record:
--
--   Reached the passport office at 3pm. The counter closes at 4pm. Told to come
--   back another day. Two hours on the road each way. Now a day of leave has to
--   be spent going again.
--
-- Under 0017 that is "4 hours". Four hours is true and it is not the injury.
-- The injury is that the four hours bought nothing, that a working day of leave
-- must now be surrendered to buy the same nothing again, and that the office
-- was OPEN when it turned this person away. None of those three facts had
-- anywhere to live.
--
-- ---------------------------------------------------------------------------
-- travel_hours and wait_hours are PARTS OF hours_lost, not additions to it
-- ---------------------------------------------------------------------------
-- The obvious design is to sum the components into the total. It is also the
-- one that inflates: a reporter who reads "hours lost" and then "hours
-- travelling" naturally enters the same hours twice, and the ledger doubles
-- silently. So hours_lost stays the single total that hours_counted is built
-- from -- untouched, so no published figure moves and no view has to be
-- rebuilt -- and the components describe how that total breaks down. The
-- database enforces it: the parts can never exceed the whole.
--
-- ---------------------------------------------------------------------------
-- Why leave_days is NOT hours
-- ---------------------------------------------------------------------------
-- A day of leave is not eight more hours on top of the travelling and the
-- waiting; it is the SAME hours, paid for out of a different account. Adding it
-- to hours_counted would double every reporter who answered both questions
-- honestly.
--
-- It is counted on its own instead, and it deserves to be: leave is a finite
-- benefit an employed person cannot get back, and "this office costs the working
-- public N days of their annual leave" is a sharper sentence than any number of
-- hours. It is the one figure here a salaried reader feels immediately.

-- ---------------------------------------------------------------------------
-- reports
-- ---------------------------------------------------------------------------

alter table public.reports
  add column travel_hours integer check (travel_hours between 0 and 9999),
  add column wait_hours   integer check (wait_hours   between 0 and 9999),
  add column leave_days   integer check (leave_days   between 0 and 365);

comment on column public.reports.travel_hours is
  'Hours on the road, all trips combined. A PART of hours_lost, never an addition to it.';
comment on column public.reports.wait_hours is
  'Hours spent waiting at the office. A PART of hours_lost, never an addition to it.';
comment on column public.reports.leave_days is
  'Working days of leave the citizen had to spend. Counted separately from hours_counted on purpose: it is the same time, paid for out of a different account.';

-- The invariant that keeps the breakdown honest. Written so that a row giving
-- only the components is rejected rather than silently under-totalled: whoever
-- writes a part must write the whole.
alter table public.reports add constraint parts_within_hours check (
  coalesce(travel_hours, 0) + coalesce(wait_hours, 0) <= coalesce(hours_lost, 0)
);

-- A day of leave is a counted unit in its own right, so a report that measures
-- nothing else is still admissible on it.
alter table public.reports drop constraint has_a_unit;
alter table public.reports add constraint has_a_unit check (
  greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0)) > 0
  or coalesce(nullif(days_lost, 0), trips, 0) > 0
  or coalesce(hours_lost, 0) > 0
  or coalesce(leave_days, 0) > 0
  or coalesce(public_amount, 0) > 0
  or coalesce(people_affected, 0) > 0
);

-- ---------------------------------------------------------------------------
-- service_logs: the denominator carries the same three, or a rate cut by them
-- would be a rate over reports alone.
-- ---------------------------------------------------------------------------

alter table public.service_logs
  add column travel_hours integer check (travel_hours between 0 and 9999),
  add column wait_hours   integer check (wait_hours   between 0 and 9999),
  add column leave_days   integer check (leave_days   between 0 and 365);

alter table public.service_logs add constraint log_parts_within_hours check (
  coalesce(travel_hours, 0) + coalesce(wait_hours, 0) <= coalesce(hours_taken, 0)
);

-- ---------------------------------------------------------------------------
-- Views. APPENDED ONLY. CREATE OR REPLACE tolerates new columns at the end and
-- nothing else; reordering silently becomes a drop, taking the grants with it.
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
         abuse,
         travel_hours,
         wait_hours,
         leave_days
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
    coalesce(sum(hours_counted), 0)::bigint              as citizen_hours,
    count(*) filter (where abuse is not null and abuse <> 'none')::int as abused,
    -- Appended. The three below are what 0018 exists for.
    coalesce(sum(travel_hours), 0)::bigint               as travel_hours,
    coalesce(sum(wait_hours), 0)::bigint                 as wait_hours,
    coalesce(sum(leave_days), 0)::bigint                 as leave_days
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

create or replace view public.service_ledger with (security_invoker = true) as
  select
    'report'::text   as source,
    id, division_id, district_id, office_id,
    occurred_on, service_result, service_cost,
    charter_days, days_counted, official_fee, amount_paid, taka_lost,
    hours_counted, abuse,
    travel_hours, wait_hours, leave_days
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
    hours_counted, abuse,
    travel_hours, wait_hours, leave_days
  from public.service_logs
  where state in ('documented', 'corroborated', 'replied');

-- ---------------------------------------------------------------------------
-- Grants. Column grants fail closed: a new column is unreadable until named.
-- ---------------------------------------------------------------------------

grant select (travel_hours, wait_hours, leave_days) on public.reports to anon;
grant insert (travel_hours, wait_hours, leave_days) on public.reports to anon;

grant select (travel_hours, wait_hours, leave_days) on public.service_logs to anon;
grant insert (travel_hours, wait_hours, leave_days) on public.service_logs to anon;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- district_totals carries hours too.
--
-- /explore was printing "0 days" for the same reason the front page was: days
-- are only recorded when a whole day was lost, and a ledger of morning-long
-- counter visits has none. Fixing one page and not the other would leave the
-- site contradicting itself.
-- ---------------------------------------------------------------------------

create or replace view public.district_totals with (security_invoker = true) as
  select district_id,
         division_id,
         count(*)::integer                          as reports,
         coalesce(sum(taka_lost), 0::bigint)        as citizen_taka,
         coalesce(sum(days_counted), 0::bigint)     as citizen_days,
         coalesce(sum(public_amount), 0::numeric)::bigint as public_taka,
         coalesce(sum(people_affected), 0::bigint)  as people_affected,
         coalesce(sum(hours_counted), 0::bigint)    as citizen_hours,
         coalesce(sum(leave_days), 0::bigint)       as leave_days
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
  group by district_id, division_id;

notify pgrst, 'reload schema';
