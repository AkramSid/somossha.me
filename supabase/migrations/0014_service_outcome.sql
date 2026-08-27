-- Somossha 0014: separate the SERVICE outcome from the PAYMENT outcome,
-- and give the ledger a denominator it can defend.
--
-- ---------------------------------------------------------------------------
-- Why this migration exists
-- ---------------------------------------------------------------------------
--
-- `outcome` (paid / refused / pending / na) answers "what happened to the
-- DEMAND". It cannot answer "did the citizen get the service", which is a
-- different axis entirely. Today a person who paid and got their licence and a
-- person who paid and was still turned away are the same row, and the single
-- most useful cell in the table, REFUSED TO PAY AND STILL GOT SERVED, does not
-- exist anywhere.
--
-- So: two orthogonal columns.
--
--   service_result  did you end up with the service?
--   service_cost    what did it take to get it?
--
-- The cross-product is the measurement grid:
--
--                | nothing | runaround | refused | money | other
--   received     |  CLEAN  |           |         |       |
--   pending      |         |           |         |       |
--   denied       |         |           |         |       |
--   abandoned    |         |           |         |       |
--
-- ---------------------------------------------------------------------------
-- The denominator problem, and why service_logs exists
-- ---------------------------------------------------------------------------
--
-- A rate computed over `reports` alone is not a rate about Bangladesh. It is
-- the composition of a complaint box: nobody files a report to say the trade
-- licence took an hour and cost the printed fee. Publishing "X% did not receive
-- service" over that denominator is the same class of error the three-ledger
-- rule already forbids (see lib/model/ledger.ts), and it fails on first audit.
--
-- Both benchmarks this project will be measured against pick their denominator
-- deliberately and neither uses complainants:
--
--   * SDG 16.5.1 is the proportion among persons who had AT LEAST ONE CONTACT
--     with a public official.
--   * TIB's national household survey reports among households that SOUGHT A
--     SERVICE in that sector (81.6% met corruption, 63.6% forced to pay).
--
-- `service_logs` is our version of that denominator: a short entry for a visit
-- that carried no accusation, including the ones that went fine. It is a
-- SEPARATE TABLE, not a flag on `reports`, for three reasons:
--
--   1. `reports` requires at least one counted unit (has_a_unit), at least one
--      category, and a 40-character narrative. A clean visit has none of those.
--   2. `reports` carries flags, severity, corroboration and petitions. A visit
--      that went fine is not an accusation and must not inherit that machinery.
--   3. Keeping them apart means a flood of fake "it went fine" entries can
--      never dilute a published loss figure. It can only move a rate, which is
--      always published next to its own N.
--
-- KNOWN LIMITATION, stated rather than hidden: service_logs is still
-- self-selected. It widens the denominator from complainants to volunteers, not
-- to the population. Every rate derived from it must be labelled "among
-- reported service attempts" and must never be presented as a population rate.
-- See ARCHITECTURE.md § Rates and denominators.
--
-- ---------------------------------------------------------------------------
-- Citizen's Charter gap
-- ---------------------------------------------------------------------------
--
-- Every public office in Bangladesh is required to display a সিটিজেন চার্টার
-- stating, per service, the official fee and the official number of days.
-- `official_fee` already captures the money half, and taka_lost is the money
-- gap. `charter_days` captures the time half, so days_counted - charter_days is
-- the time gap: "promised ৭ দিন, took ৪৫". Reporter-stated, exactly like
-- official_fee, because there is no machine-readable charter registry to join
-- against and a dropdown built from guesses is worse than the citizen's own
-- reading of the board on the wall.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
-- Type names are prefixed svc_ so they cannot be confused with the columns that
-- use them when reading \d output.

create type svc_result as enum ('received', 'pending', 'denied', 'abandoned');
create type svc_cost   as enum ('nothing', 'runaround', 'refused', 'money', 'other');

-- ---------------------------------------------------------------------------
-- reports: the two new axes, plus the charter promise
-- ---------------------------------------------------------------------------
-- All three are NULLABLE and stay that way. The table already holds rows filed
-- before these questions existed, and inventing an answer for them would put a
-- guess into a published rate. Every view below counts only rows that actually
-- answered, and every rate is published next to that N.

alter table public.reports
  add column service_result svc_result,
  add column service_cost   svc_cost,
  add column charter_days   integer check (charter_days between 0 and 3650);

comment on column public.reports.service_result is
  'Did the citizen end up with the service? Orthogonal to `outcome`, which is about the demand.';
comment on column public.reports.service_cost is
  'What it took: nothing beyond the printed fee, runaround (ধরনা), refused the demand, money, or something other than money.';
comment on column public.reports.charter_days is
  'Days the office''s Citizen''s Charter promises for this service, as read by the reporter.';

