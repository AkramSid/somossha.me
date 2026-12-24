-- Teach the campaign counter the word 'quick'.
--
-- /report/quick shipped, the layout beacon has been sending step='quick' for
-- it, and record_campaign's list never learned it, so every open of the short
-- form was dropped without an error. The funnel read "quick 0" and that looked
-- like nobody opening it. It meant nobody was counting.
--
-- Same function as 0029 with one word added. No new column, no visitor
-- identity, nothing backfilled: opens before this date are unknown, not zero.
create or replace function public.record_campaign(p_src text, p_step text)
returns void language plpgsql security definer set search_path = public as $$
declare v_src text; v_step text;
begin
  v_step := lower(coalesce(p_step, ''));
  if v_step not in ('land', 'report', 'quick', 'filed',
                    'where', 'what', 'count', 'proof', 'send') then
    return;
  end if;

  v_src := lower(coalesce(p_src, ''));
  if v_src !~ '^[a-z0-9_-]{1,24}$' then v_src := 'direct'; end if;

  insert into public.campaign_daily (day, src, step, hits)
  values (current_date, v_src, v_step, 1)
  on conflict (day, src, step) do update
    set hits = public.campaign_daily.hits + 1;
end $$;

revoke all on function public.record_campaign(text, text) from public, anon, authenticated;
