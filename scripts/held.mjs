/**
 * The pre-publication hold console.
 *
 *   npm run held                       every report waiting, oldest first
 *   npm run held -- --report a1b2c3    one of them, in full, with what tripped it
 *   npm run held -- --publish a1b2c3   publish it. Counts from that moment
 *   npm run held -- --drop a1b2c3      leave it held forever, with a note
 *
 * WHAT IS IN THIS QUEUE, AND WHY IT IS SHORT ON PURPOSE. Reports publish
 * instantly (migration 0010). The single exception is a report whose text looks
 * like it names a person, which `lib/model/names.ts` catches at submit and
 * lands in `state='unverified'` instead. That state predates 0010, is excluded
 * from every published view and policy, and the flag trigger already refuses to
 * lift it, so a held report counts toward nothing and is invisible to everyone
 * but this tool and the reporter's own `/track` lookup.
 *
 * The heuristic is tuned to miss a bare given name rather than to hold
 * everything, precisely so this queue stays readable. If it is ever long, the
 * heuristic is wrong, not the operator -- read lib/model/names.ts before
 * grinding through it.
 *
 * WHY THIS IS A SCRIPT AND NOT A PAGE. Same answer as `npm run flags`, and it
 * is the stronger case of the two. That tool decides whether an accusation
 * STAYS visible; this one decides whether one BECOMES visible, and the reason
 * a report is sitting here is that it may carry a personal name, which is the
 * operator's own liability under the Cyber Security Ordinance 2025 s.25. A web
 * login that can publish that is a credential worth phishing. The admin
 * dashboard at xtx.somossha.me is read-only for exactly this reason and must
 * not grow a button for this.
 *
 * PUBLISHING IS THE DECISION, NOT THE DEFAULT. There is no --publish-all, and
 * there should not be. Each of these needs a human to have read the narrative
 * and confirmed no person is named in it. If a name IS there, the honest move
 * is to edit nothing and --drop it: this tool deliberately cannot rewrite a
 * citizen's words, because a ledger that edits complaints before publishing
 * them is not a record of what people said.
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const flag = name => {
  const i = argv.indexOf(`--${name}`)
  return i === -1 ? null : (argv[i + 1] ?? null)
}

const publish = (flag('publish') ?? '').trim().toLowerCase()
const drop = (flag('drop') ?? '').trim().toLowerCase()
const onlyReport = (flag('report') ?? '').trim().toLowerCase()
const note = flag('note')

if (publish && drop) {
  console.error('Pick one of --publish and --drop.')
  process.exit(1)
}
for (const [name, v] of [['publish', publish], ['drop', drop], ['report', onlyReport]]) {
  if (v && !/^[0-9a-f]{6}$/.test(v)) {
    console.error(`--${name} takes a 6 character hex id.`)
    process.exit(1)
  }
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

const FIELDS = 'id,state,subject,narrative,office_id,office_detail,role,district_id,created_at,review_note'

// ---------------------------------------------------------------------------
// Deciding
// ---------------------------------------------------------------------------
if (publish || drop) {
  const id = publish || drop

  const { data: before, error: readErr } = await db
    .from('reports').select('id,state,subject').eq('id', id).maybeSingle()
  if (readErr || !before) {
    console.error(`No report ${id}.`)
    process.exit(1)
  }
  if (before.state !== 'unverified') {
    // Not an error worth a non-zero exit on its own, but say so plainly rather
    // than reporting success for a no-op. A report already published, or pulled
    // by the flag breaker, is not this tool's business.
    console.error(`Report ${id} is '${before.state}', not held. Nothing to do.`)
    console.error(before.state === 'hidden' ? `It was pulled by a flag. Use: npm run flags -- --report ${id}` : '')
    process.exit(1)
  }

  if (drop && !note) {
    console.error('--drop needs --note "why", because this is the record of a')
    console.error('citizen\'s complaint being permanently withheld.')
    process.exit(1)
  }

  /**
   * `review_note` is anon-readable (a known gap in TODO.md), so nothing goes in
   * it that should not be public. A publish records no note at all and a drop
   * records only the operator's stated reason, never the matched text -- the
   * whole point of withholding a report is not to republish the name in a
   * column beside it.
   */
  const patch = publish
    ? { state: 'documented', reviewed_at: new Date().toISOString() }
    : { reviewed_at: new Date().toISOString(), review_note: note }

  const { error: writeErr } = await db.from('reports').update(patch).eq('id', id)
  if (writeErr) {
    console.error(`Could not update ${id}: ${writeErr.message}`)
    process.exit(1)
  }

  if (publish) {
    console.log(`Published ${id} — "${before.subject}".`)
    console.log(`It is public now and its figures are in the ledger.`)
    console.log(`If that was wrong, a names_person flag pulls it at two.`)
  } else {
    console.log(`Left ${id} held — "${before.subject}".`)
    console.log(`Reason recorded: ${note}`)
    console.log(`Nothing is deleted. It stays readable here and on the reporter's /track.`)
  }
  process.exit(0)
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------
if (onlyReport) {
  const { data, error } = await db.from('reports').select(FIELDS).eq('id', onlyReport).maybeSingle()
  if (error || !data) {
    console.error(`No report ${onlyReport}.`)
    process.exit(1)
  }
  console.log(`${data.id}  ${data.state}  ${new Date(data.created_at).toISOString().slice(0, 16).replace('T', ' ')}`)
  console.log(`office:   ${data.office_id}${data.office_detail ? ` · ${data.office_detail}` : ''}`)
  console.log(`district: ${data.district_id}`)
  if (data.role) console.log(`role:     ${data.role}`)
  if (data.review_note) console.log(`note:     ${data.review_note}`)
  console.log(`\nsubject:  ${data.subject}\n`)
  console.log(data.narrative)
  console.log(`\n---`)
  console.log(`Read the whole thing before deciding. Then:`)
  console.log(`  npm run held -- --publish ${data.id}`)
  console.log(`  npm run held -- --drop ${data.id} --note "names an individual"`)
  process.exit(0)
}

const { data: rows, error } = await db
  .from('reports')
  .select(FIELDS)
  .eq('state', 'unverified')
  .order('created_at', { ascending: true })

if (error) {
  console.error(`Could not read the queue: ${error.message}`)
  process.exit(1)
}

if (!rows.length) {
  console.log('Nothing held. Every report that has arrived is published.')
  process.exit(0)
}

console.log(`${rows.length} report${rows.length === 1 ? '' : 's'} held before publication, oldest first.\n`)
for (const r of rows) {
  const age = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86_400_000)
  console.log(`${r.id}  ${age}d  ${r.office_id} · ${r.district_id}`)
  console.log(`      ${r.subject}`)
  if (r.review_note) console.log(`      dropped: ${r.review_note}`)
  console.log(`      npm run held -- --report ${r.id}`)
  console.log('')
}
// The oldest one is the number that matters: a citizen is waiting on it and
// nothing else in the system will chase it.
const oldest = Math.floor((Date.now() - new Date(rows[0].created_at).getTime()) / 86_400_000)
if (oldest >= 2) console.log(`The oldest has been waiting ${oldest} days.`)