-- ---------------------------------------------------------------------------
-- service_logs: the denominator table
-- ---------------------------------------------------------------------------
-- Deliberately NOT in this table, exactly as in `reports`: ip, user agent,
-- session, email, name. A column that does not exist cannot be subpoenaed.
--
-- There is also no `categories`, no `narrative` and no evidence. This table
-- makes no accusation about anybody. It records that someone went to an office
-- for something and says how it went. That is the entire scope, and keeping the
-- scope that small is what makes it safe to publish without review.

create table public.service_logs (
  id          text primary key,
  created_at  timestamptz not null default now(),
  state       post_state  not null default 'documented',

  division_id text not null,
  district_id text not null,
  upazila     text,
  office_id   text not null,

  -- What they went for. Free text, short, and never a person.
  service     text check (service is null or char_length(service) between 2 and 120),
  occurred_on date not null check (occurred_on <= current_date),

  service_result svc_result not null,
  service_cost   svc_cost   not null,

  visits       integer check (visits between 0 and 500),
  days_taken   integer check (days_taken between 0 and 3650),
  charter_days integer check (charter_days between 0 and 3650),
  official_fee integer check (official_fee >= 0),
  amount_paid  integer check (amount_paid  >= 0),

  -- Optional one-liner. Bounded well below the reports narrative on purpose:
  -- this is a log entry, and a long free-text field here would become an
  -- unreviewed publishing surface that bypasses the reports table's flag
  -- machinery entirely.
  note text check (note is null or char_length(note) between 2 and 280),

  -- Same rule as reports, same reason: the money gap is the overcharge above
  -- the printed fee, never the gross payment.
  taka_lost integer generated always as
    (greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0))) stored,
  -- A visit with no stated duration counts as one day. Conservative, and
  -- identical to days_counted on reports so the two can be unioned honestly.
  days_counted integer generated always as
    (coalesce(nullif(days_taken, 0), visits, 0)) stored
);

comment on table public.service_logs is
  'One reported encounter with a public office, including the ones that went fine. This is the denominator for every rate on the site. Self-selected: never present a rate from it as a population rate.';

create index service_logs_public_idx   on public.service_logs (state, created_at desc);
create index service_logs_office_idx   on public.service_logs (office_id)   where state <> 'unverified';
create index service_logs_district_idx on public.service_logs (district_id) where state <> 'unverified';

-- ---------------------------------------------------------------------------
-- service_ledger: reports and logs in one shape
-- ---------------------------------------------------------------------------
-- The union is the denominator. `source` is kept on every row so any consumer
-- can split them back apart, and so a chart can always show how much of a rate
-- comes from complaints versus from volunteered logs. Losing that column would
-- make the rate unauditable.

create view public.service_ledger with (security_invoker = true) as
  select
    'report'::text   as source,
    id, division_id, district_id, office_id,
    occurred_on, service_result, service_cost,
    charter_days, days_counted, official_fee, amount_paid, taka_lost
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
    and service_result is not null
    and service_cost   is not null
  union all
  select
    'log'::text      as source,
    id, division_id, district_id, office_id,
    occurred_on, service_result, service_cost,
    charter_days, days_counted, official_fee, amount_paid, taka_lost
  from public.service_logs
  where state in ('documented', 'corroborated', 'replied');

-- ---------------------------------------------------------------------------
-- The headline rates
-- ---------------------------------------------------------------------------
-- Counts only. No ratio is computed in SQL, because a ratio without its
-- denominator beside it is exactly how "X% of Bangladeshis" gets quoted from a
-- number that never meant that. The application divides, and the component that
-- renders a percentage is required to render `attempts` with it.

create view public.service_outcome_totals with (security_invoker = true) as
  select
    count(*)::int                                                      as attempts,
    count(*) filter (where source = 'report')::int                     as from_reports,
    count(*) filter (where source = 'log')::int                        as from_logs,

    -- did they get it
    count(*) filter (where service_result = 'received')::int           as received,
    count(*) filter (where service_result = 'pending')::int            as pending,
    count(*) filter (where service_result = 'denied')::int             as denied,
    count(*) filter (where service_result = 'abandoned')::int          as abandoned,
    count(*) filter (where service_result <> 'received')::int          as not_received,

    -- what it took
    count(*) filter (where service_cost = 'nothing')::int              as cost_nothing,
    count(*) filter (where service_cost = 'runaround')::int            as cost_runaround,
    count(*) filter (where service_cost = 'refused')::int              as cost_refused,
    count(*) filter (where service_cost = 'money')::int                as cost_money,
    count(*) filter (where service_cost = 'other')::int                as cost_other,

    -- the cell the whole grid exists for: served, and it cost nothing beyond
    -- the printed fee and a single visit.
    count(*) filter (
      where service_result = 'received' and service_cost = 'nothing'
    )::int                                                             as clean,

    -- served WITHOUT paying, whether or not they were put through ধরনা. This is
    -- the number that says whether holding out actually works.
    count(*) filter (
      where service_result = 'received'
        and service_cost in ('nothing', 'runaround', 'refused')
    )::int                                                             as served_without_paying,

    -- refused the demand and still got served, versus refused and did not.
    count(*) filter (where service_cost = 'refused')::int              as refused_demand,
    count(*) filter (
      where service_cost = 'refused' and service_result = 'received'
    )::int                                                             as refused_and_served
  from public.service_ledger;

