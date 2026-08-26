-- Change requests: "this office is missing", "this category is wrong", "the fee
-- for X is actually Y". A registry maintained only by its authors goes stale,
-- and the people who notice first are the ones standing at the counter.
--
-- Deliberately a separate table from reports. These are not accusations, carry
-- no ledger figures, and must never touch a public counter.

create type suggestion_kind as enum ('missing_office', 'wrong_data', 'new_category', 'correction', 'other');

create table public.suggestions (
  id          text primary key,
  created_at  timestamptz not null default now(),
  kind        suggestion_kind not null,
  subject     text not null check (char_length(subject) between 4 and 160),
  body        text not null check (char_length(body) between 20 and 3000),
  ref         text,                       -- office id, category id, or a URL
  handled     boolean not null default false,
  handled_note text
);

alter table public.suggestions enable row level security;

-- Write-only for the public: anyone may file one, nobody may read them back.
-- A readable queue would let one submitter enumerate everyone else's, and there
-- is no reason for the public to read this table at all.
create policy "anyone may suggest"
  on public.suggestions for insert to anon
  with check (handled = false and handled_note is null);

revoke all on public.suggestions from anon, authenticated;
grant insert (id, kind, subject, body, ref) on public.suggestions to anon;
