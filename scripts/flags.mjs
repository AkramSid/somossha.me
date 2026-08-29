/**
 * The flag review console.
 *
 *   npm run flags                        every flag nobody has decided yet
 *   npm run flags -- --all               include the ones already decided
 *   npm run flags -- --report a1b2c3     one report, every flag on it
 *   npm run flags -- --uphold  <flagId>  the flag is right. The report stays down
 *   npm run flags -- --dismiss <flagId>  the flag is wrong. Stops counting
 *
 * WHY THIS IS A SCRIPT AND NOT A PAGE. Same answer as `npm run export` and
 * `npm run notice`, and it matters more here than in either. This tool decides
 * whether a published accusation against a named public office stays visible.
 * A web console for that needs a login; a login is a credential that can be
 * phished, reused or subpoenaed, and under the Cyber Security Ordinance 2025 the
 * liability sits on the operator. "Whoever holds the password can unpublish
 * evidence of government misconduct, from anywhere" is not a sentence this
 * project can afford to make true. The service-role key lives in .env.local and
 * has never left it.
 *
 * WHAT UPHOLDING AND DISMISSING ACTUALLY DO. Nothing directly. `apply_flags` in
 * migration 0010 is a trigger on every insert, update and delete of a flag, and
 * it RECOMPUTES from scratch rather than incrementing:
 *
 *   trip = any single reason has >= flag_threshold(reason) distinct flaggers,
 *          counting flags where coalesce(upheld, true)
 *
 * So `upheld = null` (nobody has looked) counts, `true` counts, and `false` does
 * not. Dismissing the flag that pushed a report over its threshold un-hides the
 * report on the spot, with no second step and nothing to remember to run. That
 * is deliberate: a moderation queue whose effects need a follow-up action is a
 * queue that silently leaves reports down.
 *
 * THE ASYMMETRY IS THE POINT, and it is why this tool prints thresholds next to
 * counts rather than a single verdict. `names_person` and `shows_face` trip at 2
 * because they are the operator's legal exposure and a wrong takedown is
 * reversible. `false_claim` needs 5, because a low bar there hands anyone with
 * two browsers a delete button for reports about their own office. When you
 * dismiss a false_claim flag you are usually looking at that second thing.
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const flag = name => {
  const i = argv.indexOf(`--${name}`)
  return i === -1 ? null : (argv[i + 1] ?? null)
}
const has = name => argv.includes(`--${name}`)

const uphold = flag('uphold')
const dismiss = flag('dismiss')
const onlyReport = (flag('report') ?? '').trim().toLowerCase()
const showAll = has('all')

if (uphold && dismiss) {
  console.error('Pick one of --uphold and --dismiss.')
  process.exit(1)
}
if (onlyReport && !/^[0-9a-f]{6}$/.test(onlyReport)) {
  console.error('--report takes a 6 character hex id.')
  process.exit(1)
}

// .env.local is not loaded for a bare node script the way it is for Next.
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)
for (const [k, v] of Object.entries(env)) process.env[k] ??= v

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (env or .env.local).')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })

// Mirrors public.flag_threshold. Duplicated rather than read over the wire
// because this is a display aid; the database remains the only thing that
// actually decides, in the trigger.
const THRESHOLD = {
  names_person: 2, shows_face: 2, abusive: 3, false_claim: 5, duplicate: 5, other: 6,
}

// ---------------------------------------------------------------------------
// Deciding
// ---------------------------------------------------------------------------
if (uphold || dismiss) {
  const id = uphold ?? dismiss
  const verdict = Boolean(uphold)

  const { data: before, error: readErr } = await db
    .from('flags')
    .select('id,report_id,reason,upheld')
    .eq('id', id)
    .maybeSingle()
  if (readErr || !before) {
    console.error(`No flag ${id}.`)
    process.exit(1)
  }

  // Read the state BEFORE the trigger fires, so the line at the end can say
  // whether this decision actually changed anything. Comparing only the state
  // afterwards reports "brought the report back" for every dismissal on a report
  // that was never hidden, which is a lie about the one thing this tool is for.
  const { data: was } = await db
    .from('reports')
    .select('state')
    .eq('id', before.report_id)
    .maybeSingle()

  const { error } = await db
    .from('flags')
    .update({ upheld: verdict, handled_at: new Date().toISOString() })
    .eq('id', id)
  if (error) {
    console.error(`Could not record that: ${error.message}`)
    process.exit(1)
  }

  // The trigger has already recomputed by the time the update returns, so the
  // state read below is the consequence and not a guess at one.
  const { data: after } = await db
    .from('reports')
    .select('id,state')
    .eq('id', before.report_id)
    .maybeSingle()

  console.log(`${verdict ? 'Upheld' : 'Dismissed'} ${id} (${before.reason}) on report ${before.report_id}.`)
  console.log(`Report is now: ${after?.state ?? 'unknown'}`)
  if (was?.state === 'hidden' && after?.state !== 'hidden') {
    console.log('That took the last reason back under its threshold: the report is public again.')
  } else if (was?.state !== 'hidden' && after?.state === 'hidden') {
    console.log('That crossed a threshold: the report has been pulled from public view.')
  }
  process.exit(0)
}

// ---------------------------------------------------------------------------
// Listing
// ---------------------------------------------------------------------------
let q = db
  .from('flags')
  .select('id,report_id,reason,note,link,upheld,handled_at,created_at,flagger_hash')
  .order('created_at', { ascending: false })
if (onlyReport) q = q.eq('report_id', onlyReport)
if (!showAll && !onlyReport) q = q.is('upheld', null)

const { data: flags, error } = await q
if (error) {
  console.error(`Could not read flags: ${error.message}`)
  process.exit(1)
}
if (!flags?.length) {
  console.log(onlyReport ? `No flags on ${onlyReport}.` : 'No flags waiting. Nothing to review.')
  process.exit(0)
}

const reportIds = [...new Set(flags.map(f => f.report_id))]
const { data: reports } = await db
  .from('reports')
  .select('id,subject,state,office_id,district_id')
  .in('id', reportIds)
const byId = new Map((reports ?? []).map(r => [r.id, r]))

// Counting needs EVERY flag on these reports, not just the ones being listed:
// the point of the display is "how close is this to its threshold", and a filter
// on upheld would answer a different question.
const { data: allOnThese } = await db
  .from('flags')
  .select('report_id,reason,upheld,flagger_hash')
  .in('report_id', reportIds)

/** Distinct flaggers per reason, counting the way the trigger counts. */
function counts(reportId) {
  const seen = new Map()
  for (const f of allOnThese ?? []) {
    if (f.report_id !== reportId) continue
    if (f.upheld === false) continue // dismissed flags do not count
    const set = seen.get(f.reason) ?? new Set()
    set.add(f.flagger_hash)
    seen.set(f.reason, set)
  }
  return seen
}