-- Not-received broken down by cause. Reports only: a service_log carries no
-- categories because it makes no accusation, so it cannot name a cause.
--
-- CAUSES OVERLAP. `categories` is multi-select 1..6, so a single report appears
-- under every cause it names and these counts DO NOT SUM to not_received. The
-- consumer must label them "reports citing this cause" and must never render
-- them as a pie of a whole. That is why the total is carried on every row: so a
-- component cannot compute a share without the correct denominator in hand.
create view public.denial_by_cause with (security_invoker = true) as
  select
    c                                                       as category,
    count(*)::int                                           as not_received,
    count(*) filter (where r.service_result = 'pending')::int   as pending,
    count(*) filter (where r.service_result = 'denied')::int    as denied,
    count(*) filter (where r.service_result = 'abandoned')::int as abandoned,
    (select count(*) from public.reports t
      where t.state in ('documented', 'corroborated', 'replied')
        and t.service_result is not null
        and t.service_result <> 'received')::int             as total_not_received
  from public.reports r, unnest(r.categories) as c
  where r.state in ('documented', 'corroborated', 'replied')
    and r.service_result is not null
    and r.service_result <> 'received'
  group by c;

-- ---------------------------------------------------------------------------
-- The gap: what the Citizen's Charter promises against what happened
-- ---------------------------------------------------------------------------
-- Two gaps per office, money and time, each with its own N because a reporter
-- may know the printed fee without knowing the promised days or the reverse.
-- An office appears here only when someone actually read its charter, so an
-- absent office means "unmeasured", never "compliant".

create view public.charter_gap with (security_invoker = true) as
  select
    office_id,

    count(*) filter (where charter_days is not null and days_counted > 0)::int as days_n,
    avg(charter_days) filter (where charter_days is not null and days_counted > 0)  as promised_days,
    avg(days_counted) filter (where charter_days is not null and days_counted > 0)  as actual_days,
    max(days_counted - charter_days) filter (where charter_days is not null and days_counted > 0) as worst_day_gap,

    count(*) filter (where official_fee is not null and amount_paid is not null)::int as fee_n,
    avg(official_fee) filter (where official_fee is not null and amount_paid is not null) as printed_fee,
    avg(amount_paid)  filter (where official_fee is not null and amount_paid is not null) as actual_paid,
    max(taka_lost)    filter (where official_fee is not null and amount_paid is not null) as worst_fee_gap
  from public.service_ledger
  group by office_id;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.service_logs enable row level security;

-- Publish-then-verify, same as reports. A log carries no accusation and no
-- narrative worth reviewing, so it goes live; `state` is still constrained so a
-- crafted insert cannot arrive corroborated.
create policy "anonymous service log"
  on public.service_logs for insert to anon
  with check (state = 'documented');

create policy "public reads published logs"
  on public.service_logs for select to anon
  using (state <> 'unverified');

-- No update or delete policy for anon, so both are denied.

-- ---------------------------------------------------------------------------
-- Grants: column-level, per the doctrine established in 0003.
--
-- The new columns on `reports` are NOT readable until named here. That is the
-- point of column grants: a column added by a later migration fails closed.
-- ---------------------------------------------------------------------------

grant select (service_result, service_cost, charter_days) on public.reports to anon;
grant insert (service_result, service_cost, charter_days) on public.reports to anon;

revoke all on public.service_logs from anon, authenticated;

grant select (
  id, created_at, state, division_id, district_id, upazila, office_id,
  service, occurred_on, service_result, service_cost,
  visits, days_taken, charter_days, official_fee, amount_paid, note,
  taka_lost, days_counted
) on public.service_logs to anon;

grant insert (
  id, division_id, district_id, upazila, office_id,
  service, occurred_on, service_result, service_cost,
  visits, days_taken, charter_days, official_fee, amount_paid, note
) on public.service_logs to anon;

revoke all on public.service_ledger, public.service_outcome_totals,
              public.denial_by_cause, public.charter_gap
  from anon, authenticated;
grant select on public.service_ledger, public.service_outcome_totals,
                public.denial_by_cause, public.charter_gap to anon;
