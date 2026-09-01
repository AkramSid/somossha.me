-- Machine mail is not correspondence, and it was drowning the correspondence.
--
-- Within an hour of replies becoming visible, the queue held three messages and
-- two of them were DMARC aggregate reports from Google. Those arrive daily, from
-- Google and Microsoft and Yahoo, for as long as this project sends mail. The
-- reply queue would have become a list of XML attachments with the occasional
-- letter from a UNO's office buried in it, and "waiting" would have stopped
-- meaning anything worth acting on.
--
-- It was also doing real damage. Every one of them was being forwarded into a
-- personal Gmail account that had just received the shadow of 3,197 outbound
-- letters, and Gmail started refusing:
--
--   421 4.7.28 Gmail has detected an unusual rate of unsolicited mail
--
-- So the forward budget was being spent on machine reports nobody reads, while
-- a real reply arriving in that window would have been the thing rate-limited.
--
-- `kind` decides one thing only: whether the mailbox gets a copy. EVERYTHING IS
-- STILL RECORDED, whatever it is classified as. This is a routing decision, not
-- a filter, and nothing is discarded.
--
--   reply    a human wrote it. The only kind that is forwarded.
--   report   DMARC, TLS-RPT, or any multipart/report
--   bounce   a delivery status notification
--   auto     out-of-office and other RFC 3834 auto-replies
--
-- THE CLASSIFIER IS DELIBERATELY TIMID. A false positive means a letter from a
-- government office is recorded but never reaches the person who has to answer
-- it, and that is a far worse outcome than a DMARC report landing in an inbox.
-- Anything not positively identified as machine mail is `reply` and is
-- forwarded, so the failure mode is a wasted forward, never a lost letter.
--
-- Null means classified before this column existed. Not "unknown mail" -- those
-- rows were all forwarded under the old unconditional rule.

alter table public.mail_inbound
  add column if not exists kind text;

create index if not exists mail_inbound_kind_idx
  on public.mail_inbound (kind, received_at desc);

-- The queue a person actually works: human mail nobody has dealt with.
create index if not exists mail_inbound_waiting_idx
  on public.mail_inbound (received_at desc)
  where handled_at is null and (kind is null or kind = 'reply');
