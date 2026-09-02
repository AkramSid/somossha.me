-- Campaign attribution and a three-step funnel.
--
-- WHY THIS EXISTS. 3,197 letters and 11 pitches have gone out and not one of
-- them can be tied to a single visit, because every letter links to bare
-- https://somossha.me with no marker. The first push aimed at citizens rather
-- than at offices should not land in the same blind spot.
--
-- NO VISITOR IDENTITY, DELIBERATELY, and this is the whole design constraint
-- rather than a nicety. `visits` already carries a per-day hashed visitor, and
-- the obvious way to build a funnel is to record which pages that hash touched.
-- That would be a table saying "this visitor read the report form, and minutes
-- later a report was filed", on a site whose entire promise to a reporter is
-- that nobody can work out it was them. So this table has no hash, no session,
-- no timestamp finer than a day, and no path. It answers "how many, from which
-- campaign, reached which step" and cannot answer "who".
--
-- The consequence is accepted on purpose: the steps cannot be joined into a
-- per-person journey, so a drop-off here is a ratio between two counters and
-- never a trail. That is the correct trade for this project.
create table public.campaign_daily (
  day   date   not null default current_date,
  -- Where the visitor came from, from `?src=` on the inbound link. Free text
  -- from the URL, so it is validated hard below before it ever reaches a row.
  src   text   not null,
  -- 'land'   any page opened, including the form itself
  -- 'report' the report form opened. A SUBSET of 'land', never an alternative
  --          to it: campaign links often point straight at the form, and if
  --          that recorded 'report' alone every ratio would divide by zero
  --          exactly when the campaign was working.
  -- 'filed'  a report actually written, recorded server-side on insert success
  step  text   not null,
  hits  bigint not null default 0,
  primary key (day, src, step)
);

alter table public.campaign_daily enable row level security;
revoke all on public.campaign_daily from anon, authenticated;

-- VALIDATES RATHER THAN TRUSTS. `src` arrives from a query string, which means
-- it arrives from anyone, and it is a primary key component. Without the
-- charset check a visitor could write arbitrary text into a key column and mint
-- unlimited distinct rows by varying it. Anything that fails the check is
-- counted as 'direct' rather than dropped, so a malformed marker costs the
-- attribution of that visit and never the visit itself.
create or replace function public.record_campaign(p_src text, p_step text)
returns void language plpgsql security definer set search_path = public as $$
declare v_src text; v_step text;
begin
  v_step := lower(coalesce(p_step, ''));
  if v_step not in ('land', 'report', 'filed') then return; end if;

  v_src := lower(coalesce(p_src, ''));
  if v_src !~ '^[a-z0-9_-]{1,24}$' then v_src := 'direct'; end if;

  insert into public.campaign_daily (day, src, step, hits)
  values (current_date, v_src, v_step, 1)
  on conflict (day, src, step) do update
    set hits = public.campaign_daily.hits + 1;
end $$;

revoke all on function public.record_campaign(text, text) from public, anon, authenticated;
