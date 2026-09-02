/**
 * What each campaign actually produced.
 *
 *   npm run funnel               the last 30 days
 *   npm run funnel -- --days 7   a shorter window
 *
 * READS THREE COUNTERS AND DIVIDES THEM. `campaign_daily` holds no visitor
 * identity by design, so `land`, `report` and `filed` are independent totals and
 * not a path anyone walked. A ratio here is "how many landed, how many opened
 * the form" and never "this person landed and then filed". Migration 0028 says
 * why that trade was made and it is not a limitation to be engineered around.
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

const by = new Map()
for (const r of data) {
  const row = by.get(r.src) ?? { land: 0, report: 0, filed: 0 }
  row[r.step] += r.hits
  by.set(r.src, row)
}

const pct = (a, b) => (b === 0 ? '  -  ' : `${((a / b) * 100).toFixed(1)}%`.padStart(6))

console.log(`\nsince ${since}\n`)
console.log(`  ${'source'.padEnd(24)} ${'land'.padStart(6)} ${'form'.padStart(6)} ${'filed'.padStart(6)}   form/land  filed/land`)
console.log(`  ${'-'.repeat(24)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)}   ---------  ----------`)

const total = { land: 0, report: 0, filed: 0 }
for (const [src, r] of [...by.entries()].sort((a, b) => b[1].land - a[1].land)) {
  total.land += r.land; total.report += r.report; total.filed += r.filed
  console.log(
    `  ${src.padEnd(24)} ${String(r.land).padStart(6)} ${String(r.report).padStart(6)} ` +
    `${String(r.filed).padStart(6)}     ${pct(r.report, r.land)}      ${pct(r.filed, r.land)}`,
  )
}

console.log(`  ${'-'.repeat(24)} ${'-'.repeat(6)} ${'-'.repeat(6)} ${'-'.repeat(6)}`)
console.log(
  `  ${'all'.padEnd(24)} ${String(total.land).padStart(6)} ${String(total.report).padStart(6)} ` +
  `${String(total.filed).padStart(6)}     ${pct(total.report, total.land)}      ${pct(total.filed, total.land)}`,
)

// Said out loud because the ratios above look like a funnel and are not one.
console.log('\nIndependent counters, not a tracked path. See migration 0028.')
