-- Two holes in the anonymous write path, found by asking the live database what
-- the public key can actually do rather than by reading the policies.
--
-- ---------------------------------------------------------------------------
-- 1. A CLIENT COULD SUPPLY ITS OWN IDENTITY, AND THE TAKEDOWN COUNTED IT
-- ---------------------------------------------------------------------------
-- `apply_flags` pulls a report when one reason reaches its threshold in
-- DISTINCT `flagger_hash` values, and `names_person` / `shows_face` trip at 2.
-- The hash is computed in the server action, from the address, under a pepper
-- that rotates daily -- but 0010 granted `insert (..., flagger_hash)` to anon,
-- and the RLS policy checks `upheld is null` and the report's state and nothing
-- about who is flagging.
--
-- So anyone holding the anon key -- which ships in every page's JavaScript --
-- could POST two rows to /rest/v1/flags with two invented flagger_hash values
-- and take any published report off the ledger. Two requests. The unique index
-- is (report_id, flagger_hash, reason), so varying the hash is all it takes.
--
-- On a site whose purpose is publishing allegations against government offices,
-- a two-request censorship button is the worst failure available, and it is
-- worse than the /track oracle 0005 was written to close.
--
-- `corroborations.voter_hash` and `petition_signatures.signer_hash` are the
-- same shape one step down: forge the identity, inflate confirms/disputes (which
-- feed the ranking) or a petition's signature count.
--
-- THE FIX IS TO TAKE THE WRITE AWAY FROM ANON, not to add a check. No RLS
-- policy can verify an HMAC whose input is an IP address the database never
-- sees. The three server actions already compute these hashes correctly; they
-- now insert under the service role, so the identity column is only ever set by
-- code that derived it. Reading stays public and unchanged -- flags are meant to
-- be visible, and that is the whole point of them.
--
-- `reports` KEEPS its anon insert. That path has no forgeable identity column
-- (0019 pins the state and zeroes every moderation and reply field, and the
-- contact columns were never in the grant), and holding it at arm's length from
-- the service role is deliberate: see lib/db-write.ts.

revoke insert on public.flags               from anon;
revoke insert on public.corroborations      from anon;
revoke insert on public.petition_signatures from anon;

drop policy if exists "anyone may flag a visible report"  on public.flags;
drop policy if exists "corroborate visible reports"       on public.corroborations;
drop policy if exists "corroborate published reports"     on public.corroborations;
drop policy if exists "anyone may sign"                   on public.petition_signatures;

-- ---------------------------------------------------------------------------
-- 2. THE APPLICATION RATE LIMIT WAS NOT ON THE PATH THAT MATTERS
-- ---------------------------------------------------------------------------
-- lib/ratelimit.ts runs inside the server action. `reports` is insertable by
-- anon by design, so a client can skip the action entirely and POST straight to
-- PostgREST, where nothing counts. RLS constrains the SHAPE of a row, never how
-- many of them arrive.
--
-- This is a ceiling on the table, not a per-client limit, because the database
-- cannot identify a client: no address reaches it, deliberately. A global
-- ceiling is the only throttle available here, and it is the right kind of
-- blunt -- it bounds the damage a flood can do without pretending to know who
-- is behind it.
--
-- THE NUMBERS ARE DELIBERATELY LOOSE. The ledger holds a handful of reports;
-- 20 a minute and 300 an hour are orders of magnitude above anything organic
-- and still turn "unbounded" into "300". Raise them here when real volume
-- approaches them -- a legitimate surge hitting this ceiling is a worse outcome
-- than a flood getting through, so this wants watching, not tightening.

create or replace function public.throttle_report_inserts() returns trigger
language plpgsql
security definer            -- so it may call rl_hit, which anon cannot reach
set search_path = public
as $$
begin
  if not public.rl_hit('reports:all:minute', 20, 60) then
    raise exception 'too many reports submitted right now, try again shortly'
      using errcode = 'check_violation';
  end if;
  if not public.rl_hit('reports:all:hour', 300, 3600) then
    raise exception 'too many reports submitted in the last hour, try again later'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists throttle_report_inserts on public.reports;

-- BEFORE INSERT ... FOR EACH ROW, and it counts every insert including the
-- service role's. Nothing on this site inserts a report except a citizen, so
-- there is no privileged path to exempt, and an exemption would be a hole
-- shaped exactly like the one above.
create trigger throttle_report_inserts
  before insert on public.reports
  for each row execute function public.throttle_report_inserts();
