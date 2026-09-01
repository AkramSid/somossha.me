-- Two things this project sends but cannot hear back from.
--
-- ---------------------------------------------------------------------------
-- 1. DELIVERY STATE FOR THE 82% THAT HAS NONE
-- ---------------------------------------------------------------------------
-- lib/model/admin-mail.ts reads delivery state by listing Resend's own mail,
-- which works and covers 581 of 3,197 campaign letters. The other 2,616 went
-- through ZeptoMail, whose ids are opaque and whose token is send-only, so the
-- dashboard says "no state" for them and that is the honest word for it.
--
-- It is only honest about the API. ZeptoMail pushes hard bounce, soft bounce,
-- open, click and feedback-loop events to a webhook, and identifies the message
-- as `event_message.request_id` -- which is exactly what scripts/baira-send.mjs
-- already records as `messageId` for every ZeptoMail send. The join exists; the
-- receiver did not.
--
-- WHAT THIS DOES NOT DO IS RECOVER THE PAST. A webhook fires when the event
-- happens. The 2,616 letters went out today and their bounces landed within
-- minutes, before anything was listening, so those are gone from this path and
-- have to come out of ZeptoMail's own bounce report if they are wanted. From
-- here forward the state arrives on its own.
--
-- ONE TABLE FOR BOTH PROVIDERS. A bounce is a bounce; which company noticed it
-- is a column, not a schema. Keeping them together is what lets the dashboard
-- stop reporting the Resend-shaped slice of the campaign as the campaign.
--
-- `raw` KEEPS THE WHOLE PAYLOAD. Both providers send more than is normalised
-- here, the shapes differ, and a normaliser written today against two documented
-- formats will meet an undocumented third. Storing the original means a mistake
-- in the mapping is repairable from data already in the table rather than
-- discovered as a permanent hole.

create table if not exists public.mail_events (
  id           text primary key,
  provider     text        not null check (provider in ('resend', 'zeptomail')),
  -- Resend's uuid, or ZeptoMail's request_id. Nullable because a provider may
  -- report an event it cannot tie to a message, and a row that names the
  -- address is still worth more than no row.
  message_id   text,
  address      text,
  event        text        not null,
  -- Hard and soft bounces mean opposite things operationally: one address is
  -- dead and must never be written to again, the other was busy. Providers
  -- spell the distinction differently, so it is normalised to a boolean and
  -- left null when unknown rather than guessed.
  hard         boolean,
  reason       text,
  occurred_at  timestamptz not null,
  received_at  timestamptz not null default now(),
  raw          jsonb       not null
);

-- WEBHOOKS RETRY. Both providers resend on any non-2xx and on timeouts, and a
-- retry carries the same event with the same timestamp, so the natural key is
-- what the event IS rather than when we heard it. Without this a slow response
-- during a bounce storm doubles every row in the table.
create unique index if not exists mail_events_once
  on public.mail_events (provider, coalesce(message_id, ''), event, occurred_at);

create index if not exists mail_events_message_idx on public.mail_events (message_id);
create index if not exists mail_events_address_idx on public.mail_events (lower(address));
create index if not exists mail_events_when_idx    on public.mail_events (occurred_at desc);

-- ---------------------------------------------------------------------------
-- 2. REPLIES EXIST ONLY IN A GMAIL INBOX
-- ---------------------------------------------------------------------------
-- Right-of-reply mail and every answer from the 486 offices and 2,711 agencies
-- arrives at ops@somossha.me through Cloudflare Email Routing and stops in a
-- personal mailbox. Nothing in this system sees it. A civic ledger that writes
-- to three thousand organisations and cannot read what they write back is not
-- running unattended, whatever else is automated.
--
-- Cloudflare Email Workers can hand the message to an HTTPS endpoint instead of
-- only forwarding it, so the reply lands here as well as in the inbox. Not
-- INSTEAD of: forwarding stays on, because a mail path that depends on this
-- table being writable is a mail path that loses correspondence during an
-- outage.
--
-- THE BODY IS STORED AS TEXT ONLY. HTML from an arbitrary sender is a rendering
-- and sanitising problem on an admin page, and the plain part carries what a
-- reply actually says. `handled_at` is the only mutable column: this is a queue
-- a person works through, not an archive.

create table if not exists public.mail_inbound (
  id            text primary key,
  -- The sender's own Message-ID. Cloudflare redelivers on failure, so this is
  -- how the same reply arriving twice stays one row.
  message_id    text,
  from_address  text        not null,
  from_name     text,
  to_address    text        not null,
  subject       text,
  body_text     text,
  size_bytes    integer,
  received_at   timestamptz not null default now(),
  handled_at    timestamptz,
  handled_note  text
);

create unique index if not exists mail_inbound_once
  on public.mail_inbound (message_id) where message_id is not null;

create index if not exists mail_inbound_when_idx on public.mail_inbound (received_at desc);
create index if not exists mail_inbound_open_idx on public.mail_inbound (received_at desc) where handled_at is null;

-- ---------------------------------------------------------------------------
-- 3. NOBODY BUT THE SERVICE ROLE TOUCHES EITHER OF THESE
-- ---------------------------------------------------------------------------
-- Both tables hold correspondence: who wrote to this project, what they said,
-- and which addresses are dead. None of that is public, and unlike flags there
-- is no argument that any of it should be.
--
-- RLS ON WITH NO POLICY AT ALL is the deny-everything state for anon and
-- authenticated; the service role bypasses RLS and is the only writer, which is
-- the shape 0022 moved the other three write paths into. The revokes are belt
-- and braces against a future `grant ... on all tables in schema public`, which
-- is exactly how 0010 handed anon the insert that 0022 had to take back.

alter table public.mail_events  enable row level security;
alter table public.mail_inbound enable row level security;

revoke all on public.mail_events  from anon, authenticated;
revoke all on public.mail_inbound from anon, authenticated;
