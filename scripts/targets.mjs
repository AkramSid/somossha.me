/**
 * Who to tell about this site, and what has happened to each.
 *
 *   node scripts/targets.mjs              everything, grouped by channel
 *   node scripts/targets.mjs --ready      drafted, has a contact, not yet sent
 *   node scripts/targets.mjs --needs      what to research next
 *   node scripts/targets.mjs --channel press
 *
 * WHY A REGISTRY RATHER THAN A LIST OF EMAILS. The upazila campaign learned
 * this the expensive way: a send log keyed on the wrong thing mailed the same
 * mailbox twice, and fourteen bounced offices became invisible to every future
 * run. Reach is not a list, it is a state per target, and the state is the part
 * worth keeping.
 *
 * IT ONLY REPORTS. Nothing here sends anything, and that is the whole design of
 * this round: the agent researches and drafts, a person decides and sends. The
 * previous campaign put 3,197 unsolicited letters out in a night; this one is
 * meant to put a handful of well-aimed ones out over weeks.
 *
 * NOTHING IN THE REGISTRY IS INVENTED. A target with no verified address
 * carries `contact: null` and a `needs` line saying what to find. A plausible
 * guess that bounces costs deliverability and tells you nothing.
 */
import { readFileSync } from 'node:fs'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d }
const has = k => process.argv.includes(`--${k}`)

const base = JSON.parse(readFileSync(new URL('../outreach/targets.json', import.meta.url), 'utf8'))
const all = base.targets ?? []

const CHANNEL = { press: 'Press', org: 'Organisations', institution: 'Institutions', group: 'Groups' }
const STATUS = { untouched: 0, 'needs-draft': 1, drafted: 2, sent: 3, replied: 4, declined: 5 }

/** Ready means a person could send it today: drafted, addressable, unsent.
 *  `contactInDraft` covers the case where the address is a named individual's
 *  and so lives in the vault draft's TO: line rather than in the registry. */
const addressable = t => !!t.contact || t.contactInDraft === true
const isReady = t => t.status === 'drafted' && addressable(t)
/** Everything blocking a target, in the order it blocks. */
const blockedBy = t =>
  !addressable(t) && !t.draft ? 'no contact, no draft'
  : !addressable(t) ? 'no contact (draft is written)'
  : !t.draft ? 'no draft (contact is known)'
  : null

let rows = all
if (arg('channel', null)) rows = rows.filter(t => t.channel === arg('channel'))
if (has('ready')) rows = rows.filter(isReady)
if (has('needs')) rows = rows.filter(t => !!blockedBy(t))

if (has('needs')) {
  console.log('To research next, highest value first:\n')
  for (const t of rows.sort(a => (a.channel === 'org' ? -1 : 1))) {
    console.log(`  ${t.name}`)
    console.log(`    blocked: ${blockedBy(t)}`)
    if (t.needs) console.log(`    find:    ${t.needs}`)
    console.log(`    why:     ${t.why}`)
    console.log()
  }
  process.exit(0)
}

if (has('ready')) {
  console.log('Ready to send today. Nothing here has been sent.\n')
  for (const t of rows) {
    console.log(`  ${t.name.padEnd(26)} ${t.contact ?? '(address in the draft)'}`)
    console.log(`  ${''.padEnd(26)} draft: ${t.draft}`)
  }
  console.log(`\n${rows.length} ready. Read each draft before it goes; these are one-shot.`)
  process.exit(0)
}

// Default: the whole base, grouped, with the state that matters per row.
for (const channel of Object.keys(CHANNEL)) {
  const inChannel = rows.filter(t => t.channel === channel)
  if (!inChannel.length) continue
  console.log(`\n${CHANNEL[channel]}`)
  console.log('-'.repeat(CHANNEL[channel].length))
  for (const t of inChannel.sort((a, b) => STATUS[a.status] - STATUS[b.status])) {
    const mark = t.status === 'sent' ? 'sent'
      : t.status === 'replied' ? 'REPLIED'
      : isReady(t) ? 'ready'
      : blockedBy(t) ?? t.status
    console.log(`  ${t.name.padEnd(38)} ${mark}`)
    console.log(`    ${t.contact ?? (t.contactInDraft ? '(address in the draft)' : t.needs ? 'find: ' + t.needs : 'no contact')}`)
  }
}

const counts = all.reduce((a, t) => (a[t.status] = (a[t.status] ?? 0) + 1, a), {})
console.log(`\n${all.length} targets: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}`)
console.log(`${all.filter(isReady).length} could be sent today. ${all.filter(t => t.status === "sent").length} have been sent.`)
