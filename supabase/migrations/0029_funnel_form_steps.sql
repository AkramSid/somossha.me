-- Per-step counters for the report wizard.
--
-- WHY THIS EXISTS. 219 visitors have landed, 19 opened the report form, and not
-- one report has ever been filed through it. 0028's three counters can say that
-- much and then stop: they cannot say whether the 19 read the first question and
-- left, or wrote the whole account and balked at being asked for a photo of a
-- receipt. Those two failures have nothing in common and no shared fix, and
-- guessing between them is how a form gets redesigned in the wrong place.
--
-- THE PRIVACY CONSTRAINT IS 0028'S, UNCHANGED, and it is the reason this is six
-- more counters rather than a session. No hash, no session id, no ordering, no
-- timestamp finer than a day. A reporter's progress through the form is exactly
-- the trail this project promises not to keep: "reached the evidence step at
-- 14:02 and filed at 14:05" identifies a person to anyone holding the report.
--
-- So a drop-off stays a ratio between two counters and never a path. Because
-- every step is a subset of the one before it, the ratios still answer the
-- question: `proof` over `count` is the share who got past the money and days
-- and then faced the upload.
--
-- The steps are the wizard's own ids, in order: where, what, count, proof,
-- send. They are recorded on ARRIVAL at a step, and the client records each at
-- most once per tab, so paging back and forth cannot inflate one.
--
-- THE FIRST WIZARD STEP, `kind`, IS DELIBERATELY ABSENT. The form opens on it,
-- so it would count exactly what 'report' already counts, and two names for one
-- number is how a funnel starts disagreeing with itself. 'report' IS the kind
-- step; the full funnel reads land, report, where, what, count, proof, send,
-- filed.
create or replace function public.record_campaign(p_src text, p_step text)
returns void language plpgsql security definer set search_path = public as $$
declare v_src text; v_step text;
begin
  v_step := lower(coalesce(p_step, ''));
  -- 'land', 'report' and 'filed' keep 0028's meanings exactly. 'report' stays
  -- the count of form opens, so it remains the denominator for 'kind' below and
  -- every existing row keeps counting the same thing it always did.
  if v_step not in ('land', 'report', 'filed',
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
