/**
 * Ask Resend what actually happened to every letter the tracker says was sent.
 *
 * The tracker records what the API ACCEPTED, not what was DELIVERED. Those are
 * different events minutes apart, and a hard bounce lands in the second one
 * only. That gap is not cosmetic: `send-batch.mjs` is idempotent on the
 * presence of a slug in the tracker, so a bounced office is skipped by every
 * future run and is invisible forever unless something asks the provider.
 * This is that something.
 *
 *   ... delivery-sweep.mjs             report only, writes nothing
 *   ... delivery-sweep.mjs --write     copy last_event into the tracker
 *   ... delivery-sweep.mjs --limit 20  stop after 20 lookups
 *
 * READ-ONLY BY DEFAULT. Deciding what to do about a bounce is a judgement
 * about re-contacting a government office, so this tool reports and stops.
 *
 * ZeptoMail rows cannot be swept. Its ids are opaque, the token is send-only,
 * and the trial is closed, so those 99 offices have no observable delivery
 * state through any path available here. They are counted, never guessed at.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const LOG = 'outreach/tracker.json'
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d }
const WRITE = process.argv.includes('--write')

const key = process.env.RESEND_API_KEY
if (!key) { console.error('RESEND_API_KEY is not set'); process.exit(1) }

const rows = JSON.parse(readFileSync(LOG, 'utf8'))
// A Resend id is a UUID. The earliest rows predate the provider field, so the
// id shape is the reliable test, not `provider`.
const isResend = r => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(r.messageId ?? '')
const queryable = rows.filter(isResend)
const opaque = rows.filter(r => !isResend(r))

const limit = Number(arg('limit', queryable.length))
const sleep = ms => new Promise(r => setTimeout(r, ms))

console.log(`tracker ${rows.length} | resend ${queryable.length} | zeptomail, unqueryable ${opaque.length}`)
console.log(`sweeping ${Math.min(limit, queryable.length)}, about ${Math.ceil(Math.min(limit, queryable.length) * 0.55 / 60)} min\n`)

const events = {}
const bad = []
const errors = []
let n = 0

for (const row of queryable.slice(0, limit)) {
  // Resend allows 2 requests a second. One 429 in a 381-row sweep would
  // otherwise be recorded as an unknown state for a letter that was fine.
  await sleep(550)
  let event = null
  for (let attempt = 0; attempt < 3 && !event; attempt++) {
    try {
      const res = await fetch(`https://api.resend.com/emails/${row.messageId}`,
        { headers: { Authorization: `Bearer ${key}` } })
      if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue }
      const body = await res.json()
      if (!res.ok) { errors.push([row.slug, body?.message ?? res.status]); break }
      event = body.last_event ?? 'unknown'
    } catch (e) {
      if (attempt === 2) errors.push([row.slug, String(e?.message ?? e)])
      else await sleep(2000 * (attempt + 1))
    }
  }
  if (!event) continue
  events[event] = (events[event] ?? 0) + 1
  if (event !== 'delivered') bad.push([row.slug, row.to, event])
  if (WRITE) row.deliveryState = event
  if (++n % 25 === 0) console.log(`  ${n} checked`)
}

console.log(`\nchecked ${n} of ${queryable.length}`)
console.log(Object.entries(events).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${k.padEnd(12)} ${v}`).join('\n'))

if (bad.length) {
  console.log(`\nNOT DELIVERED (${bad.length}):`)
  for (const [slug, to, event] of bad) console.log(`  ${event.padEnd(10)} ${slug.padEnd(32)} ${to}`)
}
if (errors.length) {
  console.log(`\nLOOKUP FAILED (${errors.length}), state unknown, NOT a bounce:`)
  for (const [slug, why] of errors) console.log(`  ${slug.padEnd(32)} ${why}`)
}
console.log(`\n${opaque.length} zeptomail rows have no observable delivery state.`)

if (WRITE) {
  // Matches send-batch.mjs, which owns this file. A different indent here
  // reformats all 486 rows and hides the handful of states that actually moved.
  writeFileSync(LOG, JSON.stringify(rows, null, 1))
  console.log(`\nwrote last_event into ${LOG} for ${n} rows`)
} else {
  console.log('\nreport only, tracker untouched. --write records these states.')
}
