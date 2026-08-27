-- Make the flag inventory actually public.
--
-- Two faults, both found by testing rather than by reading:
--
-- 1. flag_counts calls flag_threshold(), and anon had no EXECUTE on it, so the
--    whole view 401'd.
--
-- 2. hidden_reports was security_invoker, so it ran as anon, whose SELECT policy
--    on reports excludes hidden rows. It returned an empty list forever: the one
--    view whose entire job is to show hidden reports could not see them.
--
-- The fix for (2) is to run it as the owner, which makes the VIEW the access
-- control rather than the row policy. That is only safe because of what it
-- omits: the subject and narrative are NOT exposed. A report pulled for naming a
-- person would otherwise have that name republished on the transparency page
-- that exists to explain why it was pulled.

grant execute on function public.flag_threshold(flag_reason) to anon;

drop view if exists public.hidden_reports;

create view public.hidden_reports as
  select
    r.id,
    -- Deliberately no subject and no narrative. What is public here is THAT a
    -- report was pulled and WHY, never the content that got it pulled.
    r.district_id,
    r.division_id,
    r.office_id,
    r.created_at,
    (select array_agg(distinct f.reason::text order by f.reason::text)
       from public.flags f where f.report_id = r.id and coalesce(f.upheld, true)) as reasons,
    (select count(distinct f.flagger_hash)
       from public.flags f where f.report_id = r.id and coalesce(f.upheld, true))::int as flaggers,
    (select min(f.created_at)
       from public.flags f where f.report_id = r.id) as first_flagged
  from public.reports r
  where r.state = 'hidden';

revoke all on public.hidden_reports from anon, authenticated;
grant select on public.hidden_reports to anon;

-- A counter for the banner: how many reports are currently pulled.
create or replace view public.moderation_totals with (security_invoker = true) as
  select
    (select count(*) from public.hidden_reports)::int as hidden,
    (select count(distinct report_id) from public.flags where coalesce(upheld, true))::int as flagged;

revoke all on public.moderation_totals from anon, authenticated;
grant select on public.moderation_totals to anon;
