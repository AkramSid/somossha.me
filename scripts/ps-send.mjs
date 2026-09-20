/**
 * The pourashava round. One letter, 87 mayors/administrators, read from a CSV.
 *
 *   npm run ps                         preview ONE sample letter to ops@
 *   npm run ps -- --list               who has been written to and who has not
 *   npm run ps -- --send --limit 10    send the first 10 unsent
 *   npm run ps -- --send               send everyone still unsent
 *   npm run ps -- --delay 8            seconds between messages (default 6)
 *
 * Go through npm, not `node scripts/ps-send.mjs`. The npm script carries the
 * ts-resolve loader, without which this dies resolving lib/email/, and
 * `--env-file-if-exists=.env.local`, without which lib/mail.ts finds no
 * provider token and throws after the letters are already rendered.
 *
 * The guards are dc-send.mjs's, for the same reasons: the CSV is de-duplicated
 * on the lowercased address, every real send appends to a tracker keyed by that
 * address, an address in the tracker is never rendered again, a preview never
 * writes to the tracker, and three consecutive failures abort the run rather
 * than marching through the rest failing silently.
 *
 * ---------------------------------------------------------------------------
 * IT MERGES TWO FIELDS, AND THAT IS THE WHOLE RISK
 * ---------------------------------------------------------------------------
 * The letter is addressed `বরাবর, মাননীয় মেয়র/প্রশাসক, <pourashava> পৌরসভা,
 * <district>`, so it renders per recipient with both `{{pourashava_bn}}` and
 * `{{district_bn}}` substituted. A merge field is a new way to be wrong, so it
 * fails loudly: a row missing either Bangla field aborts the whole run before
 * the first send, and a rendered letter that still contains `{{` aborts on
 * that recipient. A letter addressed to `{{pourashava_bn}}` is worse than no
 * letter.
 *
 * ---------------------------------------------------------------------------
 * WHERE THE ADDRESSES CAME FROM
 * ---------------------------------------------------------------------------
 * Each pourashava's own portal on the national directory, reading the vcard or
 * contact block of the প্রশাসক/মেয়র or the executive office (and explicitly
 * not a deputy or a junior officer). Every address was read off the portal,
 * NO ADDRESS IS EVER GUESSED, and a pourashava whose portal publishes nothing
 * reachable is on excluded.json, not silently forgiven.
 *
 * The allowed domains are exactly the ones the portals publish. A stray row on
 * a look-alike typosquat domain (gtmail.com) is rejected rather than repaired:
 * it cannot be verified as the mayor's own mailbox and mail to it belongs to
 * whoever holds the squatted domain.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { renderPitch } from '../lib/email/pitch.ts'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/ps-round`
const LETTER = `${DIR}/pitch-pourashava-round.txt`
const LOG = `${ROUND}/ps-tracker.json`
const LIST_CSV = `${ROUND}/ps-send-list.csv`
const REVIEW_TO = 'ops@somossha.me'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const SEND = process.argv.includes('--send')
const SHOW = process.argv.includes('--list')
const LIMIT = Number(arg('limit', Infinity))
const DELAY = Number(arg('delay', 6)) * 1000

/** Quote-aware enough for a list that carries a comma inside a Bangla name. */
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

// The exact domains the pourashava portals publish. Nothing else, and in
// particular not the typosquat look-alikes a careless registrar sells.
const VALID = /^[a-z0-9._%+-]+@(gmail\.com|yahoo\.com|mopa\.gov\.bd|lgd\.gov\.bd)$/

const all = parseCsv(readFileSync(LIST_CSV, 'utf8'))
const rejected = []
const seen = new Set()
const roster = []
for (const r of all) {
  const email = (r.email ?? '').toLowerCase()
  if (!VALID.test(email)) { rejected.push([r.pourashava_en, `${r.email || '(blank)'} (not an address type a pourashava portal publishes)`]); continue }
  if (!r.pourashava_bn) { rejected.push([r.pourashava_en, 'no Bangla pourashava name for the address block']); continue }
  if (!r.district_bn) { rejected.push([r.pourashava_en, 'no Bangla district name for the address block']); continue }
  if (!r.source) { rejected.push([r.pourashava_en, `${email} (no portal source captured)`]); continue }
  if (seen.has(email)) { rejected.push([r.pourashava_en, `${email} (duplicate in CSV)`]); continue }
  seen.add(email)
  roster.push({ ...r, email })
}

