-- Somossha: remove the US surface.
--
-- The US edition built in session 34 is gone: the product is Bangladesh only.
-- This migration removes what it left in the database. The application side
-- (app/us/**, lib/registry/us-*, lib/us-*, the `_us` reads in lib/db.ts, and
-- the region routing in proxy.ts) is deleted in the same change.
--
-- SAFE ON EVERY DATABASE, because every statement is `if exists`. Migrations
-- 0030-0033 were never applied to production (see TODO.md), so against the
-- live database this file is a complete no-op: there is nothing there to drop.
-- Against a database rebuilt from the ledger it removes the US objects, so a
-- fresh build lands where production already is. One file, correct both ways,
-- and no operator step is required to apply it.
--
-- WHAT IS DELIBERATELY KEPT, and why.
--
-- `reports.country` and the `where country = 'bd'` guard that 0031 added to the
-- eight BD views both stay. Neither is US scaffolding in a load-bearing sense:
-- the column is `not null default 'bd'`, so every BD insert is a BD row without
-- the application naming it, and the guard means the published ledgers read BD
-- rows only no matter what anyone inserts later. Removing them would mean
-- recreating eight views against production for no benefit, and a ledger whose
-- BD views are unguarded is a worse place to be than one whose are guarded.
-- Keeping the column also keeps this migration additive-only in effect: it
-- drops things, and never rewrites a view a BD page depends on.
--
-- The CHECK on `country` still admits 'us'. That is inert — no code path can
-- write it any more — and narrowing the constraint is a rewrite of a table
-- every BD report lands in, which is not a trade worth making to remove one
-- string from one constraint.
--
-- ORDER MATTERS. Grants go first, then the views that read `county_id`, then the
-- index, then the column: an index or a view built on a dropped column blocks
-- the drop, and a live grant on a dropped column is a dangling privilege.

-- 1. The column-level grants 0033 added for the US report form. Anon never had
--    these columns in its 0003 grant list, and the BD report action has always
--    relied on the `country` column default rather than naming it, so nothing on
--    the BD path needs either grant back.
revoke select (county_id) on public.reports from anon;
revoke insert (county_id) on public.reports from anon;
revoke select (country)  on public.reports from anon;
revoke insert (country)  on public.reports from anon;

-- 2. The `_us` read mirrors from 0031 and 0032. These are the only consumers of
--    `county_id`, so they have to go before the column does.
drop view if exists public.public_totals_us;
drop view if exists public.state_totals_us;
drop view if exists public.office_totals_us;
drop view if exists public.category_totals_us;
drop view if exists public.service_grid_us;
drop view if exists public.ranked_reports_us;
drop view if exists public.county_totals_us;

-- 3. The partial index 0032 built for the US county reads.
drop index if exists public.reports_county_idx;

-- 4. The column itself, last.
alter table public.reports drop column if exists county_id;
