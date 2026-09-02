-- The reply queue was 30 messages and not one of them was from a person.
--
-- 0026 took the machine mail out of the queue and the queue immediately filled
-- again, from a source that migration did not anticipate: this project's own
-- outreach previews. Every custom letter is mailed to ops@ for review before it
-- ships, ops@ routes through the inbound worker, and a preview sets no
-- machine-mail header of any kind, because a preview IS a real letter sent
-- through the real code path. That is the point of it. So the classifier read
-- all 27 as human replies, correctly by its own rules.
--
-- Two things followed, both live:
--
--   1. Each preview was forwarded into the personal Gmail account that 0026 had
--      just stopped over-forwarding to, the one already refusing mail with
--      `421 4.7.28`. The forward budget went back to being spent on our own
--      outbound copy.
--   2. The daily heartbeat says "N repl(y/ies) are unanswered" and links the
--      dashboard. N was 27, all of them ours. An operator who opens that link
--      three mornings running and finds only their own drafts stops opening it,
--      and the morning a UNO's office does write back is the morning it is
--      ignored.
--
-- A NEW KIND, because none of the four fit. It is not `auto` (nothing
-- auto-generated it), not `report`, not `bounce`, and calling it `reply` is the
-- bug. `self` says the true thing: this project's mail arriving at this
-- project's inbox.
--
--   self   sent by us, to us. Recorded, forwarded, never waiting.
--
-- FORWARDED BUT NOT WAITING, and the first version of this got that wrong by
-- treating them as one decision. `self` was made non-forwarding, which stopped
-- the outreach previews reaching ops@ at all, and those previews are the entire
-- mechanism by which a custom letter is read before it ships. The standing rule
-- that every letter is reviewed and then sent had quietly become sent
-- unreviewed. It lasted about an hour, and it was caught by the operator asking
-- why no preview had arrived, not by anything here.
--
-- So `kind` answers two questions, and they are not the same question:
--
--   does a person have to read this   ->  reply, self
--   is someone waiting on an answer   ->  reply only
--
-- A preview has to be read and needs no reply. A DMARC report needs neither.
-- Only the second question belongs in the waiting index below.
--
-- Deliberately still recorded, too. A preview reaching ops@ is the proof the
-- review path works end to end, and losing that proof to tidy a queue would be a
-- bad trade. `kind` has only ever decided routing, not retention, and this keeps
-- it that way. Nothing is deleted here.

-- ---------------------------------------------------------------------------
-- The 30 rows that are already here
-- ---------------------------------------------------------------------------
-- handled_at is left NULL throughout, on purpose. Marking them handled would
-- say a person read them and decided; they are dropping out of `waiting`
-- because they are finally classified correctly, and those are different facts.
-- The one that would survive a restore is the second.

-- 27 previews, from ops+<uuid>_vt1@bounce-zem.somossha.me. ZeptoMail returns
-- them from a SUBDOMAIN, so `= 'somossha.me'` matches none of them and the
-- suffix test is the load-bearing half. Anchored on a leading dot so a lookalike
-- domain ending in `somossha.me` cannot match.
update public.mail_inbound
   set kind = 'self'
 where kind is distinct from 'self'
   and (
     split_part(from_address, '@', 2) = 'somossha.me'
     or split_part(from_address, '@', 2) like '%.somossha.me'
   );

-- THE SPECIFIC RULE RUNS BEFORE THE GENERAL ONE, and the first draft of this
-- file had them the other way round. `noreply-dmarc-support@google.com` starts
-- with `noreply`, so a generic noreply test claims the DMARC aggregates and the
-- rule written for them updates nothing. Both kinds are non-forwarded, so the
-- routing came out right and only the label was wrong, which is exactly the
-- sort of error that survives review.

-- The two Google DMARC aggregates. Null because they predate 0026, not because
-- anything was unsure about them. Written to catch a mislabel as well as a
-- null, so replaying this file over a database the first draft already touched
-- corrects it instead of skipping it.
update public.mail_inbound
   set kind = 'report'
 where kind is distinct from 'report'
   and (
     from_address ~* '^noreply-dmarc-support@google\.com$'
     or subject ~* '^report domain:'
   );

-- The mail provider's own account notification. Third-party, so not `self`:
-- calling another company's mail ours would be false, and `auto` is already
-- true of it. It says outright that nobody is reading the other end.
--
-- Matches `reply` as well as null. This row arrived after 0026 and so was
-- classified, wrongly, as a human letter; a null-only test left the one message
-- in the queue that this migration was written to clear.
update public.mail_inbound
   set kind = 'auto'
 where (kind is null or kind = 'reply')
   and split_part(from_address, '@', 2) <> 'somossha.me'
   and from_address ~* '^(no-?reply|do-?not-?reply|donotreply)([+.-]|@)';

-- ---------------------------------------------------------------------------
-- The queue
-- ---------------------------------------------------------------------------
-- Unchanged in shape and restated only so the predicate is readable in one
-- file: `self` drops out through `kind = 'reply'` already, exactly as `report`
-- and `bounce` do. Null stays in because a row from before 0026 was forwarded
-- as human mail under the old unconditional rule and is still someone's to
-- answer.
--
-- /api/heartbeat counts with this same predicate. If either changes the other
-- has to, or the dashboard and the daily mail will disagree about what is
-- waiting, which is worse than either being wrong alone.
create index if not exists mail_inbound_waiting_idx
  on public.mail_inbound (received_at desc)
  where handled_at is null and (kind is null or kind = 'reply');
