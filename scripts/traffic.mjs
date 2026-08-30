/**
 * Traffic report: totals, the daily series, and the change day on day.
 *
 *   node scripts/traffic.mjs [--days 30]
 *
 * "VISITORS SINCE INCEPTION" IS A SUM OF DAILY UNIQUES, and the report says so
 * rather than printing a bigger number quietly. The visitor digest rotates at
 * midnight by design (migration 0020), so a reader who comes on three days is
 * three in this total. Counting them once would need the digests linked across
 * days, which is the tracking the schema exists to prevent. The honest figure is
 * the one that can be computed without giving that up.
 */
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync(`${process.env.HOME}/Projects/somossha-web/.env.local`, 'utf8')
    .split('\n').filter(l => l.includes('=') && !l.startsWith('#'))
    .map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]))

const url = env.NEXT_PUBLIC_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('missing supabase env'); process.exit(1) }

const days = Number(process.argv[process.argv.indexOf('--days') + 1]) || 30

const res = await fetch(`${url}/rest/v1/traffic_daily?select=*&order=day.desc&limit=${days}`,
  { headers: { apikey: key, Authorization: `Bearer ${key}` } })
if (!res.ok) {
  console.error(`traffic_daily unreadable (${res.status}). Has migration 0020 been applied?`)
  process.exit(1)
}
const rows = (await res.json()).reverse()
if (!rows.length) { console.log('no visits recorded yet'); process.exit(0) }

const totalVisitors = rows.reduce((a, r) => a + Number(r.visitors), 0)
const totalViews = rows.reduce((a, r) => a + Number(r.pageviews), 0)

console.log(`somossha.me traffic, ${rows[0].day} to ${rows[rows.length - 1].day}`)
console.log()
console.log('day           visitors   pageviews    change')
console.log('------------------------------------------------')
rows.forEach((r, i) => {
  const prev = i ? Number(rows[i - 1].visitors) : null
  const now = Number(r.visitors)
  // No percentage against a zero day: "+Inf%" is not a fact about traffic.
  const change = prev === null ? '' : prev === 0 ? (now ? '  new' : '    0')
    : `${now >= prev ? '+' : ''}${(((now - prev) / prev) * 100).toFixed(1)}%`
  console.log(`${r.day}   ${String(r.visitors).padStart(8)}   ${String(r.pageviews).padStart(9)}   ${change.padStart(7)}`)
})
console.log('------------------------------------------------')
console.log(`${String(totalVisitors).padStart(21)}   ${String(totalViews).padStart(9)}`)
console.log()
console.log(`daily uniques summed over ${rows.length} day(s): ${totalVisitors}`)
console.log('a reader who returns on another day counts again; the visitor digest')
console.log('rotates at midnight so it cannot be linked across days, by design.')
