-- Somossha 0019, the right of reply stops being a promise and becomes a column.
--
-- The site has told every reader, in both languages, that "the office concerned
-- always has the right of reply, and any reply is added to this page", and the
-- transparency index has scored every office on a Reply rate weighted 0.30 of
-- the whole. Neither was true. `officeNotice()` in lib/email/templates.ts was
-- written, verified and called from nowhere; 'replied' appeared in nineteen
-- places, every one of them a read filter and not one a write. So no notice was
-- ever sent, no office could ever answer, and the denominator of the reply rate
-- was every published report. Every office in the country scored zero on
-- answering a letter nobody posted.
--
-- This migration is the storage half of the fix: somewhere to record that a
-- notice went out, somewhere to put the answer, and a secret that lets exactly
-- one office answer exactly one report without an account.

-- ---------------------------------------------------------------------------
-- 1. The public half, on `reports`
-- ---------------------------------------------------------------------------
-- These five live on `reports` rather than in the token table because every one
-- of them is publishable and because the place and office aggregates read
-- `reports` alone. A join per grid cell to answer "was a notice sent" would be
-- paid on every render of a 509-row table.
--
-- Nothing added here is readable until it is granted. 0003 revoked the table-wide
-- grant 0002 left and replaced it with a column list, precisely so that a table
-- which accumulates sensitive fields does not leak them by default. Section 6
-- grants these five and no others.

alter table public.reports
  add column if not exists reply_requested_at timestamptz,
  add column if not exists reply_deadline     date,
  add column if not exists replied_at         timestamptz,
  add column if not exists reply_body         text
    check (reply_body is null or char_length(reply_body) between 20 and 6000),
  -- The role that signed, never the person. Same rule the reports themselves
  -- follow: "উপজেলা নির্বাহী অফিসার", not a name.
  add column if not exists reply_designation  text
    check (reply_designation is null or char_length(reply_designation) between 2 and 120);

-- An answer cannot exist without the letter that asked for it. This is what
-- stops a reply being backfilled onto a report nobody ever notified, which
-- would be the same dishonesty as the reply rate this migration is fixing.
alter table public.reports
  drop constraint if exists reports_reply_needs_notice;
alter table public.reports
  add constraint reports_reply_needs_notice check (
    (reply_body is null and replied_at is null)
    or (reply_body is not null and replied_at is not null and reply_requested_at is not null)
  );

comment on column public.reports.reply_requested_at is
  'When the right-of-reply notice was actually sent. The ONLY denominator the reply rate may use.';
comment on column public.reports.replied_at is
  'When the office answered. Source of truth for "replied", because state is owned by the flag circuit breaker.';

-- ---------------------------------------------------------------------------
-- 2. The secret half, in its own table
-- ---------------------------------------------------------------------------
-- The token is what an office proves itself with, so it is a bearer credential.
-- It could have lived on `reports` as an ungranted column, since 0003's column
-- list would have withheld it. It does not, because that puts a secret one
-- forgotten name in a future `grant select (...)` away from being public. A
-- separate table with no grant and no policy fails closed instead: service_role
-- reaches it, PostgREST cannot see it, and there is no policy to widen by
-- accident.
--
-- Only the hash is stored. The token itself exists in exactly one place, the
-- email that was sent, which is the same discipline any password reset follows.

create table if not exists public.reply_tokens (
  token_hash  text primary key,
  report_id   text not null references public.reports(id) on delete cascade,
  created_at  timestamptz not null default now(),
  -- Set on use. A token is single-use: an office that has answered cannot have
  -- its link replayed by anyone the mail was forwarded to.
  used_at     timestamptz,
  -- Hash of the address it was sent to, so the operator can answer "who was
  -- notified" without the table holding a list of officials' addresses.
  sent_to_hash text
);

create index if not exists reply_tokens_report_idx on public.reply_tokens(report_id);

alter table public.reply_tokens enable row level security;
revoke all on public.reply_tokens from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. A submitter still cannot arrive pre-answered
-- ---------------------------------------------------------------------------
-- 0011 pinned every field a submission may set. Five new columns mean five new
-- ways to insert a report that claims the office already replied.
--
-- Belt and braces on purpose: 0003's `grant insert (...)` does not list these
-- columns either, so anon cannot write them even if this policy were dropped.
-- Two independent mechanisms, because the one that fails is always the one
-- somebody edited without reading the other.

