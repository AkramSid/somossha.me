/**
 * The parliament round. One letter, 292 recipients, read from a CSV.
 *
 *   npm run mp                        preview ONE sample letter to ops@
 *   npm run mp -- --list              who has been written to and who has not
 *   npm run mp -- --send --limit 25   send the first 25 unsent
 *   npm run mp -- --send              send everyone still unsent
 *   npm run mp -- --delay 8           seconds between messages (default 6)
 *
 * Go through npm, not `node scripts/mp-send.mjs`. The npm script carries the
 * ts-resolve loader, without which this dies resolving lib/email/, and
 * `--env-file-if-exists=.env.local`, without which lib/mail.ts finds no
 * provider token and throws after the letters are already rendered.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS IS NOT press-send.mjs
 * ---------------------------------------------------------------------------
 * That one sends one letter per FILE, to the single address in that file's TO
 * line, because a press pitch is written to a named editor. This sends one
 * letter to a LIST. The difference is not cosmetic: a mistake in press-send
 * mails one newspaper, a mistake here mails a national parliament, so every
 * default in this file is the cautious one and every irreversible thing needs
 * to be typed out.
 *
 * ---------------------------------------------------------------------------
 * IT CANNOT SEND TWICE
 * ---------------------------------------------------------------------------
 * Two separate guards, because this will be run in batches over days and the
 * failure that matters is a second letter to someone who already got one.
 *
 *   1. The CSV is de-duplicated on the lowercased address before anything is
 *      rendered, so a list that repeats a constituency cannot double-send.
 *   2. Every real send appends to a tracker keyed by that same lowercased
 *      address, and an address in the tracker is never rendered again. The
 *      tracker lives in the vault beside the list, not in the repository:
 *      these are named sitting legislators.
 *
 * A preview NEVER writes to the tracker. Reviewing a letter must not make it
 * look spent.
 *
 * ---------------------------------------------------------------------------
 * IT STOPS RATHER THAN BURNING THE LIST
 * ---------------------------------------------------------------------------
 * campaign mail cannot use Resend, by policy in lib/mail.ts, so this runs on
 * ZeptoMail alone and will hit a quota wall partway through a list this size.
 * The wall returns an error per message, so a naive loop would march through
 * 200 remaining recipients failing silently and mark none of them sent, which
 * looks identical to success in a log nobody reads. Three consecutive failures
 * aborts the run. The unsent stay unsent and the next run resumes.
 *
 * Every recipient is on the same domain, which is the other reason for the
 * delay between messages: 292 near-identical cold messages arriving at one
 * government mail server inside a minute is how a domain gets blocked, and
 * that block would be permanent and would cost the whole list at once.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { renderPitch } from '../lib/email/pitch.ts'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/mp-round`
const LETTER = `${DIR}/pitch-mp-round.txt`
const LOG = `${ROUND}/mp-tracker.json`
const REVIEW_TO = 'ops@somossha.me'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const SEND = process.argv.includes('--send')
const SHOW = process.argv.includes('--list')
const LIMIT = Number(arg('limit', Infinity))
const DELAY = Number(arg('delay', 6)) * 1000
const LIST_CSV = `${ROUND}/${arg('roster', 'mp-send-list.csv')}`

/**
 * Reserved-seat members have no official address to write to, because
 * parliament issues those by constituency and a reserved seat has none. All 50
 * are unreachable on the default roster, so the round silently skipped every
 * woman holding one. `--allow-personal` opts into the addresses parliament
 * publishes for them instead. Still not a guess, still the parliament's own
 * published data, just not a @parliament.gov.bd mailbox.
 */
const ALLOW_PERSONAL = process.argv.includes('--allow-personal')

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

// NO ADDRESS IS EVER GUESSED. A row whose address is missing, malformed, or
// off the parliament domain is dropped and reported, never repaired.
const VALID = ALLOW_PERSONAL
  ? /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/
  : /^[a-z0-9._%+-]+@parliament\.gov\.bd$/

/**
 * SHARED ROLE MAILBOXES ARE NOT MEMBERS, even when the roster says they are.
 *
 * parliament.gov.bd's own member record for Rangpur-6 gives that MP's address
 * as `speaker@parliament.gov.bd`, which the same page also publishes as the
 * Speaker's Office contact. The scrape is faithful; the source is wrong. Send
 * to it and the letter reaches the Speaker's Secretariat, Rangpur-6 hears
 * nothing, and the tracker records a delivery to Rangpur-6 that never happened
 * — a false negative that no later bounce would correct.
 *
 * Dropping the row is the conservative failure. The Speaker is reachable as an
 * MP anyway, at bhola.3@, so nothing is lost but one unverifiable address.
 */
