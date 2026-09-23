-- Somossha: US county geography.
--
-- 0031 gave the US edition a state, by reusing `district_id` (aliased
-- `state_id` in `state_totals_us`) — the direct analog of BD's division→
-- district split. A state alone is too coarse for the same reason a BD
-- division alone was: "New York" covers a report against a county clerk in
-- Buffalo and one against a county clerk in Montauk, four hundred miles apart,
-- as if they were the same place. The county is the next closed tier down,
-- the US analog of the BD district. The municipality/city below that stays
-- free text — the `upazila` pattern — because `lib/registry/us-counties.ts`
-- ships one representative city per county, not an exhaustive municipality
-- list, and a report should never be blocked by a picker that does not have
-- the citizen's town in it.
--
-- WHY REUSE `upazila` FOR CITY RATHER THAN A NEW COLUMN. It is already a
-- nullable free-text column with no BD-specific constraint on it, added in
-- 0003 with the same "no vetted registry yet" reasoning this migration
-- restates for the US municipality tier. One column, two countries, each
-- read through its own country-scoped view — the same trick 0031 already
-- plays on `district_id`.
--
-- No grant changes here. Anon has no `county_id` in its select/insert column
-- list yet, the same way `country` itself was never added to the 0003 grants:
-- there is no US report form to submit through, so there is nothing to write.
-- The grant is the US report form's migration to make, not this one's.

alter table public.reports
  add column county_id text;

create index reports_county_idx on public.reports (county_id) where country = 'us';

-- The US analog of `district_totals`: state_id takes district_id's place
-- (0031), county_id is the new second grouping key in place of division_id.
create or replace view public.county_totals_us with (security_invoker = true) as
  select district_id as state_id, county_id,
         count(*)::int                                  as reports,
         coalesce(sum(taka_lost), 0)::bigint            as citizen_dollars,
         coalesce(sum(days_counted), 0)::bigint         as citizen_days,
         coalesce(sum(public_amount), 0)::bigint        as public_dollars,
         coalesce(sum(people_affected), 0)::bigint      as people_affected
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and country = 'us'
  group by district_id, county_id;

grant select on public.county_totals_us to anon;
