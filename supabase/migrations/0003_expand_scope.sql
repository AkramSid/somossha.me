-- Somossha 0003, broaden the ledger beyond the service counter.
--
-- 0001 modelled one situation: a citizen at a window. That cannot express a
-- rigged tender, a stolen relief allocation, a captured regulator or a captured
-- polling station, which are the reports with the largest figures attached.
--
-- Verified empty before writing this (content-range */0), so the table is rebuilt
-- rather than patched through a dozen ALTERs. If you are re-running this against
-- a table WITH rows, stop and write the ALTER path instead.

drop view if exists public.public_totals;
drop table if exists public.reports;
drop type if exists report_outcome;
drop type if exists post_state;

create type post_state     as enum ('unverified', 'documented', 'corroborated', 'replied');
create type report_outcome as enum ('paid', 'refused', 'pending', 'na');
create type amount_basis   as enum ('document', 'tender', 'news', 'estimate');

create table public.reports (
  id            text primary key,
  created_at    timestamptz not null default now(),
  state         post_state  not null default 'unverified',

  -- ---- where: closed registries, not free text ----
  -- 0001 took the district as a string, so "ঢাকা", "Dhaka" and "ঢাকা জেলা" were
  -- three different districts to every aggregate. Slugs from lib/registry.
  division_id   text not null,
  district_id   text not null,
  upazila       text,            -- free text: no vetted 495-row registry yet

  -- ---- who: office, never officeholder ----
  office_id     text not null,
  office_detail text,
  role          text,

  -- ---- what ----
  categories    text[] not null check (cardinality(categories) between 1 and 6),
  subject       text not null check (char_length(subject) between 4 and 140),
  narrative     text not null check (char_length(narrative) between 40 and 6000),
  occurred_on   date not null check (occurred_on <= current_date),
  ongoing       boolean not null default false,

  -- ---- ledger 1: the citizen ----
  official_fee  integer check (official_fee >= 0),
  amount_asked  integer check (amount_asked >= 0),
  amount_paid   integer check (amount_paid  >= 0),
  trips         integer check (trips     between 0 and 500),
  days_lost     integer check (days_lost between 0 and 3650),

  -- ---- ledger 2: public funds. NEVER summed with ledger 1, see lib/model/ledger.ts ----
  public_amount bigint check (public_amount >= 0),
  public_basis  amount_basis,
  project_ref   text,

  -- ---- ledger 3: people ----
  people_affected integer check (people_affected between 0 and 200000000),

  outcome        report_outcome not null,
  evidence_kinds text[] not null check (cardinality(evidence_kinds) between 1 and 8),

  -- ---- reporter contact: two one-way forms, never plaintext ----
  -- hash  = HMAC(email, pepper), so a claim can be checked but no list can be read
  -- sealed = AES-256-GCM(email) under a key held OUTSIDE this database
  -- See lib/model/contact.ts. A stolen dump exposes neither.
  contact_hash   text,
  contact_sealed text,

  -- ---- review + corroboration ----
  confirms    integer not null default 0 check (confirms >= 0),
  disputes    integer not null default 0 check (disputes >= 0),
  resolved    boolean not null default false,
  reviewed_at timestamptz,
  review_note text,
  -- Age-independent part of the ranking score. Written by the review pipeline
  -- under service_role, never trusted from an anonymous insert. The weights live
  -- in lib/model/severity.ts and must not be duplicated here.
  severity_base numeric not null default 0,

  -- ---- generated: the rules cannot drift from the application ----
  -- Taka counts the overcharge above the printed fee, never the gross payment.
  taka_lost    integer generated always as
                 (greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0))) stored,
  -- A trip with no stated duration counts as one day. Conservative on purpose.
  days_counted integer generated always as
                 (coalesce(nullif(days_lost, 0), trips, 0)) stored,
  has_evidence boolean generated always as
                 (not (evidence_kinds @> array['none']::text[]) ) stored,

  -- The load-bearing rule, generalised from 0001's "টাকা or দিন". A rigged
  -- election has neither, so it is now "at least one unit in any ledger".
  constraint has_a_unit check (
    greatest(0, coalesce(amount_paid, 0) - coalesce(official_fee, 0)) > 0
    or coalesce(nullif(days_lost, 0), trips, 0) > 0
    or coalesce(public_amount, 0) > 0
    or coalesce(people_affected, 0) > 0
  ),

  -- A public-funds figure without a stated source is a rumour, and publishing it
  -- next to receipt-backed figures would contaminate both.
  constraint public_amount_needs_basis check (
    coalesce(public_amount, 0) = 0 or public_basis is not null
  )
);

create index reports_public_idx   on public.reports (state, created_at desc);
create index reports_district_idx on public.reports (district_id) where state <> 'unverified';
create index reports_office_idx   on public.reports (office_id)   where state <> 'unverified';
create index reports_cat_idx      on public.reports using gin (categories);

