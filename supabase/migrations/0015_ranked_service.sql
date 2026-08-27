-- Somossha 0015: carry the service outcome through to the feed.
--
-- 0014 put service_result and service_cost on `reports`, but the front page and
-- the peek read `ranked_reports`, never the table, so neither could show whether
-- the person actually got served. That is the single most useful thing a reader
-- can learn at a glance, and it was one join away from being invisible.
--
-- CREATE OR REPLACE VIEW can add columns as long as the existing ones keep their
-- names, types and order, so the two are appended at the end rather than slotted
-- in beside the other report fields. Anything else drops and recreates the view,
-- which would take its grants with it.

create or replace view public.ranked_reports with (security_invoker = true) as
  select id, state, district_id, division_id, office_id, categories, subject,
         occurred_on, created_at, taka_lost, days_counted, public_amount,
         public_basis, people_affected, has_evidence, confirms, disputes, resolved,
         severity_base * greatest(0.35,
           1.0 / sqrt(1 + extract(epoch from (now() - occurred_on::timestamptz)) / 31536000.0)
         ) as rank_score,
         service_result,
         service_cost
  from public.reports
  where state in ('documented', 'corroborated', 'replied');

-- Replacing a view keeps its grants, but state them anyway: this file should be
-- runnable on a fresh database without depending on 0011 having granted first.
grant select on public.ranked_reports to anon;
