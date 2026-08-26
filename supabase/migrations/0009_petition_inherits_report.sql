-- A petition raised from a report starts with the people already behind it.
--
-- Someone volunteering to carry a case to the UNO should not have to re-collect
-- support that already exists. If a report has a reporter and nine people who
-- confirmed the same thing happened to them, that is ten citizens aligned before
-- anyone signs the petition, and the petition should say so.
--
-- Counted, never merged: `signatures` is direct signatures plus inherited
-- support, and both parts stay visible so the page can show where the number
-- came from. A single opaque total would be unauditable, which is the failure
-- this whole project exists to complain about.

drop view if exists public.petition_totals;

create view public.petition_totals with (security_invoker = true) as
  select
    p.id                                              as petition_id,
    p.threshold,
    count(s.id)::int                                  as direct_signatures,
    -- the reporter, plus everyone who corroborated
    (case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end)::int as inherited_support,
    (count(s.id) + case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end)::int as signatures,
    (coalesce(sum(s.taka_lost), 0) + coalesce(r.taka_lost, 0))::bigint    as taka_lost,
    (coalesce(sum(s.days_lost), 0) + coalesce(r.days_counted, 0))::bigint as days_lost,
    (count(s.id) + case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end) >= p.threshold as ready
  from public.petitions p
  left join public.petition_signatures s on s.petition_id = p.id
  -- Only a PUBLISHED report may lend its support. Inheriting from an unreviewed
  -- one would leak that it exists, which RLS on reports deliberately hides.
  left join public.reports r on r.id = p.report_id and r.state <> 'unverified'
  group by p.id, p.threshold, r.id, r.confirms, r.taka_lost, r.days_counted;

revoke all on public.petition_totals from anon, authenticated;
grant select on public.petition_totals to anon;
