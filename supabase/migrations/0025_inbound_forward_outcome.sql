-- Whether the mailbox copy actually went.
--
-- The worker's first job is to forward every message to the real inbox, and
-- that is the half of the path nothing could see. The database recorded that a
-- reply had been RECEIVED; whether it had also been DELIVERED to the human who
-- has to answer it was knowable only by opening Gmail and looking, which is
-- exactly the manual step this whole change exists to remove.
--
-- It matters more than it sounds. The forward is wrapped in its own try/catch
-- precisely so a failure there cannot stop the rest of the worker -- which
-- means a broken forward is SILENT by construction. Mail would keep arriving on
-- /xtx/replies, looking healthy, while nothing reached the person expected to
-- reply to a government office.
--
-- So the worker now reports what happened to its own forward, and the column is
-- three-valued on purpose:
--
--   true   forwarded, the mailbox has it
--   false  the forward threw, and forward_error says what Cloudflare said
--   null   not reported -- an older worker, or FORWARD_TO unset
--
-- Null is not "no". A row written before this column existed says nothing about
-- delivery and must never be rendered as a failure.

alter table public.mail_inbound
  add column if not exists forwarded     boolean,
  add column if not exists forward_error text;

-- The rows worth a person's attention: arrived here, never reached the mailbox.
create index if not exists mail_inbound_forward_failed_idx
  on public.mail_inbound (received_at desc) where forwarded is false;
