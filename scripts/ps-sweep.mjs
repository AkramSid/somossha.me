/**
 * Sweep the pourashava round's mail for bounces and replies.
 *
 * The tracker records what ZeptoMail ACCEPTED, not what was DELIVERED, and the
 * provider's token is send-only, so there is no API to ask. But every event
 * comes back to us on its own: ZeptoMail's VERP return-path delivers a copy of
 * the world's problem mail to ops@somossha.me, where the inbound worker files
 * it in Supabase's mail_inbound table. This script reads that table and maps
 * each event onto a tracker row.
 *
 *   npm run ps:sweep                  report only, writes nothing
 *   npm run ps:sweep -- --write      copy repliedAt/bouncedAt into the tracker
 *
 * READ-ONLY BY DEFAULT. Marking a bounce (or, worse, a generated reply)
 * decides whether an office ever gets contacted again, so this tool reports
 * and stops unless told to write.
 *
 * WHY A BODY TEXT THAT SAYS "PREVIEW" IS NOT A BOUNCE
 *   ZeptoMail delivers the sender a notification copy of problem mail with a
 *   VERP Return-Path of `ops+<uuid>_vt1@bounce-zem.somossha.me`. The uuid in
 *   that path is the message ZeptoMail gave the original send, which is exactly
 *   the token embedded in the tracker's opaque messageId (`...m1.<uuid>.<hex>`).
 *   A real letter's notification therefore matches a tracker row; a preview
 *   (never written to the tracker) matches nothing and is ignored. The match is
 *   on the machine address, never on the PR body, which any preview could fake.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const TRACKER = '/Users/amsiddique/second-brain/raw/Somossha Outreach/ps-round/ps-tracker.json'
const WRITE = process.argv.includes('--write')

const loadEnv = () => {
  const env = {}
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const i = line.indexOf('=')
    if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return env
}

const env = loadEnv()
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set in .env.local')
  process.exit(1)
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const rows = JSON.parse(readFileSync(TRACKER, 'utf8'))
const uuidByRow = new Map()
for (const r of rows) {
  const m = String(r.messageId ?? '').match(/\.m1\.([0-9a-f-]{36})\.[0-9a-f]+$/)
  if (m) uuidByRow.set(m[1], r)
}

const earliest = rows.reduce((a, r) => (r.sentAt && r.sentAt < a ? r.sentAt : a), '9999')
const { data, error } = await db.from('mail_inbound')
  .select('*').gte('received_at', earliest).order('received_at', { ascending: true })

if (error) { console.error('mail_inbound query failed:', error.message); process.exit(1) }

const MACHINE = new Set(['self', 'auto', 'report', 'bounce'])
const bounces = []
const replies = []
const noise = []
const unknown = []

for (const row of data) {
  const from = String(row.from_address ?? '')
  const kind = String(row.kind ?? '')

  // ZeptoMail's VERP notification for a problem send.
  const verp = from.match(/^ops\+([0-9a-f-]{36})_vt1@bounce-zem\./)
  if (verp) {
    const tracked = uuidByRow.get(verp[1])
    if (tracked) bounces.push({ row, tracked, at: row.received_at })
    else noise.push({ row, reason: 'untracked message (preview/probe)' })
    continue
  }

  // Machine mail that is not a VERP notification.
  if (kind === 'bounce' || /^mailer-daemon@|^postmaster@|^bounces?[+-]/.test(from)) {
    noise.push({ row, reason: `machine kind=${kind}` })
    continue
  }
  if (MACHINE.has(kind)) {
    noise.push({ row, reason: `kind=${kind}` })
    continue
  }

  // Everything left is a person typing to ops@. Attribute it if the sender is
  // one of the offices we wrote to, else surface it for a human to read.
  const tracked = rows.find(r => String(r.email).toLowerCase() === from.toLowerCase())
  if (tracked) replies.push({ row, tracked, at: row.received_at })
  else unknown.push({ row, reason: 'unmatched sender' })
}

console.log(`tracker ${rows.length} | inbound since ${earliest.slice(0, 16)}: ${data.length} rows`)
console.log(`  bounces matched to tracker: ${bounces.length}`)
console.log(`  replies matched to tracker: ${replies.length}`)
console.log(`  previews/noise ignored:    ${noise.length}`)
console.log(`  unmatched senders:         ${unknown.length}\n`)

for (const { row, tracked, at } of bounces) {
  console.log(`BOUNCE  ${at.slice(0, 16)}  ${tracked.email}  ${tracked.officer} ${tracked.pourashavaBn} (${tracked.district})`)
}
for (const { row, tracked, at } of replies) {
  console.log(`REPLY   ${at.slice(0, 16)}  ${at === '2026-09-20T02:39:05' ? '' : tracked.email}  ${tracked.officer} ${tracked.pourashavaBn} (${tracked.district})`)
  const t = String(row.subject ?? '').replace(/\s+/g, ' ')
  console.log(`        subject: ${t.slice(0, 110)}`)
}
for (const { row, reason } of noise) {
  console.log(`IGNORE  ${row.received_at.slice(0, 16)}  ${reason}  ${String(row.from_address ?? '').slice(0, 50)}`)
}
for (const { row, reason } of unknown) {
  console.log(`READ    ${row.received_at.slice(0, 16)}  ${reason}  ${String(row.from_address ?? '').slice(0, 50)}`)
  const t = String(row.subject ?? '').replace(/\s+/g, ' ')
  console.log(`        ${t.slice(0, 110)}`)
}

if (WRITE) {
  if (!bounces.length && !replies.length) { console.log('\nno events to write') }
  else {
    let changed = 0
    for (const { tracked, at } of [...bounces, ...replies]) {
      const field = bounces.some(b => b.tracked.email === tracked.email && b.at === at) ? 'bouncedAt' : 'repliedAt'
      if (!tracked[field]) { tracked[field] = at; changed++ }
    }
    if (changed) { writeFileSync(TRACKER, JSON.stringify(rows, null, 2) + '\n'); console.log(`\nwrote ${changed} event(s) to ${TRACKER}`) }
    else console.log('\nnothing new to write')
  }
}