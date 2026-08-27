-- Somossha 0016: the actual cells of the service grid.
--
-- 0014 shipped the two marginals and the single clean corner, on the reasoning
-- that the interior should not be invented. Correct instinct, wrong conclusion:
-- the interior does not have to be invented, it can simply be counted. Rendering
-- it as a table of placeholder dots was worse than either option, because a grid
-- whose cells are all "·" teaches the reader nothing and looks broken.
--
-- One row per occupied cell. Absent combinations are absent rather than zero,
-- and the consumer fills the gaps with 0, so this view stays small no matter how
-- the ledger grows.

create view public.service_grid with (security_invoker = true) as
  select
    service_result,
    service_cost,
    count(*)::int                                as n,
    count(*) filter (where source = 'report')::int as from_reports,
    count(*) filter (where source = 'log')::int    as from_logs
  from public.service_ledger
  group by service_result, service_cost;

revoke all on public.service_grid from anon, authenticated;
grant select on public.service_grid to anon;
