-- The retry-dedupe index was too narrow by one column.
--
-- 0023 made an event unique on (provider, message_id, event, occurred_at), on
-- the reasoning that a webhook retry carries the same event with the same
-- timestamp. That is true, and it is also true of something else: ZeptoMail's
-- real payload carries `email_info.to` as a LIST and `event_data.details` as a
-- list of per-recipient outcomes, so one message to several recipients that
-- bounces for two of them produces two events with the same request_id, the
-- same name and the same second.
--
-- Under the old index the second recipient's bounce was swallowed as a retry,
-- and the address that actually failed could be the one dropped.
--
-- This project sends ONE RECIPIENT PER MESSAGE deliberately -- see the header of
-- scripts/baira-send.mjs -- so the collision needs a cc, a bcc or a future
-- multi-recipient send to happen at all. That is exactly why it is worth fixing
-- now: it would not show up in testing, it would show up years later as a
-- bounce that was never recorded, and nothing would point at this index.
--
-- The address is part of what the event IS. A retry still collapses, because a
-- retry repeats the address too.

drop index if exists public.mail_events_once;

create unique index if not exists mail_events_once
  on public.mail_events (
    provider,
    coalesce(message_id, ''),
    coalesce(lower(address), ''),
    event,
    occurred_at
  );