drop policy if exists "anonymous submission publishes" on public.reports;

create policy "anonymous submission publishes"
  on public.reports for insert to anon
  with check (
    state = 'documented'
    and confirms = 0 and disputes = 0 and resolved = false
    and severity_base = 0 and reviewed_at is null and review_note is null
    and reply_requested_at is null and reply_deadline is null
    and replied_at is null and reply_body is null and reply_designation is null
  );

-- ---------------------------------------------------------------------------
-- 4. The circuit breaker stops erasing a reply
-- ---------------------------------------------------------------------------
-- Pre-existing bug, found writing this. `apply_flags` restores a report out of
-- 'hidden' by setting it to 'documented' unconditionally. Once 'replied' is a
-- state anything can reach, a flag that trips and is then withdrawn silently
-- downgrades a report that carries an office's answer, and the answer stays in
-- the column while the state stops saying so.
--
-- `replied_at` decides, not the old state, because the old state is the thing
-- that was just overwritten.

create or replace function public.apply_flags() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid  text := coalesce(new.report_id, old.report_id);
  trip boolean;
begin
  select exists (
    select 1 from public.flags f
    where f.report_id = rid and coalesce(f.upheld, true)
    group by f.reason
    having count(distinct f.flagger_hash) >= public.flag_threshold(f.reason)
  ) into trip;

  update public.reports r
     set state = case
       when trip then 'hidden'::post_state
       -- Only lift the hide automatically. A report a human moved to
       -- 'unverified' stays there.
       when r.state = 'hidden' and r.replied_at is not null then 'replied'::post_state
       when r.state = 'hidden' then 'documented'::post_state
       else r.state
     end
   where r.id = rid;

  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 5. The aggregates learn the difference between "did not answer" and "was
--    never asked"
-- ---------------------------------------------------------------------------
-- `notices_sent` is the honest denominator. `replied` moves off `state` and onto
-- `replied_at` for the reason in section 4: state is owned by the flag trigger
-- and can be overwritten, the timestamp cannot.
--
-- `reply_days` is the median turnaround in whole days, null until somebody has
-- actually answered. It replaces the hardcoded null that lib/model/transparency
-- has been passing for medianReplyDays since the index was written.
--
-- THE NEW COLUMNS GO AT THE END, and that is not a style choice. CREATE OR
-- REPLACE VIEW may only append; it cannot reorder or rename. Putting
-- `notices_sent` before `with_evidence` reads to Postgres as renaming column
-- seven, and it refuses:
--
--   42P16: cannot change name of view column "with_evidence" to "notices_sent"
--
-- The same constraint is noted at the top of 0015. Changing what an existing
-- column MEANS is fine, which is why `replied` can move off `state` here; only
-- its name and position are pinned.

create or replace view public.office_totals with (security_invoker = true) as
  select office_id,
         count(*)::int                            as reports,
         coalesce(sum(taka_lost), 0)::bigint      as citizen_taka,
         coalesce(sum(public_amount), 0)::bigint  as public_taka,
         count(*) filter (where resolved)::int    as resolved,
         count(*) filter (where replied_at is not null)::int as replied,
         count(*) filter (where has_evidence)::int as with_evidence,
         count(*) filter (where reply_requested_at is not null)::int as notices_sent,
         percentile_cont(0.5) within group (
           order by extract(epoch from (replied_at - reply_requested_at)) / 86400.0
         ) filter (where replied_at is not null)                     as reply_days
  from public.reports
  where state in ('documented', 'corroborated', 'replied')
  group by office_id;

-- ---------------------------------------------------------------------------
-- 6. Grants
-- ---------------------------------------------------------------------------
-- All five are public facts: that a notice went out, when it was due, when it
-- was answered, what the answer said, and which role signed it. A reply that
-- the public cannot read is not a right of reply.
--
-- SELECT only. Anon gets no insert on these and no update on anything: the
-- reply is written server-side by the service role in app/[lang]/reply, after
-- it has checked a token this role cannot even read.

grant select (
  reply_requested_at, reply_deadline, replied_at, reply_body, reply_designation
) on public.reports to anon;
