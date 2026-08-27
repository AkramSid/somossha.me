-- Policies and aggregates for publish-then-verify.
--
-- Two changes everywhere: an anonymous insert may now land PUBLISHED, and
-- 'hidden' has to be excluded from everything the public can see or count.
--
-- `state <> 'unverified'` was the old published test and it is now wrong in both
-- directions: it would let a flag-hidden report keep counting, and it was written
-- when 'unverified' was the only unpublished state. Every occurrence becomes an
-- explicit list of the states that count.

-- ---- reports: insert lands live ----
drop policy if exists "anonymous submission, unreviewed only" on public.reports;

create policy "anonymous submission publishes"
  on public.reports for insert to anon
  with check (
    -- Only the default. A submitter cannot arrive pre-corroborated, pre-ranked,
    -- or already marked resolved, and cannot set 'hidden' to pre-empt a flag.
    state = 'documented'
    and confirms = 0 and disputes = 0 and resolved = false
    and severity_base = 0 and reviewed_at is null and review_note is null
  );

drop policy if exists "public reads reviewed reports" on public.reports;
create policy "public reads visible reports"
  on public.reports for select to anon
  using (state in ('documented', 'corroborated', 'replied'));

-- ---- aggregates ----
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
    count(*) filter (where has_evidence)::int            as with_evidence
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

create or replace view public.district_totals with (security_invoker = true) as
  select district_id, division_id,
         count(*)::int                             as reports,
         coalesce(sum(taka_lost), 0)::bigint       as citizen_taka,
         coalesce(sum(days_counted), 0)::bigint    as citizen_days,
         coalesce(sum(public_amount), 0)::bigint   as public_taka,
         coalesce(sum(people_affected), 0)::bigint as people_affected
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
  group by district_id, division_id;

create or replace view public.office_totals with (security_invoker = true) as
  select office_id,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint  as public_taka,
         count(*) filter (where resolved)::int    as resolved,
         count(*) filter (where state = 'replied')::int as replied,
         count(*) filter (where has_evidence)::int as with_evidence
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
  group by office_id;

create or replace view public.category_totals with (security_invoker = true) as
  select c as category,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint  as public_taka
  from public.reports, unnest(categories) as c
  where state in ('documented', 'corroborated', 'replied')
  group by c;

create or replace view public.ranked_reports with (security_invoker = true) as
  select id, state, district_id, division_id, office_id, categories, subject,
         occurred_on, created_at, taka_lost, days_counted, public_amount,
         public_basis, people_affected, has_evidence, confirms, disputes, resolved,
         severity_base * greatest(0.35,
           1.0 / sqrt(1 + extract(epoch from (now() - occurred_on::timestamptz)) / 31536000.0)
         ) as rank_score
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

-- ---- evidence and corroboration follow the same visibility rule ----
drop policy if exists "attach evidence to published reports" on public.evidence;
create policy "attach evidence to visible reports"
  on public.evidence for insert to anon
  with check (
    state = 'pending' and review_note is null
    and exists (select 1 from public.reports r
                 where r.id = report_id and r.state in ('documented','corroborated','replied'))
  );

drop policy if exists "read approved evidence on published reports" on public.evidence;
create policy "read approved evidence on visible reports"
  on public.evidence for select to anon
  using (
    state = 'approved'
    and exists (select 1 from public.reports r
                 where r.id = report_id and r.state in ('documented','corroborated','replied'))
  );

drop policy if exists "corroborate published reports" on public.corroborations;
create policy "corroborate visible reports"
  on public.corroborations for insert to anon
  with check (exists (select 1 from public.reports r
                       where r.id = report_id and r.state in ('documented','corroborated','replied')));

/**
 * Evidence added by the reporter at submission is published straight away, for
 * the same reason reports are: nobody is on duty to approve it, and an evidence
 * queue that never drains means no report ever shows its receipt.
 *
 * Automated processing is what makes that defensible. Every image is re-encoded,
 * so EXIF and GPS are gone before storage. Faces and PDF metadata are NOT
 * machine-checked, which is exactly why 'shows_face' trips the circuit breaker
 * at two flags.
 */
alter table public.evidence alter column state set default 'approved';

-- A petition may be raised from any visible report.
create or replace view public.petition_totals with (security_invoker = true) as
  select
    p.id                                              as petition_id,
    p.threshold,
    count(s.id)::int                                  as direct_signatures,
    (case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end)::int as inherited_support,
    (count(s.id) + case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end)::int as signatures,
    (coalesce(sum(s.taka_lost), 0) + coalesce(r.taka_lost, 0))::bigint    as taka_lost,
    (coalesce(sum(s.days_lost), 0) + coalesce(r.days_counted, 0))::bigint as days_lost,
    (count(s.id) + case when r.id is null then 0 else 1 + coalesce(r.confirms, 0) end) >= p.threshold as ready
  from public.petitions p
  left join public.petition_signatures s on s.petition_id = p.id
  left join public.reports r
    on r.id = p.report_id and r.state in ('documented','corroborated','replied')
  group by p.id, p.threshold, r.id, r.confirms, r.taka_lost, r.days_counted;

revoke all on public.public_totals, public.district_totals, public.office_totals,
              public.category_totals, public.ranked_reports, public.petition_totals
  from anon, authenticated;
grant select on public.public_totals, public.district_totals, public.office_totals,
                public.category_totals, public.ranked_reports, public.petition_totals to anon;