console.log(`${flags.length} flag(s) across ${reportIds.length} report(s).\n`)

for (const rid of reportIds) {
  const r = byId.get(rid)
  const mine = flags.filter(f => f.report_id === rid)
  const c = counts(rid)

  console.log('='.repeat(72))
  console.log(`report ${rid}   state: ${r?.state ?? '?'}`)
  console.log(`  ${r?.subject ?? '(unreadable)'}`)
  console.log(`  ${r?.office_id ?? '?'} · ${r?.district_id ?? '?'}`)

  const tally = [...c.entries()]
    .map(([reason, set]) => {
      const n = set.size
      const t = THRESHOLD[reason] ?? 6
      return `${reason} ${n}/${t}${n >= t ? '  TRIPPED' : ''}`
    })
  console.log(`  counting: ${tally.length ? tally.join('   ') : 'nothing counts'}`)
  console.log('')

  for (const f of mine) {
    const decided = f.upheld === null || f.upheld === undefined
      ? 'undecided'
      : f.upheld ? 'upheld' : 'dismissed'
    console.log(`  [${f.id}] ${f.reason}  (${decided})  ${String(f.created_at).slice(0, 10)}`)
    if (f.note) console.log(`     note: ${f.note}`)
    if (f.link) console.log(`     link: ${f.link}`)
  }
  console.log('')
  const undecided = mine.filter(f => f.upheld === null || f.upheld === undefined)
  if (undecided.length) {
    console.log(`  npm run flags -- --dismiss ${undecided[0].id}     # the flag is wrong`)
    console.log(`  npm run flags -- --uphold  ${undecided[0].id}     # the flag is right`)
  }
  console.log('')
}

console.log('A dismissal recomputes immediately: if it takes a reason back under its')
console.log('threshold, the report returns to public view with no second step.')