const ROLE_MAILBOX = /^(speaker|deputy\.speaker|secretary|visit|info|webmaster|committee\.\d+)@/

const all = parseCsv(readFileSync(LIST_CSV, 'utf8'))
const rejected = []
const seen = new Set()
const roster = []
for (const r of all) {
  const email = (r.email ?? '').toLowerCase()
  if (!VALID.test(email)) { rejected.push([r.constituency_en, `${r.email || '(blank)'} (not a parliament address)`]); continue }
  // Only on the parliament domain. `info@` at a member's own domain is that
  // member's published contact, not a shared secretariat mailbox.
  if (/@parliament\.gov\.bd$/.test(email) && ROLE_MAILBOX.test(email)) { rejected.push([r.constituency_en, `${email} (shared role mailbox, not this member)`]); continue }
  if (seen.has(email)) { rejected.push([r.constituency_en, `${email} (duplicate in CSV)`]); continue }
  seen.add(email)
  roster.push({ ...r, email })
}

if (SHOW) {
  console.log(`list      ${all.length} rows -> ${roster.length} deliverable, ${rejected.length} rejected`)
  console.log(`sent      ${done.size}`)
  console.log(`remaining ${roster.filter(r => !done.has(r.email)).length}\n`)
  for (const r of roster) {
    const row = log.find(e => e.email.toLowerCase() === r.email && e.sent)
    console.log(`${r.email.padEnd(38)} ${row ? 'SENT ' + row.sentAt.slice(0, 10) : '.'}`)
  }
  if (rejected.length) {
    console.log('\nrejected:')
    rejected.forEach(([c, e]) => console.log(`  ${c}: ${e}`))
  }
  process.exit(0)
}

if (rejected.length) {
  console.log(`${rejected.length} row(s) rejected and NOT written to:`)
  rejected.forEach(([c, e]) => console.log(`  ${c}: ${e}`))
  console.log()
}

// The letter is rendered once. It carries no per-recipient merge field: the
// salutation is the generic মাননীয় সংসদ সদস্য, so every MP receives an
// identical letter and there is no name to get wrong on 292 attempts.
const letter = renderPitch(readFileSync(LETTER, 'utf8'))
if (!letter.subject) { console.log('ABORT: letter has no SUBJECT line'); process.exit(1) }

const previewBanner = (to, n, total) =>
  `<div style="background:#fffbe6;border-bottom:2px solid #e0c200;padding:14px 18px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#4a3f00">
     <strong>PREVIEW.</strong> Not sent to the recipient.<br>
     would go to: <strong>${to}</strong><br>
     list: <code>mp-send-list.csv</code>, ${total} deliverable, ${n} still unsent<br>
     to ship the pilot: <code>npm run mp -- --send --limit 25</code>
   </div>`

const queue = roster.filter(r => !done.has(r.email))

if (!queue.length) { console.log('Nothing to do. Every MP on the list has been written to.'); process.exit(0) }

// A preview of a 292-recipient run means ONE letter, not 292 copies in ops@.
const batch = SEND ? queue.slice(0, LIMIT) : queue.slice(0, 1)

console.log(SEND
  ? `SENDING FOR REAL: ${batch.length} of ${queue.length} unsent, ${DELAY / 1000}s apart`
  : `PREVIEW ONLY -> ${REVIEW_TO} (1 sample; ${queue.length} unsent on the list)`)
console.log(`ATTACHMENTS: none\n`)

let fails = 0
let sent = 0

for (const r of batch) {
  // NO ATTACHMENT, ever. lib/mail.ts says why: from an unknown sender it is the
  // strongest spam signal a cold message carries, and this whole round dies if
  // it lands in a spam folder.
  const res = await send({
    identity: 'office',
    kind: 'campaign',
    to: SEND ? r.email : REVIEW_TO,
    subject: SEND ? letter.subject : `[PREVIEW to ${r.email}] ${letter.subject}`,
    text: SEND ? letter.text : `PREVIEW. Not sent to the recipient.\nwould go to: ${r.email}\n\n\n${letter.text}`,
    html: SEND ? letter.html : previewBanner(r.email, queue.length, roster.length) + letter.html,
  })

  const ok = !!res?.data?.id
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.email.padEnd(38)} ${r.constituency_en}`)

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
      email: r.email, name: r.name_en, constituency: r.constituency_en, party: r.party,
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
  : `\nSample is in ${REVIEW_TO}. Read it, then: npm run mp -- --send --limit 25`)
