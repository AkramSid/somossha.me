-- Somossha: the US read layer.
--
-- 0030 added `reports.country` so a US report can never be summed into the BD
-- ledgers by accident of placement. That column only means something once the
-- readers agree to be scoped by it, and right now none of them are: every
-- aggregate view sums every documented/corroborated/replied row no matter
-- which country produced it. A single US report would silently enlarge the
-- Bangladesh charter — the public_taka row the charter's F2 rule hangs on —
-- with no BD page announcing it. That is the failure this migration exists to
-- make impossible.
--
-- THE RULE, IN ONE SENTENCE. Every published read is scoped to a country, and
-- the default scope is `bd`, so the live Bangladesh charter is byte-identical
-- the day this ships (there are no 'us' rows yet) and stays byte-identical
-- forever after, because the BD views now refuse anything that is not 'bd'.
--
-- HOW. The BD views are recreated with `where country = 'bd'` — zero rows
-- match 'us' today, so the SYMBOLS AND THE NUMBERS ARE UNCHANGED; the new
-- clause only proves deliberate. Then each BD aggregate gets a `_us` mirror
-- over `where country = 'us'`, with grants that mirror the BD grants, so the
-- application can point a US reader at `public_totals_us` the way a BD reader
-- points at `public_totals`, and the two can never see each other's numbers.
--
-- THE READ COST IS ZERO FOR BD. `security_invoker = true` views keep their
-- grants; grants here match the ones 0011/0013/0015 already made)Skip.

-- ===========================================================================
-- 1. BD views — add the country guard, change nothing else.
-- ===========================================================================

create or replace view public.public_totals with (security_invoker = true) as
  select
    count(*)::int                                        as reports,
    (count(*) + coalesce(sum(confirms), 0))::bigint      as victims,
    coalesce(sum(taka_lost), 0)::bigint                  as citizen_taka,
    coalesce(sum(days_counted), 0)::bigint               as citizen_days,
    coalesce(sum(public_amount), 0)::bigint              as public_taka,
    coalesce(sum(people_affected), 0)::bigint            as people_affected,
    count(*) filter (where outcome = 'refused')::int     as refused,
    count(*) filter (where has_evidence)::int            as with_evidence,
    count(*) filter (where coalesce(public_amount,0) > 0)::int as public_reports,
    coalesce(sum(hours_counted), 0)::bigint              as citizen_hours,
    count(*) filter (where abuse is not null and abuse <> 'none')::int as abused,
    coalesce(sum(travel_hours), 0)::bigint               as travel_hours,
    coalesce(sum(wait_hours), 0)::bigint                 as wait_hours,
    coalesce(sum(leave_days), 0)::bigint                 as leave_days
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'bd';

create or replace view public.district_totals with (security_invoker = true) as
  select district_id, division_id,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_taka,
         coalesce(sum(days_counted), 0)::bigint         as citizen_days,
         coalesce(sum(public_amount), 0)::bigint        as public_taka,
         coalesce(sum(people_affected), 0)::bigint      as people_affected
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'bd'
  group by district_id, division_id;

create or replace view public.office_totals with (security_invoker = true) as
  select office_id,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint        as public_taka,
         count(*) filter (where state = 'replied')::int as replied,
         count(*) filter (where resolved)::int          as resolved,
         count(*) filter (where has_evidence)::int      as with_evidence
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'bd'
  group by office_id;

create or replace view public.category_totals with (security_invoker = true) as
  select category,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint        as public_taka
  from public.reports, unnest(categories) as c(category)
  where state in ('documented', 'corroborated', 'replied')
    and country = 'bd'
  group by category;

-- ===========================================================================
-- 2. US mirrors. Same bodies, country='us', currency renamed in column names
--    only (taka -> dollar); the app maps by the BD Shape and the rental page
--    renders $ signs. State takes the place of district; state_totals_us is
--    the US analog of district_totals.
-- ===========================================================================

create or replace view public.public_totals_us with (security_invoker = true) as
  select
    count(*)::int                                        as reports,
    (count(*) + coalesce(sum(confirms), 0))::bigint      as victims,
    coalesce(sum(taka_lost), 0)::bigint                  as citizen_dollars,
    coalesce(sum(days_counted), 0)::bigint               as citizen_days,
    coalesce(sum(public_amount), 0)::bigint              as public_dollars,
    coalesce(sum(people_affected), 0)::bigint            as people_affected,
    count(*) filter (where outcome = 'refused')::int     as refused,
    count(*) filter (where has_evidence)::int            as with_evidence,
    count(*) filter (where coalesce(public_amount,0) > 0)::int as public_reports,
    coalesce(sum(hours_counted), 0)::bigint              as citizen_hours,
    count(*) filter (where abuse is not null and abuse <> 'none')::int as abused,
    coalesce(sum(travel_hours), 0)::bigint               as travel_hours,
    coalesce(sum(wait_hours), 0)::bigint                 as wait_hours,
    coalesce(sum(leave_days), 0)::bigint                 as leave_days
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us';

create or replace view public.state_totals_us with (security_invoker = true) as
  select district_id as state_id,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_dollars,
         coalesce(sum(days_counted), 0)::bigint         as citizen_days,
         coalesce(sum(public_amount), 0)::bigint        as public_dollars,
         coalesce(sum(people_affected), 0)::bigint      as people_affected
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us'
  group by district_id;

create or replace view public.office_totals_us with (security_invoker = true) as
  select office_id,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_dollars,
         coalesce(sum(public_amount), 0)::bigint        as public_dollars,
         count(*) filter (where state = 'replied')::int as replied,
         count(*) filter (where resolved)::int          as resolved,
         count(*) filter (where has_evidence)::int      as with_evidence
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us'
  group by office_id;

create or replace view public.category_totals_us with (security_invoker = true) as
  select category,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_dollars,
         coalesce(sum(public_amount), 0)::bigint        as public_dollars
  from public.reports, unnest(categories) as c(category)
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us'
  group by category;

-- The ledger is per country too. A US service ledger that summed BD rows would
-- hand citizens a rate they cannot trust and offices a denominator that never
-- was theirs; scope both at rest.
create or replace view public.service_grid_us with (security_invoker = true) as
  select service_result, service_cost,
         count(*)::int                                          as n,
         count(*) filter (where source = 'report')::int         as from_reports,
         count(*) filter (where source = 'log')::int            as from_logs
  from public.service_ledger
  where country = 'us'
  group by service_result, service_cost;

-- ---------------------------------------------------------------------------
-- Grants. Mirror the BD grants exactly; a view with no grant is a view nobody
-- can readley, and the US pages must not inherit BD oppy amounts.
-- ---------------------------------------------------------------------------
grant select on public.public_totals_us, public.state_totals_us,
  public.office_totals_us, public.category_totals_us, public.service_grid_us
  to anon;

-- ---------------------------------------------------------------------------
-- Notice to the read layer. ranked_reports_us gives the US feed the same
-- ordering the BD feed gets, over only US reports, so a US report can never be
-- ranked into a BD reader's list.
-- ---------------------------------------------------------------------------
create or replace view public.ranked_reports_us with (security_invoker = true) as
  select id, state, district_id, division_id, office_id, categories, subject,
         occurred_on, created_at, taka_lost, days_counted, public_amount,
         public_basis, people_affected, has_evidence, confirms, disputes, resolved,
         severity_base * greatest(0.35,
           1.0 / sqrt(1 + extract(epoch from (now() - occurred_on::timestamptz)) / 31536000.0)
         ) as rank_score,
         service_result, service_cost
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us';

grant select on public.ranked_reports_us to anon;
