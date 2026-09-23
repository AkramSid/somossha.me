-- Somossha: grant anon write/read on the two columns the US report form needs.
--
-- 0030 added `reports.country` and 0032 added `reports.county_id`; neither was
-- added to anon's column-level grants at the time, because column grants fail
-- closed by design (0003) and there was no US report form yet to write
-- through them. There is now. Column-level GRANT is additive: this extends
-- the existing anon select/insert lists from 0003/0011/etc rather than
-- restating them, so nothing already granted is touched.
--
-- `state`/`division_id` and `upazila` need no new grant: they were already
-- anon-writable from 0003, and the US report form reuses those same physical
-- columns for state/county's country-scoped meaning (see ARCHITECTURE.md
-- "US counties, the level below the state (0032)").
--
-- The server action always sets `country` literally to 'us', never from form
-- input, so this grant does not let a US-surface submitter choose 'bd' — the
-- CHECK constraint from 0030 still only accepts ('bd', 'us') either way.

grant select (country, county_id) on public.reports to anon;
grant insert (country, county_id) on public.reports to anon;
