-- Evidence, and community corroboration.
--
-- Two jobs in one migration because they answer the same question: how does a
-- reader tell a true report from a fabricated one. Evidence gives the reporter
-- something to show; corroboration lets other people who were there say so.
--
-- Storage note: the bucket is PRIVATE. Files are never served from a public URL.
-- The application mints a short-lived signed URL per request, so an evidence
-- path cannot be shared, hotlinked, indexed, or scraped in bulk, and access dies
-- with the signature.

create type evidence_state as enum ('pending', 'approved', 'rejected');
create type evidence_kind  as enum ('image', 'document');
create type evidence_source as enum ('reporter', 'public');

create table public.evidence (
  id          text primary key,
  report_id   text not null references public.reports(id) on delete cascade,
  created_at  timestamptz not null default now(),
  state       evidence_state not null default 'pending',
  kind        evidence_kind  not null,
  source      evidence_source not null default 'public',

  -- Object keys inside the private bucket. NOT readable by anon: a key is a
  -- capability, and handing them out defeats the signed-URL model.
  path        text not null,
  thumb_path  text,

  mime        text not null,
  bytes       integer not null check (bytes > 0 and bytes <= 13000000),
  width       integer,
  height      integer,

  -- Provenance. Hash of the PROCESSED bytes we actually serve, so anyone can
  -- prove a circulating copy is or is not the file this ledger published.
  sha256      text not null,

  caption     text check (caption is null or char_length(caption) <= 300),
  review_note text
);

create index evidence_report_idx on public.evidence (report_id, state);
create unique index evidence_dedupe_idx on public.evidence (report_id, sha256);

-- Caps how much can be attached to one report. Without this the upload endpoint
-- is free file hosting with a report id as the folder name.
create or replace function public.evidence_cap() returns trigger
language plpgsql as $$
begin
  if (select count(*) from public.evidence where report_id = new.report_id) >= 12 then
    raise exception 'evidence limit reached for this report';
  end if;
  return new;
end $$;

create trigger evidence_cap_trg before insert on public.evidence
  for each row execute function public.evidence_cap();

-- ---------------------------------------------------------------------------
-- Corroboration
-- ---------------------------------------------------------------------------

create type vote_kind as enum ('confirm', 'dispute');

create table public.corroborations (
  id         text primary key,
  report_id  text not null references public.reports(id) on delete cascade,
  created_at timestamptz not null default now(),
  kind       vote_kind not null,
  note       text check (note is null or char_length(note) between 10 and 1000),
  -- HMAC of the client address under a daily-rotating pepper. Same construction
  -- as the rate limiter: enough to stop one person voting fifty times, useless
  -- for identifying anybody, and unlinkable once the day rolls over.
  voter_hash text not null
);

-- One voice per report per voter per day.
create unique index corroborations_once_idx on public.corroborations (report_id, voter_hash);
create index corroborations_report_idx on public.corroborations (report_id);

-- Keep reports.confirms / disputes in step with the table, so the ranking never
-- reads a stale count. Recomputed rather than incremented: an increment drifts
-- the first time a row is deleted during moderation.
create or replace function public.sync_corroboration() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid text;
begin
  rid := coalesce(new.report_id, old.report_id);
  update public.reports set
    confirms = (select count(*) from public.corroborations where report_id = rid and kind = 'confirm'),
    disputes = (select count(*) from public.corroborations where report_id = rid and kind = 'dispute')
  where id = rid;
  return null;
end $$;

-- FOR EACH ROW, not FOR EACH STATEMENT. A statement-level trigger has no NEW or
-- OLD record, so the report id came back NULL and the counts silently never
-- updated. Caught by the end-to-end test, which is exactly what it is for.
create trigger corroboration_sync_trg
  after insert or update or delete on public.corroborations
  for each row execute function public.sync_corroboration();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.evidence       enable row level security;
alter table public.corroborations enable row level security;

-- Evidence may only be attached to a report that is already published. Attaching
-- to an unreviewed report would leak that the report exists, which RLS on
-- reports deliberately hides.
create policy "attach evidence to published reports"
  on public.evidence for insert to anon
  with check (
    state = 'pending'
    and review_note is null
    and exists (select 1 from public.reports r where r.id = report_id and r.state <> 'unverified')
  );

create policy "read approved evidence on published reports"
  on public.evidence for select to anon
  using (
    state = 'approved'
    and exists (select 1 from public.reports r where r.id = report_id and r.state <> 'unverified')
  );

create policy "corroborate published reports"
  on public.corroborations for insert to anon
  with check (exists (select 1 from public.reports r where r.id = report_id and r.state <> 'unverified'));

-- Notes are readable, the voter hash is not. Enforced by column grant below.
create policy "read corroborations on published reports"
  on public.corroborations for select to anon
  using (exists (select 1 from public.reports r where r.id = report_id and r.state <> 'unverified'));

-- Column-level grants. `path` and `thumb_path` are capabilities and stay out of
-- anon's reach; `voter_hash` is pseudonymous and stays out too. A column added
-- by a later migration is unreadable until someone deliberately lists it here.
revoke all on public.evidence from anon, authenticated;
grant select (id, report_id, created_at, state, kind, source, mime, bytes, width, height, sha256, caption)
  on public.evidence to anon;
grant insert (id, report_id, kind, source, path, thumb_path, mime, bytes, width, height, sha256, caption)
  on public.evidence to anon;

revoke all on public.corroborations from anon, authenticated;
grant select (id, report_id, created_at, kind, note) on public.corroborations to anon;
grant insert (id, report_id, kind, note, voter_hash) on public.corroborations to anon;

-- Aggregate view for the report page.
create view public.evidence_counts with (security_invoker = true) as
  select report_id,
         count(*)::int                                as total,
         count(*) filter (where kind = 'image')::int  as images,
         count(*) filter (where kind = 'document')::int as documents
  from public.evidence
  where state = 'approved'
  group by report_id;

revoke all on public.evidence_counts from anon, authenticated;
grant select on public.evidence_counts to anon;
