-- Suggestions can now carry proof: a screenshot of the wrong data, a scan of the
-- fee schedule that contradicts ours, a link to the gazette notification.
--
-- A correction with a source attached can be acted on. One without is a claim
-- that has to be researched from scratch, which is how a suggestions queue dies.

alter table public.suggestions
  add column if not exists link        text check (link is null or char_length(link) <= 500),
  add column if not exists attachments text[] not null default '{}'
    check (cardinality(attachments) <= 6);

-- Write-only for the public, exactly as before: anyone may file one, nobody may
-- read the queue back. Column grants have to be restated for the new columns.
revoke all on public.suggestions from anon, authenticated;
grant insert (id, kind, subject, body, ref, link, attachments) on public.suggestions to anon;
