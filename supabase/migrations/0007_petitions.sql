-- Petitions: the escalation pipeline, and a victim count.
--
-- A ledger that only records is half a product. When one citizen is ignored by a
-- union parishad member, the remedy is to go to the UP chairman, then the UNO,
-- then the DC. Almost nobody knows that chain, and that ignorance is most of why
-- complaints die at the first desk. lib/registry/offices.ts encodes the ladder;
-- this table is the vehicle that climbs it.
--
-- The mechanic: people who faced the same issue sign one petition. At the
-- threshold it becomes submittable, addressed automatically to the next rung.
-- If that authority does not answer, it escalates again, one rung at a time.

create type petition_state as enum ('open', 'ready', 'submitted', 'answered', 'closed');

create table public.petitions (
  id          text primary key,
  created_at  timestamptz not null default now(),

  -- The originating report, when there is one. A petition can also stand alone,
  -- for a problem a whole village shares that no single person filed first.
  report_id   text references public.reports(id) on delete set null,

  -- Who the complaint is ABOUT, and which rung it is addressed TO. Both are
  -- registry ids, so a petition can never be aimed at an office that has no
  -- jurisdiction over the one at fault.
  office_id    text not null,
  addressed_to text not null,
  -- How far up the ladder this has already climbed. 0 is the first authority.
  rung         integer not null default 0 check (rung >= 0 and rung <= 8),

  division_id text not null,
  district_id text not null,
  upazila     text,

  title text not null check (char_length(title) between 8 and 160),
  body  text not null check (char_length(body) between 40 and 6000),

  state     petition_state not null default 'open',
  -- Signatures needed before it can be submitted. Low enough to be reachable in
  -- a village, high enough that one angry person is not a petition.
  threshold integer not null default 25 check (threshold between 5 and 10000),

  submitted_at timestamptz,
  answered_at  timestamptz,
  outcome      text
);

create index petitions_place_idx on public.petitions (district_id, state);
create index petitions_office_idx on public.petitions (office_id);

create table public.petition_signatures (
  id          text primary key,
  petition_id text not null references public.petitions(id) on delete cascade,
  created_at  timestamptz not null default now(),
  -- Same construction as the rate limiter and corroboration: HMAC of the client
  -- address under a daily-rotating pepper. Enough to stop one person signing
  -- fifty times, useless for identifying anyone, unlinkable after a day.
  signer_hash text not null,
  -- Optional, published. This is the "stat" a petition carries: not just how
  -- many people, but what each of them lost.
  note        text check (note is null or char_length(note) between 10 and 600),
  taka_lost   integer check (taka_lost >= 0),
  days_lost   integer check (days_lost between 0 and 3650)
);

create unique index petition_sign_once_idx on public.petition_signatures (petition_id, signer_hash);
create index petition_sign_idx on public.petition_signatures (petition_id);

-- Aggregates for the petition page and the escalation decision.
create view public.petition_totals with (security_invoker = true) as
  select p.id as petition_id,
         count(s.id)::int                             as signatures,
         coalesce(sum(s.taka_lost), 0)::bigint        as taka_lost,
         coalesce(sum(s.days_lost), 0)::bigint        as days_lost,
         p.threshold,
         (count(s.id) >= p.threshold)                 as ready
  from public.petitions p
  left join public.petition_signatures s on s.petition_id = p.id
  group by p.id, p.threshold;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.petitions           enable row level security;
alter table public.petition_signatures enable row level security;

-- Anyone may start one, and it starts open, unsubmitted, at the first rung.
create policy "anyone may start a petition"
  on public.petitions for insert to anon
  with check (
    state = 'open' and rung = 0
    and submitted_at is null and answered_at is null and outcome is null
  );

create policy "petitions are public"
  on public.petitions for select to anon using (true);

create policy "anyone may sign"
  on public.petition_signatures for insert to anon
  with check (exists (select 1 from public.petitions p where p.id = petition_id and p.state in ('open','ready')));

create policy "signatures are public"
  on public.petition_signatures for select to anon using (true);

-- Column grants. signer_hash is pseudonymous and stays out of anon's reach.
revoke all on public.petitions from anon, authenticated;
grant select (id, created_at, report_id, office_id, addressed_to, rung, division_id,
              district_id, upazila, title, body, state, threshold, submitted_at,
              answered_at, outcome) on public.petitions to anon;
grant insert (id, report_id, office_id, addressed_to, division_id, district_id,
              upazila, title, body, threshold) on public.petitions to anon;

revoke all on public.petition_signatures from anon, authenticated;
grant select (id, petition_id, created_at, note, taka_lost, days_lost) on public.petition_signatures to anon;
grant insert (id, petition_id, signer_hash, note, taka_lost, days_lost) on public.petition_signatures to anon;

revoke all on public.petition_totals from anon, authenticated;
grant select on public.petition_totals to anon;

-- ---------------------------------------------------------------------------
-- Victim count on the public totals.
--
-- One report is one person who came forward. Every corroboration is another
-- person saying the same thing happened to them. Together that is the number of
-- people this ledger can actually account for, which is a different and more
-- honest figure than people_affected: that one is an estimate of reach, this one
-- is a count of individuals who spoke.
-- ---------------------------------------------------------------------------

drop view if exists public.public_totals;
create view public.public_totals with (security_invoker = true) as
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
  where state <> 'unverified';

revoke all on public.public_totals from anon, authenticated;
grant select on public.public_totals to anon;
