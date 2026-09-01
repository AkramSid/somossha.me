/**
 * The awareness letter to BAIRA's member agencies, one message each.
 *
 *   ... baira-send.mjs --dry              verify everything, send nothing
 *   ... baira-send.mjs                    send over ZeptoMail, until it says no
 *   ... baira-send.mjs --limit 50         send at most 50
 *   ... baira-send.mjs --provider resend  send over Resend instead
 *   ... baira-send.mjs --provider any     ZeptoMail, falling back to Resend
 *
 * ONE MESSAGE, BOTH LANGUAGES, Bangla above and English below under a rule.
 * Two sends would be two unsolicited letters to the same person; one send lets
 * the reader take whichever half they read.
 *
 * ONE RECIPIENT PER MESSAGE, NEVER A BCC LIST, for the reason send-batch.mjs
 * gives: a shared envelope would put thousands of business addresses in front
 * of each other. Here it is worse than there, because these are the personal
 * mailboxes of named owners rather than office addresses.
 *
 * IDEMPOTENT, and this is the only thing standing between an interruption and
 * sending the same unsolicited letter twice. The tracker keys on the ADDRESS,
 * not the agency: 259 rows in the source list carry more than one address and
 * 16 addresses appear against more than one agency, so keying on a row would
 * write to the same mailbox twice while believing it had not.
 *
 * THE LIST AND THE TRACKER STAY OUT OF THE REPOSITORY. This is 2,711 personal
 * addresses scraped from a public directory; outreach/tracker.json can live in
 * git because it holds government office addresses that are published as a
 * matter of public record, and this cannot. Both files are read from and
 * written to the folder the CSV came from.
 *
 * IT STOPS ON A PROVIDER REFUSAL rather than grinding through 2,000 failures.
 * A quota wall is the expected end of a run this size, not an error: the run
 * records what it sent, stops, and the next run resumes where it left off.
 *
 * IT IS PINNED TO ONE PROVIDER, ZeptoMail by default, and this is a guard, not
 * a preference. lib/mail.ts falls back to Resend whenever ZeptoMail turns a
 * message down, which is correct for a sign-in link and wrong here in a way the
 * first run demonstrated: ZeptoMail took 80, started refusing, and 200 cold
 * letters went out over Resend before the daily cap stopped them. Nothing in
 * the run said so, because a fallback that works looks exactly like a first
 * choice that works.
 *
 * That matters because the two accounts do not carry the same permission.
 * Resend's AUP prohibits cold outreach to a scraped list, and Resend is the
 * ONLY mail path configured in production, so a suspension earned by this
 * campaign takes admin sign-in and right-of-reply mail down with it.
 *
 * `--provider any` restores the fallback chain. It is spelled out rather than
 * defaulted because sending this list over the transactional account should
 * cost somebody a deliberate keystroke.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { bilingualLetter } from '../lib/email/awareness.ts'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d }
const DRY = process.argv.includes('--dry')

// Pinned, not preferred. See the header. 'any' opts back into the fallback.
const PROVIDER = arg('provider', 'zeptomail')
if (!['zeptomail', 'resend', 'any'].includes(PROVIDER)) {
  console.error(`--provider must be zeptomail, resend or any, not ${PROVIDER}`)
  process.exit(2)
}
const pin = PROVIDER === 'any' ? {} : { provider: PROVIDER }

const DIR = arg('dir', `${process.env.HOME}/second-brain/raw/Somossha Outreach`)
const LIST = `${DIR}/baira-members.csv`
const LOG = `${DIR}/baira-tracker.json`
const DRAFT_BN = `${DIR}/baira-awareness-email-bn.txt`
const DRAFT_EN = `${DIR}/baira-awareness-email-en.txt`

/** Minimal RFC-4180 reader: the agency names and addresses carry commas. */
function parseCsv(text) {
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false }
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const head = rows.shift().map(h => h.trim())
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])))
}

// Deliberately strict. A malformed address is a bounce, and a bounce on a run
// this size is a deliverability cost paid for nothing.
const EMAIL = /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z]{2,})+$/

const rows = parseCsv(readFileSync(LIST, 'utf8'))
const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : []
const already = new Set(log.map(e => e.to.toLowerCase()))

/**
 * THE TRACKER IS THE ONLY THING STOPPING A SECOND LETTER, AND IT DOES NOT LIVE
 * IN THE REPOSITORY.
 *
 * It cannot: it holds 2,711 personal addresses. So it sits in the vault folder
 * on one machine, and the failure that follows from that is quiet and total.
 * If the file is missing -- a fresh clone, a renamed folder, a restored backup
 * that skipped it -- `existsSync` is false, `already` is empty, every address
 * reads as unsent, and the next run mails the entire list a second time. No
 * error, no prompt, just 2,711 duplicate unsolicited letters and whatever that
 * does to a sending reputation and to the people receiving them.
 *
 * outreach/baira-summary.json IS committed, and it records how many went out.
 * That makes the repository a witness the local file has to agree with: if the
 * summary knows about sends the tracker cannot account for, the tracker is the
 * thing that is wrong, and the run stops rather than guessing.
 *
 * --force is deliberately not offered. Recovering a lost tracker means putting
 * the real one back, and a flag that skips this check would be reached for in
 * exactly the moment it exists to prevent.
 */
