-- flag_counts aggregates over flagger_hash, which anon deliberately has no
-- column grant on: it is pseudonymous and must never be readable. A
-- security_invoker view cannot read what its invoker cannot, so the view 401'd.
--
-- Running it as the owner is the correct boundary here rather than a workaround.
-- The view exists precisely to turn a column nobody may read into a number
-- everybody may read: it emits counts and never the hash itself.

drop view if exists public.flag_counts;

create view public.flag_counts as
  select report_id,
         reason,
         count(distinct flagger_hash)::int as flaggers,
         public.flag_threshold(reason)     as threshold,
         min(created_at)                   as first_flagged
  from public.flags
  where coalesce(upheld, true)
  group by report_id, reason;

revoke all on public.flag_counts from anon, authenticated;
grant select on public.flag_counts to anon;
