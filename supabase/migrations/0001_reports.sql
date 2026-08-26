-- Somossha: reports.
--
-- What is deliberately NOT in this table: ip address, user agent, session id,
-- email, phone, submitter name. Not "nullable" — absent. A column that does not
-- exist cannot be subpoenaed, leaked, or turned over by a future maintainer who
-- thinks it would be useful for spam filtering.

create type post_state as enum ('unverified', 'documented', 'corroborated', 'replied');
create type report_outcome as enum ('paid', 'refused', 'pending');

create table public.reports (
  id            text primary key,
  created_at    timestamptz not null default now(),
  state         post_state  not null default 'unverified',

  division      text not null,
  district      text not null,
  office_type   text not null,
  -- Role plus office only. Never a person's name: Cyber Security Ordinance 2025 s.25
  -- puts the liability on the operator, and a name in this column is the operator's problem.
  office_name   text not null,
  role          text,
  service       text not null,
  categories    text[] not null check (cardinality(categories) > 0),

  official_fee  integer check (official_fee  >= 0),
  amount_asked  integer check (amount_asked  >= 0),
  amount_paid   integer check (amount_paid   >= 0),
  trips         integer check (trips     between 0 and 500),
  days_lost     integer check (days_lost between 0 and 3650),

  outcome       report_outcome not null,
  narrative     text not null check (char_length(narrative) between 20 and 4000),
  occurred_on   date not null check (occurred_on <= current_date),

  -- Generated, not application-computed, so the headline number can never drift
  -- from the rule. Mirrors takaLost() / daysLost() in lib/report.ts.
  -- Taka counts the overcharge above the printed fee, never the gross payment.
  taka_lost     integer generated always as
                  (greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0))) stored,
  -- A trip with no stated duration counts as one day. Conservative on purpose.
  days_counted  integer generated always as
                  (coalesce(nullif(days_lost, 0), trips, 0)) stored,

  -- The load-bearing rule: every report carries at least one countable unit.
  constraint has_a_currency check (
    greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0)) > 0
    or coalesce(nullif(days_lost, 0), trips, 0) > 0
  )
);

create index reports_public_idx on public.reports (state, created_at desc);
create index reports_office_idx on public.reports (division, office_type);

-- Only reviewed reports feed the public numbers. Enforced here as well as in the
-- application, because the counter is the product and it must fail closed.
create view public.public_totals
with (security_invoker = true) as
  select count(*)::int                                     as reports,
         coalesce(sum(taka_lost), 0)::bigint               as taka,
         coalesce(sum(days_counted), 0)::bigint            as days,
         count(*) filter (where outcome = 'refused')::int  as refused
  from public.reports
  where state <> 'unverified';

alter table public.reports enable row level security;

-- Anyone may submit, and every submission lands unreviewed. The WITH CHECK is what
-- stops a crafted request from inserting itself straight into the public count.
create policy "anonymous submission, unreviewed only"
  on public.reports for insert to anon
  with check (state = 'unverified');

-- The public sees reviewed reports only. Unreviewed rows are invisible to everyone
-- except the service role, which is what the review queue will run as.
create policy "public reads reviewed reports"
  on public.reports for select to anon
  using (state <> 'unverified');

-- No update or delete policy exists for anon, so both are denied. Reports are not
-- editable by the public and never silently disappear.

grant select, insert on public.reports to anon;
grant select on public.public_totals to anon;
