-- Somossha: regional split.
--
-- The site was born Bangladesh-shaped: divisions and districts, taka, the 196
-- offices of one state. A second region needs one column on the report so that
-- a US report can never be summed into the BD ledgers and vice versa.
--
-- WHY A COUNTRY COLUMN RATHER THAN A COUNTRY TABLE. Division, district and
-- office are BD-only facts today and they stay that way: the US registry is a
-- separate tree (own states, own agencies, own fee tables) selected by the
-- reader's region at render time. What crosses over and must be separated at
-- rest is the report itself, because the ledgers sum by country and the
-- privacy story depends on that split being enforced in the database, not
-- trusted to the application.
--
-- `country` is a two-letter code, `bd` and `us`, with NOT NULL and a default so
-- every existing row becomes a BD report without a backfill statement that can
-- be forgotten on the next manual insert. New BD reports omit it; US reports
-- set it explicitly.

alter table public.reports
  add column country text not null default 'bd'
  check (country in ('bd', 'us'));

-- The public numbers are per country: index the whole reporting-list path.
create index reports_country_idx on public.reports (country, state, created_at desc);

-- The BD path is the historical one, costed on the old shape. The US path will
-- want its own row, and the old index was on (division, office_type), which a
-- US report does not have.
create index reports_country_office_idx on public.reports (country, office_type);