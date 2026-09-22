/**
 * What each campaign actually produced.
 *
 *   npm run funnel               the last 30 days
 *   npm run funnel -- --days 7   a shorter window
 *
 * READS THREE COUNTERS AND DIVIDES THEM. `campaign_daily` holds no visitor
 * identity by design, so `land`, `report`, `quick` and `filed` are independent
 * totals and not a path anyone walked. A ratio here is "how many landed, how
 * many opened the form" and never "this person landed and then filed".
 * Migration 0028 says why that trade was made and it is not a limitation to be
 * engineered around.
 *
 * `report` is an open of the full eleven-question form; `quick` is an open of
 * the two-minute record at /report/quick. Both file through the same action, so
 * they share the `filed` counter. The ladder below describes the full form
 * only, because the quick form's own steps are three questions and its points
 * of loss are measured by `quick` and `filed` alone.
 *
 * The number that decides whether a push was worth running is `filed`. Landings
 * measure the letter; filings measure whether the site was worth the visit.
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const i = argv.indexOf('--days')
const days = i === -1 ? 30 : Number(argv[i + 1])
if (!Number.isFinite(days) || days < 1) {
  console.error('--days takes a positive number.')
  process.exit(1)
}

// .env.local is not loaded for a bare node script the way it is for Next.
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => {
      const n = l.indexOf('=')
      return [l.slice(0, n).trim(), l.slice(n + 1).trim()]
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
const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10)

const { data, error } = await db
  .from('campaign_daily')
  .select('src, step, hits')
  .gte('day', since)

if (error) {
  console.error(error.message)
  process.exit(1)
}

if (!data?.length) {
  console.log(`No campaign traffic recorded since ${since}.`)
  console.log('Nothing has been tagged yet. Links need ?src=<name> to be counted.')
  process.exit(0)
}

const ZERO = () => ({ land: 0, report: 0, quick: 0, where: 0, what: 0, count: 0, proof: 0, send: 0, filed: 0 })

const by = new Map()
const total = ZERO()
for (const r of data) {
  const row = by.get(r.src) ?? ZERO()
  // A step this script has not been taught about is skipped rather than added,
  // because `+= hits` onto an absent key yields NaN and one unknown value would
  // blank a whole column.
  if (!(r.step in row)) continue
  row[r.step] += r.hits
  total[r.step] += r.hits
  by.set(r.src, row)
}

const pct = (a, b) => (b === 0 ? '  -  ' : `${((a / b) * 100).toFixed(1)}%`.padStart(6))

console.log(`\nsince ${since}\n`)
console.log(`  ${'source'.padEnd(24)} ${'land'.padStart(6)} ${'form'.padStart(6)} ${'quick'.padStart(6)} ${'filed'.padStart(6)}   form/land  quick/land  filed/land`)
console.log(`  ${'-'.repeat(24)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)}   ---------  ----------  ----------`)

for (const [src, r] of [...by.entries()].sort((a, b) => b[1].land - a[1].land)) {
  console.log(
    `  ${src.padEnd(24)} ${String(r.land).padStart(6)} ${String(r.report).padStart(6)} ` +
    `${String(r.quick).padStart(6)} ${String(r.filed).padStart(6)}     ` +
    `${pct(r.report, r.land)} ${pct(r.quick, r.land)} ${pct(r.filed, r.land)}`,
  )
}

console.log(`  ${'-'.repeat(24)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)}`)
console.log(
  `  ${'all'.padEnd(24)} ${String(total.land).padStart(6)} ${String(total.report).padStart(6)} ` +
  `${String(total.quick).padStart(6)} ${String(total.filed).padStart(6)}     ` +
  `${pct(total.report, total.land)} ${pct(total.quick, total.land)} ${pct(total.filed, total.land)}`,
)

/**
 * Where inside the form people stop.
 *
 * `form/land` above says how many got as far as opening the form; this says
 * what happened after. The column that matters is `kept`, the share of the
 * PREVIOUS stage that reached this one, because a single step losing most of
 * its arrivals is a specific fixable thing and a slow bleed across six is not.
 *
 * Every stage is a subset of the one before it, so the ladder only descends. If
 * it ever climbs, a step is being counted more than once per reporter.
 */
const LADDER = [
  ['report', 'form opened (asks: what kind)'],
  ['where', 'which office'],
  ['what', 'what happened'],
  ['count', 'how much, how long'],
  ['proof', 'evidence'],
  ['send', 'review and send'],
  ['filed', 'FILED'],
]

console.log('\n\ninside the form\n')
console.log(`  ${'stage'.padEnd(32)} ${'reached'.padStart(8)}  ${'kept'.padStart(6)}  ${'of form'.padStart(7)}`)
console.log(`  ${'-'.repeat(32)} ${'-'.repeat(8)}  ${'-'.repeat(6)}  ${'-'.repeat(7)}`)

const opened = total.report
let prev = null
for (const [step, label] of LADDER) {
  const n = total[step]
  console.log(
    `  ${label.padEnd(32)} ${String(n).padStart(8)}  ` +
    `${prev === null ? '   -  ' : pct(n, prev)}  ${step === 'report' ? '   -   ' : pct(n, opened).padStart(7)}`,
  )
  prev = n
}

if (opened === 0) {
  console.log('\nNobody has opened the form in this window, so the ladder says nothing yet.')
} else if (total.where === 0 && total.send === 0) {
  console.log('\nNo step counters yet. Only reporters arriving AFTER migration 0029 shipped')
  console.log('are counted here, so a window spanning that deploy shows form opens and')
  console.log('nothing after them. Not a drop-off.')
}

// Said out loud because the ratios above look like a funnel and are not one.
console.log('\nIndependent counters, not a tracked path. See migrations 0028 and 0029.')