-- ---------------------------------------------------------------------------
-- Public aggregates. Every view filters state <> 'unverified' so an unreviewed
-- submission can never move a published number.
-- ---------------------------------------------------------------------------

create view public.public_totals with (security_invoker = true) as
  select
    count(*)::int                                        as reports,
    coalesce(sum(taka_lost), 0)::bigint                  as citizen_taka,
    coalesce(sum(days_counted), 0)::bigint               as citizen_days,
    coalesce(sum(public_amount), 0)::bigint              as public_taka,
    count(*) filter (where coalesce(public_amount,0) > 0)::int as public_reports,
    coalesce(sum(people_affected), 0)::bigint            as people_affected,
    count(*) filter (where outcome = 'refused')::int     as refused,
    count(*) filter (where has_evidence)::int            as with_evidence
  from public.reports
  where state <> 'unverified';

create view public.district_totals with (security_invoker = true) as
  select district_id, division_id,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(days_counted), 0)::bigint   as citizen_days,
         coalesce(sum(public_amount), 0)::bigint  as public_taka,
         coalesce(sum(people_affected), 0)::bigint as people_affected
  from public.reports
  where state <> 'unverified'
  group by district_id, division_id;

create view public.office_totals with (security_invoker = true) as
  select office_id,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint  as public_taka,
         count(*) filter (where resolved)::int    as resolved,
         count(*) filter (where state = 'replied')::int as replied,
         count(*) filter (where has_evidence)::int as with_evidence
  from public.reports
  where state <> 'unverified'
  group by office_id;

create view public.category_totals with (security_invoker = true) as
  select c as category,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint  as public_taka
  from public.reports, unnest(categories) as c
  where state <> 'unverified'
  group by c;

-- Ranking. Only the time decay lives here; every weight lives in
-- lib/model/severity.ts and is baked into severity_base at review time. Two
-- copies of the weights would drift, and the ranking would stop being explainable.
create view public.ranked_reports with (security_invoker = true) as
  select id, state, district_id, division_id, office_id, categories, subject,
         occurred_on, created_at, taka_lost, days_counted, public_amount,
         public_basis, people_affected, has_evidence, confirms, disputes, resolved,
         severity_base * greatest(0.35,
           1.0 / sqrt(1 + extract(epoch from (now() - occurred_on::timestamptz)) / 31536000.0)
         ) as rank_score
  from public.reports
  where state <> 'unverified';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.reports enable row level security;

create policy "anonymous submission, unreviewed only"
  on public.reports for insert to anon
  with check (
    state = 'unverified'
    -- An anonymous insert must not be able to arrive pre-reviewed, pre-endorsed
    -- or pre-ranked. Every one of these is a way onto the public counter without
    -- passing review.
    and confirms = 0 and disputes = 0 and resolved = false
    and severity_base = 0 and reviewed_at is null and review_note is null
  );

create policy "public reads reviewed reports"
  on public.reports for select to anon
  using (state <> 'unverified');

-- No update or delete policy for anon, so both are denied.

-- ---------------------------------------------------------------------------
-- Grants: column-level, not table-level.
--
-- 0002 reduced anon to SELECT + INSERT on the whole table. That is no longer
-- enough: contact_hash and contact_sealed now live on this table, and a
-- table-wide SELECT would hand both to anyone with the public anon key.
--
-- Column grants also fail closed. A column added by a later migration is NOT
-- readable until someone deliberately adds it here, which is the right default
-- for a table that accumulates sensitive fields over time.
-- ---------------------------------------------------------------------------

revoke all on public.reports from anon, authenticated;

grant select (
  id, created_at, state, division_id, district_id, upazila,
  office_id, office_detail, role, categories, subject, narrative,
  occurred_on, ongoing, official_fee, amount_asked, amount_paid,
  trips, days_lost, public_amount, public_basis, project_ref,
  people_affected, outcome, evidence_kinds,
  confirms, disputes, resolved, reviewed_at, review_note,
  severity_base, taka_lost, days_counted, has_evidence
) on public.reports to anon;

grant insert (
  id, division_id, district_id, upazila, office_id, office_detail, role,
  categories, subject, narrative, occurred_on, ongoing,
  official_fee, amount_asked, amount_paid, trips, days_lost,
  public_amount, public_basis, project_ref, people_affected,
  outcome, evidence_kinds, contact_hash, contact_sealed
) on public.reports to anon;

revoke all on public.public_totals, public.district_totals, public.office_totals,
              public.category_totals, public.ranked_reports
  from anon, authenticated;
grant select on public.public_totals, public.district_totals, public.office_totals,
                public.category_totals, public.ranked_reports to anon;
