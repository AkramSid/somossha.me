/**
 * The district-judge round. One letter, the district courts that publish an
 * email on their own <district>.judiciary.gov.bd portal.
 *
 *   npm run dj                        preview ONE sample letter to ops@
 *   npm run dj -- --list              who has been written to and who has not
 *   npm run dj -- --send --limit 10   send the first 10 unsent
 *   npm run dj -- --send              send everyone still unsent
 *
 * Same guards as the DC round (dc-send.mjs) and the same double rule: the
 * addresses are whatever each district court publishes on its own portal, and
 * NO ADDRESS IS EVER GUESSED. A district whose portal publishes no court email
 * (Dhaka's portal only lists the generic support@judiciary.gov.bd) gets no
 * letter and is recorded in dj-round/excluded.json, not silently forgiven.
 *
 * The roster is produced by scripts/dj-scan.mjs, which decodes the portals'
 * Cloudflare-obfuscated addresses and scores each candidate for "is this the
 * court's own address, not a legal-aid helpline or the generic footer".
 * dj-send-list.csv therefore carries the source URL the address was read from,
 * and this script refuses a row without one.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { renderPitch } from '../lib/email/pitch.ts'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/dj-round`
const LETTER = `${DIR}/pitch-dj-round.txt`
const LOG = `${ROUND}/dj-tracker.json`
const LIST_CSV = `${ROUND}/dj-send-list.csv`
const REVIEW_TO = 'ops@somossha.me'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const SEND = process.argv.includes('--send')
const SHOW = process.argv.includes('--list')
const LIMIT = Number(arg('limit', Infinity))
const DELAY = Number(arg('delay', 6)) * 1000

/** Quote-aware enough for a list that may carry a comma inside a Bangla name. */
function parseCsv(raw) {
  const rows = []
  for (const line of raw.trim().split('\n')) {
    const out = []
    let cur = '', qq = false
    for (const ch of line) {
      if (ch === '"') qq = !qq
      else if (ch === ',' && !qq) { out.push(cur); cur = '' }
      else cur += ch
    }
    out.push(cur)
    rows.push(out.map(c => c.trim()))
  }
  const head = rows.shift()
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : []
const done = new Set(log.filter(e => e.sent).map(e => e.email.toLowerCase()))

// The domains that appeared on the court portals, nothing else. A hypothetical
// address is exactly what this round forbids, so an address type not seen on a
// portal cannot make it past the roster.
const VALID = /^[a-z0-9._%+-]+@(gmail\.com|bdcourts\.gov\.bd|yahoo\.com)$/

const all = parseCsv(readFileSync(LIST_CSV, 'utf8'))
const rejected = []
const seen = new Set()
const roster = []
for (const r of all) {
  const email = (r.email ?? '').toLowerCase()
  if (!VALID.test(email)) { rejected.push([r.district_en, `${r.email || '(blank)'} (not an address type from a court portal)`]); continue }
  if (!r.district_bn) { rejected.push([r.district_en, 'no Bangla district name for the address block']); continue }
  if (!r.source) { rejected.push([r.district_en, `${email} (no portal source captured)`]); continue }
  if (seen.has(email)) { rejected.push([r.district_en, `${email} (duplicate in CSV)`]); continue }
  seen.add(email)
  roster.push({ ...r, email })
}

if (SHOW) {
  console.log(`list      ${all.length} rows -> ${roster.length} deliverable, ${rejected.length} rejected`)
  console.log(`sent      ${done.size}`)
  console.log(`remaining ${roster.filter(r => !done.has(r.email)).length}\n`)
  for (const r of roster) {
    const row = log.find(e => e.email.toLowerCase() === r.email && e.sent)
    console.log(`${r.email.padEnd(34)} ${(r.district_en ?? '').padEnd(14)} ${row ? 'SENT ' + row.sentAt.slice(0, 10) : '.'}`)
  }
  if (rejected.length) {
    console.log('\nrejected:')
    rejected.forEach(([d, e]) => console.log(`  ${d}: ${e}`))
  }
  process.exit(0)
}

if (rejected.length) {
  console.log(`${rejected.length} row(s) rejected and NOT written to:`)
  rejected.forEach(([d, e]) => console.log(`  ${d}: ${e}`))
  console.log()
}

const raw = readFileSync(LETTER, 'utf8')
if (!/\{\{district_bn\}\}/.test(raw)) { console.log('ABORT: letter has no {{district_bn}} field, so every court would get an unaddressed letter'); process.exit(1) }
if (!renderPitch(raw).subject) { console.log('ABORT: letter has no SUBJECT line'); process.exit(1) }

const previewBanner = (to, district, n, total) =>
  `<div style="background:#fffbe6;border-bottom:2px solid #e0c200;padding:14px 18px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#4a3f00">
     <strong>PREVIEW.</strong> Not sent to the recipient.<br>
     would go to: <strong>${to}</strong> (${district})<br>
     list: <code>dj-send-list.csv</code>, ${total} deliverable, ${n} still unsent<br>
     to ship the pilot: <code>npm run dj -- --send --limit 10</code>
   </div>`

const queue = roster.filter(r => !done.has(r.email))

if (!queue.length) { console.log('Nothing to do. Every court on the list has been written to.'); process.exit(0) }

// A preview of the round means ONE letter, not N copies in ops@.
const batch = SEND ? queue.slice(0, LIMIT) : queue.slice(0, 1)

console.log(SEND
  ? `SENDING FOR REAL: ${batch.length} of ${queue.length} unsent, ${DELAY / 1000}s apart`
  : `PREVIEW ONLY -> ${REVIEW_TO} (1 sample; ${queue.length} unsent on the list)`)
console.log(`ATTACHMENTS: none\n`)

let fails = 0
let sent = 0

for (const r of batch) {
  const letter = renderPitch(raw.replaceAll('{{district_bn}}', r.district_bn))
  if (letter.html.includes('{{') || letter.text.includes('{{')) {
    console.log(`ABORT at ${r.district_en}: an unsubstituted merge field survived rendering`)
    break
  }

  // NO ATTACHMENT, ever. lib/mail.ts says why: from an unknown sender it is the
  // strongest spam signal a cold message carries.
  const res = await send({
    identity: 'office',
    kind: 'campaign',
    to: SEND ? r.email : REVIEW_TO,
    subject: SEND ? letter.subject : `[PREVIEW to ${r.email}] ${letter.subject}`,
    text: SEND ? letter.text : `PREVIEW. Not sent to the recipient.\nwould go to: ${r.email} (${r.district_bn})\n\n\n${letter.text}`,
    html: SEND ? letter.html : previewBanner(r.email, r.district_bn, queue.length, roster.length) + letter.html,
  })

  const ok = !!res?.data?.id
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.email.padEnd(34)} ${r.district_en}`)

  if (!ok) {
    console.log(`     ${JSON.stringify(res?.error)}`)
    if (++fails >= 3) {
      console.log(`\nABORTED after 3 consecutive failures. ${sent} sent this run.`)
      console.log('Nothing further was attempted; the rest stay unsent and the next run resumes.')
      break
    }
    continue
  }
  fails = 0
  sent++

  if (SEND) {
    log.push({
      email: r.email, district: r.district_en, districtBn: r.district_bn,
      source: r.source, subject: letter.subject, sent: true,
      messageId: res.data.id, provider: res.data.provider, sentAt: new Date().toISOString(),
      repliedAt: null, bouncedAt: null,
    })
    writeFileSync(LOG, JSON.stringify(log, null, 1))
  }

  if (SEND && r !== batch[batch.length - 1]) await new Promise(f => setTimeout(f, DELAY))
}

console.log(SEND
  ? `\nSent ${sent}. ${LOG} updated. ${roster.filter(r => !done.has(r.email)).length - sent} still unsent.`
  : `\nSample is in ${REVIEW_TO}. Read it, then: npm run dj -- --send --limit 10`)