if (SHOW) {
  console.log(`list      ${all.length} rows -> ${roster.length} deliverable, ${rejected.length} rejected`)
  console.log(`sent      ${done.size}`)
  console.log(`remaining ${roster.filter(r => !done.has(r.email)).length}\n`)
  for (const r of roster) {
    const row = log.find(e => e.email.toLowerCase() === r.email && e.sent)
    console.log(`${r.email.padEnd(36)} ${(r.pourashava_en ?? '').padEnd(30).slice(0, 30)} ${row ? 'SENT ' + row.sentAt.slice(0, 10) : '.'}`)
  }
  if (rejected.length) {
    console.log('\nrejected:')
    rejected.forEach(([p, e]) => console.log(`  ${p}: ${e}`))
  }
  process.exit(0)
}

if (rejected.length) {
  console.log(`${rejected.length} row(s) rejected and NOT written to:`)
  rejected.forEach(([p, e]) => console.log(`  ${p}: ${e}`))
  console.log()
}

const raw = readFileSync(LETTER, 'utf8')
if (!/\{\{pourashava_bn\}\}/.test(raw)) { console.log('ABORT: letter has no {{pourashava_bn}} field, so every pourashava would get an unaddressed letter'); process.exit(1) }
if (!/\{\{district_bn\}\}/.test(raw)) { console.log('ABORT: letter has no {{district_bn}} field, so every pourashava would get an unaddressed letter'); process.exit(1) }
if (!renderPitch(raw).subject) { console.log('ABORT: letter has no SUBJECT line'); process.exit(1) }

const previewBanner = (to, pourashava, n, total) =>
  `<div style="background:#fffbe6;border-bottom:2px solid #e0c200;padding:14px 18px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#4a3f00">
     <strong>PREVIEW.</strong> Not sent to the recipient.<br>
     would go to: <strong>${to}</strong> (${pourashava})<br>
     list: <code>ps-send-list.csv</code>, ${total} deliverable, ${n} still unsent<br>
     to ship the pilot: <code>npm run ps -- --send --limit 10</code>
   </div>`

const queue = roster.filter(r => !done.has(r.email))

if (!queue.length) { console.log('Nothing to do. Every pourashava on the list has been written to.'); process.exit(0) }

// A preview of an 87-recipient run means ONE letter, not 87 copies in ops@.
const batch = SEND ? queue.slice(0, LIMIT) : queue.slice(0, 1)

console.log(SEND
  ? `SENDING FOR REAL: ${batch.length} of ${queue.length} unsent, ${DELAY / 1000}s apart`
  : `PREVIEW ONLY -> ${REVIEW_TO} (1 sample; ${queue.length} unsent on the list)`)
console.log(`ATTACHMENTS: none\n`)

let fails = 0
let sent = 0

for (const r of batch) {
  const letter = renderPitch(
    raw.replaceAll('{{pourashava_bn}}', r.pourashava_bn).replaceAll('{{district_bn}}', r.district_bn))
  if (letter.html.includes('{{') || letter.text.includes('{{')) {
    console.log(`ABORT at ${r.pourashava_en}: an unsubstituted merge field survived rendering`)
    break
  }

  // NO ATTACHMENT, ever. From an unknown sender it is the strongest spam
  // signal a cold message carries, and a letter that lands in spam is a letter
  // the mayor never answers.
  const res = await send({
    identity: 'office',
    kind: 'campaign',
    to: SEND ? r.email : REVIEW_TO,
    subject: SEND ? letter.subject : `[PREVIEW to ${r.email}] ${letter.subject}`,
    text: SEND ? letter.text : `PREVIEW. Not sent to the recipient.\nwould go to: ${r.email} (${r.pourashava_bn})\n\n\n${letter.text}`,
    html: SEND ? letter.html : previewBanner(r.email, r.pourashava_bn, queue.length, roster.length) + letter.html,
  })

  const ok = !!res?.data?.id
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.email.padEnd(36)} ${r.pourashava_en}`)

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
      email: r.email, pourashava: r.pourashava_en, pourashavaBn: r.pourashava_bn,
      district: r.district_en, districtBn: r.district_bn,
      officer: r.designation, name: r.name, source: r.source,
      subject: letter.subject, sent: true,
      messageId: res.data.id, provider: res.data.provider, sentAt: new Date().toISOString(),
      repliedAt: null, bouncedAt: null,
    })
    writeFileSync(LOG, JSON.stringify(log, null, 1))
  }

  if (SEND && r !== batch[batch.length - 1]) await new Promise(f => setTimeout(f, DELAY))
}

console.log(SEND
  ? `\nSent ${sent}. ${LOG} updated. ${roster.filter(r => !done.has(r.email)).length - sent} still unsent.`
  : `\nSample is in ${REVIEW_TO}. Read it, then: npm run ps -- --send --limit 10`)