const SUMMARY = new URL('../outreach/baira-summary.json', import.meta.url)
if (existsSync(SUMMARY)) {
  const claimed = Number(JSON.parse(readFileSync(SUMMARY, 'utf8')).sent ?? 0)
  if (claimed > log.length) {
    console.error(`REFUSING TO SEND. outreach/baira-summary.json records ${claimed} letters already sent,`)
    console.error(`but the tracker at ${LOG} holds only ${log.length}.`)
    console.error('')
    console.error('The tracker is the only record of who has already been written to, so a run now')
    console.error(`would send up to ${claimed - log.length} people a second copy of an unsolicited letter.`)
    console.error('Restore the tracker from the vault or a backup, then run again.')
    process.exit(1)
  }
}

const ready = []
const seen = new Set()
const problems = []

for (const r of rows) {
  for (const raw of (r.emails ?? '').split(/[;,\s]+/)) {
    const to = raw.trim().toLowerCase().replace(/^mailto:/, '')
    if (!to) continue
    if (!EMAIL.test(to)) { problems.push([r.agency_name, to]); continue }
    if (already.has(to) || seen.has(to)) continue
    seen.add(to)
    ready.push({ to, agency: r.agency_name, rl: r.rl_no })
  }
}

// One message carrying both languages, Bangla above, English below.
const { subject, text, html } = bilingualLetter(
  readFileSync(DRAFT_BN, 'utf8'), readFileSync(DRAFT_EN, 'utf8'))

console.log(`subject ${subject}`)
console.log(PROVIDER === 'any'
  ? 'provider ZeptoMail, FALLING BACK to Resend -- cold mail may go out over the transactional account'
  : `provider ${PROVIDER} only, no fallback`)
console.log(`ready ${ready.length} | already sent ${already.size} | rejected ${problems.length}`)
if (problems.length) {
  console.log('\nREJECTED as malformed, not sent:')
  for (const [a, e] of problems.slice(0, 15)) console.log(`   ${e}   (${a})`)
  if (problems.length > 15) console.log(`   ... and ${problems.length - 15} more`)
}

if (DRY) {
  console.log('\n--dry, nothing sent. First five recipients:')
  for (const r of ready.slice(0, 5)) console.log(`   ${r.to.padEnd(38)} ${r.agency}`)
  process.exit(0)
}

const limit = Number(arg('limit', ready.length))
const sleep = ms => new Promise(r => setTimeout(r, ms))
let ok = 0, failed = 0

for (const r of ready.slice(0, limit)) {
  const res = await send({ identity: 'citizen', kind: 'campaign', ...pin, to: r.to, subject, text, html })

  // A MESSAGE ID IS THE PROOF. The SDK resolves rather than throws on a
  // rejected send, which is how an earlier campaign recorded 105 offices as
  // contacted after the quota was already gone.
  if (!res?.data?.id) {
    const why = res?.error?.message ?? 'no message id returned'
    console.log(`\nSTOPPED at ${r.to}: ${why}`)
    console.log('Nothing was written for this address, so the next run retries it.')
    failed++
    break
  }

  log.push({ to: r.to, agency: r.agency, rl: r.rl, lang: 'bn+en',
             messageId: res.data.id, provider: res.data.provider, sentAt: new Date().toISOString() })
  writeFileSync(LOG, JSON.stringify(log, null, 1))   // after every send, not at the end
  ok++
  if (ok % 25 === 0) console.log(`  ${ok} sent`)
  await sleep(150)
}

console.log(`\ndone. sent ${ok}, stopped ${failed}, tracker now ${log.length} of ${ready.length + already.size}`)

writeSummary(log)

/**
 * COUNTS ONLY, and that is the whole point of this file existing.
 *
 * The admin dashboard reads delivery state from Resend, so every ZeptoMail send
 * is invisible to it -- which since this campaign is most of the project's mail.
 * A dashboard that silently shows 607 of 3,197 messages is not reporting, it is
 * misleading.
 *
 * The tracker itself cannot be the fix: it holds 2,711 personal addresses
 * scraped from a directory and must stay out of the repository and out of the
 * server bundle. So the repository gets the arithmetic and never the addresses.
 */
function writeSummary(rows) {
  const tally = (key) => rows.reduce((a, e) => (a[e[key] ?? 'unknown'] = (a[e[key] ?? 'unknown'] ?? 0) + 1, a), {})
  const times = rows.map(e => e.sentAt).filter(Boolean).sort()
  const out = {
    campaign: 'baira',
    note: 'Counts only. Recipient addresses are deliberately not in this repository.',
    generatedAt: new Date().toISOString(),
    sent: rows.length,
    byProvider: tally('provider'),
    byLetter: tally('lang'),
    // A DOMAIN IS NOT AN ADDRESS. "gmail.com: 2,400" says where the campaign
    // landed without naming one recipient, which is what the dashboard needs to
    // show the real shape of the mail rather than the Resend-shaped slice of it.
    byDomain: rows.reduce((a, e) => {
      const d = String(e.to ?? '').split('@')[1]?.toLowerCase()
      if (d) a[d] = (a[d] ?? 0) + 1
      return a
    }, {}),
    firstSentAt: times[0] ?? null,
    lastSentAt: times[times.length - 1] ?? null,
  }
  const dest = new URL('../outreach/baira-summary.json', import.meta.url)
  writeFileSync(dest, JSON.stringify(out, null, 2) + '\n')
  console.log(`summary written: ${out.sent} sent, ${JSON.stringify(out.byProvider)}`)
}
