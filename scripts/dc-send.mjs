/**
 * The district round. One letter, 64 Deputy Commissioners, read from a CSV.
 *
 *   npm run dc                        preview ONE sample letter to ops@
 *   npm run dc -- --list              who has been written to and who has not
 *   npm run dc -- --send --limit 10   send the first 10 unsent
 *   npm run dc -- --send              send everyone still unsent
 *   npm run dc -- --delay 8           seconds between messages (default 6)
 *
 * Go through npm, not `node scripts/dc-send.mjs`. The npm script carries the
 * ts-resolve loader, without which this dies resolving lib/email/, and
 * `--env-file-if-exists=.env.local`, without which lib/mail.ts finds no
 * provider token and throws after the letters are already rendered.
 *
 * The guards are mp-send.mjs's, for the same reasons: the CSV is de-duplicated
 * on the lowercased address, every real send appends to a tracker keyed by that
 * address, an address in the tracker is never rendered again, a preview never
 * writes to the tracker, and three consecutive failures abort the run rather
 * than marching through the remaining districts failing silently.
 *
 * ---------------------------------------------------------------------------
 * THIS ONE MERGES, AND THAT IS THE WHOLE RISK
 * ---------------------------------------------------------------------------
 * The parliament letter was rendered once and sent identically 330 times,
 * because its salutation is generic and there was no field to get wrong. This
 * letter is addressed `বরাবর, জেলা প্রশাসক ও জেলা ম্যাজিস্ট্রেট, <district>`,
 * which is the register a DC's office actually receives, so it renders per
 * recipient with `{{district_bn}}` substituted.
 *
 * A merge field is a new way to be wrong, so it fails loudly rather than
 * quietly: a row with no Bangla district name aborts the whole run before the
 * first send, and a rendered letter that still contains `{{` aborts on that
 * recipient. A letter addressed to `{{district_bn}}` is worse than no letter.
 *
 * ---------------------------------------------------------------------------
 * WHERE THE ADDRESSES CAME FROM
 * ---------------------------------------------------------------------------
 * Each district's own portal, `<district>.gov.bd/pages/officers`, reading the
 * officer whose designation is জেলা প্রশাসক and explicitly not অতিরিক্ত জেলা
 * প্রশাসক. Every one resolved to `dc<district>@mopa.gov.bd`. That the pattern
 * is regular does NOT make it a template: a district absent from the scrape is
 * absent from the roster and gets no letter, because NO ADDRESS IS EVER
 * GUESSED and a plausible address is the easiest kind of wrong to miss.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { renderPitch } from '../lib/email/pitch.ts'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/dc-round`
const LETTER = `${DIR}/pitch-dc-round.txt`
const LOG = `${ROUND}/dc-tracker.json`
const LIST_CSV = `${ROUND}/dc-send-list.csv`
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

const VALID = /^[a-z0-9._%+-]+@mopa\.gov\.bd$/

const all = parseCsv(readFileSync(LIST_CSV, 'utf8'))
const rejected = []
const seen = new Set()
const roster = []
for (const r of all) {
  const email = (r.email ?? '').toLowerCase()
  if (!VALID.test(email)) { rejected.push([r.district_en, `${r.email || '(blank)'} (not a mopa.gov.bd address)`]); continue }
  if (!r.district_bn) { rejected.push([r.district_en, 'no Bangla district name for the address block']); continue }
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
    console.log(`${r.email.padEnd(32)} ${(r.district_en ?? '').padEnd(18)} ${row ? 'SENT ' + row.sentAt.slice(0, 10) : '.'}`)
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
if (!/\{\{district_bn\}\}/.test(raw)) { console.log('ABORT: letter has no {{district_bn}} field, so every DC would get an unaddressed letter'); process.exit(1) }
if (!renderPitch(raw).subject) { console.log('ABORT: letter has no SUBJECT line'); process.exit(1) }

const previewBanner = (to, district, n, total) =>
  `<div style="background:#fffbe6;border-bottom:2px solid #e0c200;padding:14px 18px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#4a3f00">
     <strong>PREVIEW.</strong> Not sent to the recipient.<br>
     would go to: <strong>${to}</strong> (${district})<br>
     list: <code>dc-send-list.csv</code>, ${total} deliverable, ${n} still unsent<br>
     to ship the pilot: <code>npm run dc -- --send --limit 10</code>
   </div>`

const queue = roster.filter(r => !done.has(r.email))

if (!queue.length) { console.log('Nothing to do. Every district on the list has been written to.'); process.exit(0) }

// A preview of a 64-recipient run means ONE letter, not 64 copies in ops@.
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
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.email.padEnd(32)} ${r.district_en}`)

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
      officer: r.designation_bn, subject: letter.subject, sent: true,
      messageId: res.data.id, provider: res.data.provider, sentAt: new Date().toISOString(),
      repliedAt: null, bouncedAt: null,
    })
    writeFileSync(LOG, JSON.stringify(log, null, 1))
  }

  if (SEND && r !== batch[batch.length - 1]) await new Promise(f => setTimeout(f, DELAY))
}

console.log(SEND
  ? `\nSent ${sent}. ${LOG} updated. ${roster.filter(r => !done.has(r.email)).length - sent} still unsent.`
  : `\nSample is in ${REVIEW_TO}. Read it, then: npm run dc -- --send --limit 10`)
