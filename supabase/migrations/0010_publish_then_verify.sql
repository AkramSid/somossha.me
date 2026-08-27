-- Publish-then-verify.
--
-- The old model held every report until a human reviewed it. There is no human.
-- A queue nobody staffs does not protect anyone; it guarantees the counter reads
-- zero forever, and a ledger that never publishes is not a ledger.
--
-- But the review step was never only about quality. It was the editorial
-- diligence defence: under the Cyber Security Ordinance 2025 the liability sits
-- on the OPERATOR, not the reporter, and "no personal names, no faces" was
-- enforced there. Deleting it outright would remove the operator's main shield.
--
-- So the control moves rather than disappearing. Automated gates run before
-- publication (magic-byte sniffing, forced re-encode, EXIF stripped, rate
-- limits). Truth is settled by corroboration. And the legally dangerous cases
-- get a CIRCUIT BREAKER: a small number of flags pulls a report out of public
-- view automatically, without waiting for anyone to be on duty.
--
-- The thresholds are deliberately asymmetric. "Names a person" and "shows a
-- face" trip at 2 because those are the operator's legal exposure and the cost
-- of being wrong is a takedown that can be reversed. "This is false" needs 5,
-- because a low bar there hands anyone with two accounts a delete button for
-- reports about their own office.

alter type post_state add value if not exists 'hidden';

COMMIT;

-- New reports go live. `hidden` is where the circuit breaker puts them.
alter table public.reports alter column state set default 'documented';

create type flag_reason as enum (
  'names_person',   -- a person is named. legal exposure, low threshold
  'shows_face',     -- a face is visible in evidence. same
  'false_claim',    -- untrue. needs a note, higher threshold
  'duplicate',
  'abusive',
  'other'
);

create table public.flags (
  id          text primary key,
  report_id   text not null references public.reports(id) on delete cascade,
  created_at  timestamptz not null default now(),
  reason      flag_reason not null,
  -- The evidence for the flag. Required for false_claim: an unexplained "this is
  -- untrue" is just a vote against a report someone dislikes.
  note        text check (note is null or char_length(note) between 10 and 1000),
  link        text check (link is null or char_length(link) <= 500),
  -- Same construction as the rate limiter: HMAC of the client address under a
  -- pepper that rotates daily. Stops one person flagging fifty times without
  -- recording who they are.
  flagger_hash text not null,
  -- Set when a human has looked and decided. Null means nobody has yet.
  upheld      boolean,
  handled_at  timestamptz,

  constraint false_claim_needs_a_note check (
    reason <> 'false_claim' or (note is not null and char_length(note) >= 10)
  )
);

create unique index flags_once_idx on public.flags (report_id, flagger_hash, reason);
create index flags_report_idx on public.flags (report_id);
create index flags_open_idx on public.flags (created_at desc) where upheld is null;

-- How many distinct flaggers of each reason it takes to pull a report.
create or replace function public.flag_threshold(r flag_reason) returns integer
language sql immutable as $$
  select case r
    when 'names_person' then 2
    when 'shows_face'   then 2
    when 'abusive'      then 3
    when 'false_claim'  then 5
    when 'duplicate'    then 5
    else 6
  end
$$;

/**
 * The circuit breaker. Runs on every flag; hides the report the moment any single
 * reason crosses its own threshold.
 *
 * Recomputes rather than incrementing, so a withdrawn or deleted flag cannot
 * leave a report hidden on a count that no longer exists.
 */
create or replace function public.apply_flags() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid  text := coalesce(new.report_id, old.report_id);
  trip boolean;
begin
  select exists (
    select 1 from public.flags f
    where f.report_id = rid and coalesce(f.upheld, true)
    group by f.reason
    having count(distinct f.flagger_hash) >= public.flag_threshold(f.reason)
  ) into trip;

  update public.reports r
     set state = case
       when trip then 'hidden'::post_state
       -- Only lift the hide automatically. A report a human moved to
       -- 'unverified' stays there.
       when r.state = 'hidden' then 'documented'::post_state
       else r.state
     end
   where r.id = rid;

  return null;
end $$;

create trigger flags_apply_trg
  after insert or update or delete on public.flags
  for each row execute function public.apply_flags();

-- ---------------------------------------------------------------------------
-- Public visibility
-- ---------------------------------------------------------------------------

alter table public.flags enable row level security;

create policy "anyone may flag a visible report"
  on public.flags for insert to anon
  with check (
    upheld is null and handled_at is null
    and exists (select 1 from public.reports r where r.id = report_id and r.state <> 'unverified')
  );

-- Flags are PUBLIC. The whole point is that a reader can see a report has been
-- challenged and why, rather than trusting an invisible moderator.
create policy "flags are public" on public.flags for select to anon using (true);

revoke all on public.flags from anon, authenticated;
grant select (id, report_id, created_at, reason, note, link, upheld, handled_at) on public.flags to anon;
grant insert (id, report_id, reason, note, link, flagger_hash) on public.flags to anon;

create view public.flag_counts with (security_invoker = true) as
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

-- The public inventory: what is currently pulled, and why.
create view public.hidden_reports with (security_invoker = true) as
  select r.id, r.subject, r.district_id, r.office_id, r.created_at,
         (select array_agg(distinct f.reason::text) from public.flags f
           where f.report_id = r.id and coalesce(f.upheld, true)) as reasons,
         (select count(distinct f.flagger_hash) from public.flags f
           where f.report_id = r.id and coalesce(f.upheld, true))::int as flaggers
  from public.reports r
  where r.state = 'hidden';

revoke all on public.hidden_reports from anon, authenticated;
grant select on public.hidden_reports to anon;
