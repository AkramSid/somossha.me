-- Supabase grants ALL on new public tables to anon and authenticated by default.
-- RLS gates select/insert/update/delete, but TRUNCATE is NOT subject to RLS —
-- a role holding it can empty the table regardless of any policy. PostgREST does
-- not expose TRUNCATE today, which makes this latent rather than exploitable, and
-- latent-until-someone-adds-a-function is not a state to leave a ledger in.
--
-- Reduced to exactly what the public needs: insert a report, read reviewed ones.

revoke all on public.reports from anon, authenticated;
grant select, insert on public.reports to anon;

revoke all on public.public_totals from anon, authenticated;
grant select on public.public_totals to anon;

-- Reviewing, editing and deleting are service_role only — that is what the review
-- queue will authenticate as, server-side, never from the browser.
