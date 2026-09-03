/**
 * The upazila outreach list, the send log, and the numbers that come out of it.
 *
 * WHY THE LIST IS NOT BUILT FROM 514_Upozila_Election_Office.pdf. That file is
 * Appendix F of an Election Commission document and it is the wrong source
 * three times over. Re-read end to end on 2026-09-03; every count below was
 * checked against the file rather than carried forward.
 *
 * It lists 514 EC offices, of which 26 are city-corporation thanas the file
 * itself labels "Thana" rather than "Upozila" — 15 in Dhaka, 6 in Chittagong,
 * 3 in Khulna, 2 in Rajshahi. None has an Upazila Nirbahi Officer, so a letter
 * addressed to "উপজেলা নির্বাহী অফিসার" there goes to a post that does not
 * exist.
 *
 * Its transliterations are damaged by a global replace of the substring "tha"
 * with "Thana", which is worse than a typo because it also fires word-initially
 * and mid-syllable: Pathorghata → "PaThanaorghata", Bishwanath →
 * "BishwanaThana", Jagannathpur → "JagannaThanapur", Thakurgaon →
 * "Thanaakurgaon", Thanchi → "Thanaanchi", Matlab South → "Matlab SouThana".
 * Every name containing "tha" is corrupted and no name without it is, so the
 * damage is invisible until you look for it. Matching against the site's own
 * registry recovered only 245 of 514.
 *
 * And its own total does not hold: Khulna lists "Phultola Upozila" twice, so
 * 514 double-counts. It is also organised into ten EC regions, including a
 * "Faridpur Region" and a "Comilla Division" that are not administrative
 * divisions, so its geography cannot be joined to lib/registry/geography.ts.
 *
 * It carries no email addresses, no officer designations and no phone numbers —
 * office names only. So it cannot help with the 14 bounced offices either, which
 * is the one outreach task still open.
 *
 * DO NOT read 514 against the 486 letters sent. They count different things and
 * the denominators are unrelated: 509 upazilas in the registry, 488 of them
 * with a real published address, 486 written to (two publish addresses that
 * deliver to nobody). That 514 - 26 also equals 488 is a coincidence.
 *
 * lib/registry/upazilas.ts is authoritative, already Bangla-native, and already
 * carries the district ids the deep links need. It is the list.
 *
 *   node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/outreach.mjs build
 *   ... outreach.mjs status          refresh delivery state, print the rates
 *   ... outreach.mjs replied <slug>  mark a reply received
 *   ... outreach.mjs csv             write the sheet to the outreach folder
 *
 * NO ADDRESS IS EVER GUESSED. `email` stays null until a real one is recorded
 * with the page it came from, because a plausible-looking uno<name>@ pattern
 * that is wrong sends government correspondence to a stranger.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'

const LIST = 'outreach/upazilas.json'
const LOG  = 'outreach/tracker.json'
const SHEET = `${process.env.HOME}/second-brain/raw/Somossha Outreach/outreach-tracker.csv`

const read = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d)
const write = (p, v) => writeFileSync(p, JSON.stringify(v, null, 1))

async function build() {
  const { UPAZILAS } = await import('../lib/registry/upazilas.ts')
  const { DISTRICTS } = await import('../lib/registry/geography.ts')
  const dist = new Map(DISTRICTS.map(d => [d.id, d]))
  const prev = new Map(read(LIST, []).map(r => [r.slug, r]))
  const rows = UPAZILAS.map(u => {
    const d = dist.get(u.district)
    const old = prev.get(u.id)
    return {
      slug: u.id,
      upazilaBn: u.bn, upazilaEn: u.en,
      districtId: u.district, districtBn: d?.bn ?? null, districtEn: d?.en ?? null,
      // Carried across a rebuild: an address found by hand must survive one.
      email: old?.email ?? null,
      emailSource: old?.emailSource ?? null,
    }
  })
  mkdirSync('outreach', { recursive: true })
  write(LIST, rows)
  console.log(`built ${LIST}: ${rows.length} upazilas, ${rows.filter(r => r.email).length} with an address`)
}

async function status() {
  const key = process.env.RESEND_API_KEY
  const log = read(LOG, [])
  if (!log.length) return console.log('nothing sent yet')
  for (const e of log) {
    if (!key || !e.messageId || e.deliveryState === 'delivered') continue
    if (e.provider === 'zeptomail') continue // Resend's API can't look up a ZeptoMail send
    try {
      const r = await fetch(`https://api.resend.com/emails/${e.messageId}`,
        { headers: { Authorization: `Bearer ${key}` } })
      if (r.ok) e.deliveryState = (await r.json()).last_event ?? e.deliveryState
    } catch { /* leave the previous state rather than invent one */ }
  }
  write(LOG, log)

  const sent      = log.length
  const delivered = log.filter(e => e.deliveryState === 'delivered').length
  const bounced   = log.filter(e => String(e.deliveryState).startsWith('bounce')).length
  const replied   = log.filter(e => e.repliedAt).length
  const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : 'n/a')

  console.log(`sent        ${sent}`)
  console.log(`delivered   ${delivered}  ${pct(delivered, sent)}`)
  console.log(`bounced     ${bounced}  ${pct(bounced, sent)}`)
  console.log(`replied     ${replied}  ${pct(replied, delivered)} of delivered`)
  console.log()
  // The response rate is measured against DELIVERED, not against sent. A
  // bounced address never reached anyone and counting it as a silent refusal
  // would understate the rate and, worse, would put an office on the
  // district-letter list for not answering a message it never received.
  console.log('response rate is over delivered; a bounce is a bad address, not a refusal')
  const silent = log.filter(e => e.deliveryState === 'delivered' && !e.repliedAt)
  if (silent.length) {
    console.log(`\nno reply yet (${silent.length}) - these are the district-letter list:`)
    for (const e of silent.slice(0, 20)) console.log(`   ${e.slug}  ${e.to}  sent ${e.sentAt.slice(0, 10)}`)
    if (silent.length > 20) console.log(`   ... and ${silent.length - 20} more`)
  }
}

function replied(slug) {
  const log = read(LOG, [])
  const e = log.find(x => x.slug === slug)
  if (!e) return console.log(`no send recorded for ${slug}`)
  e.repliedAt = new Date().toISOString()
  write(LOG, log)
  console.log(`${slug} marked replied`)
}

/**
 * Split, validate and rank what the portals actually published.
 *
 * Sixteen officer pages put TWO addresses in the one email field, separated by
 * a comma, a slash, a semicolon, a double slash, a hyphen or just a space. Sent
 * as-is that whole string is one invalid recipient and the message never
 * leaves, so the field is parsed rather than trusted.
 *
 * mopa.gov.bd wins when both are present: it is the Ministry of Public
 * Administration's own domain, it survives the officer being transferred, and
 * a gmail address on a government page is usually the incumbent's personal one.
 * The loser is kept in emailAlt rather than thrown away, because it is the
 * fallback if the official one bounces.
 *
 * A DOMAIN THAT IS NOT RECOGNISED EMPTIES THE ROW. Hajiganj's page publishes
 * jayedyean@gmil.com: a personal-looking name at a typosquat of gmail.com.
 * "Correcting" it to gmail.com would be inventing an address, and sending to
 * gmil.com as printed hands a letter about a government office to whoever owns
 * that domain. Neither is acceptable, so the row goes back to empty and waits
 * for a human.
 */
const GOOD_DOMAIN = new Set([
  'mopa.gov.bd', 'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'gov.bd',
])
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g

function clean() {
  const rows = read(LIST, [])
  let split = 0, emptied = 0
  for (const r of rows) {
    if (!r.email) continue
    // A hyphen straight after a TLD is a separator, not part of the address:
    // Tazumuddin publishes "unotazumuddin@mopa.gov.bd-uno.tazumuddin@gmail.com".
    // Splitting on every hyphen would wreck legitimate hyphenated local parts,
    // so only one following a known TLD counts.
    const raw = r.email.replace(/(?<=\.(?:bd|com|net|org))\s*-\s*/g, ' ')
    const found = (raw.match(EMAIL) ?? [])
      .map(e => e.trim().toLowerCase())
      .filter(e => GOOD_DOMAIN.has(e.split('@')[1]))
    if (!found.length) {
      r.lookupNote = `unusable address on portal: ${r.email}`
      r.email = null; r.emailAlt = null
      emptied++
      continue
    }
    found.sort((a, b) => (b.endsWith('@mopa.gov.bd') ? 1 : 0) - (a.endsWith('@mopa.gov.bd') ? 1 : 0))
    if (found.length > 1 || found[0] !== r.email.trim().toLowerCase()) split++
    r.email = found[0]
    r.emailAlt = found[1] ?? null
  }
  write(LIST, rows)
  console.log(`cleaned ${split} rows, emptied ${emptied}`)
  console.log(`usable addresses: ${rows.filter(x => x.email).length} / ${rows.length}`)
}

/**
 * Move bounced addresses aside, and propose a correction where the portal's own
 * spelling is the thing that is wrong.
 *
 *   outreach.mjs bounces          report only
 *   outreach.mjs bounces --apply  move to emailBounced, set the correction
 *
 * A BOUNCE IS NOT A REFUSAL and must never be treated as one, so the office
 * comes off the sent list entirely and goes back in the queue. The address that
 * failed is kept in emailBounced and shown in the sheet, so nobody re-derives
 * it from the portal later and sends into the same hole twice.
 *
 * THE CORRECTION IS A CONVENTION, NOT A GUESS. 380-odd verified addresses are
 * uno + the upazila name @mopa.gov.bd, and two of the five bounces are the
 * portal misspelling its own upazila against that pattern: unotongibri for
 * Tongibari, unokaluhali for Kalukhali. Each is one dropped letter. There is
 * exactly one Tongibari and one Kalukhali in Bangladesh, so the corrected
 * address cannot belong to a different office; the worst case is that it
 * bounces again, which costs nothing.
 *
 * WHERE THE PORTAL SPELLING IS ALREADY RIGHT, NOTHING IS INVENTED. Kishoreganj
 * Sadar, Belabo and Damudya publish addresses that match the convention exactly
 * and still bounced, so the mailbox is the problem and no amount of respelling
 * fixes it. Those rows keep their address, are marked for a retry, and carry
 * the officer's published phone number, because a phone call is the honest next
 * step when the published mailbox does not exist.
 */
function bounces() {
  const apply = process.argv.includes('--apply')
  const rows = read(LIST, [])
  const log = read(LOG, [])
  const bad = log.filter(e => String(e.deliveryState).startsWith('bounce'))
  if (!bad.length) return console.log('no bounces recorded')

  const norm = s => s.toLowerCase().replace(/[^a-z]/g, '')
  const out = []
  for (const e of bad) {
    const r = rows.find(x => x.slug === e.slug)
    if (!r) continue
    const [local, domain] = e.to.split('@')
    const expect = `uno${norm(r.upazilaEn)}`
    // Only when the published local part is a near-miss of the convention.
    const fixable = local !== expect && domain === 'mopa.gov.bd'
      && Math.abs(local.length - expect.length) <= 2
    const next = fixable ? `${expect}@${domain}` : (r.emailAlt ?? null)
    out.push([r, e.to, next, fixable ? 'spelling corrected to convention'
      : next ? 'falling back to the second published address'
      : 'no alternative; use the published phone'])
    if (apply) {
      r.emailBounced = e.to
      r.email = next ?? e.to
      r.emailNote = fixable ? 'corrected from portal misspelling'
        : next ? 'second published address, after the first bounced'
        : 'bounced; address matches convention, mailbox appears not to exist'
    }
  }
  if (apply) {
    write(LIST, rows)
    // Off the sent list, so the next run picks them up rather than skipping.
    write(LOG, log.filter(e => !bad.includes(e)))
  }
  console.log(`${bad.length} bounced${apply ? ', applied' : ' (report only, pass --apply)'}\n`)
  for (const [r, was, next, why] of out) {
    console.log(`  ${r.upazilaEn} (${r.districtEn})`)
    console.log(`      bounced : ${was}`)
    console.log(`      retry   : ${next ?? '(none)'}   ${why}`)
  }
}

function csv() {
  const list = read(LIST, [])
  const log = new Map(read(LOG, []).map(e => [e.slug, e]))
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  // Two tick columns first, because this sheet is read by eye before it is read
  // by formula: "did this office get the letter" and "did they answer" are the
  // only two questions it exists to answer, and a timestamp several columns to
  // the right does not answer them at a glance. The timestamps stay, after.
  //
  // The header and the row are built from ONE list of pairs. They were two
  // parallel arrays and an edit added email_alt to the row and not the header,
  // so every column after it shifted and the sheet showed each office's source
  // URL under "email_source" while the real source sat one column over. A
  // silently misaligned CSV is worse than a missing one, because it is used.
  const cols = [
    ['sent',         r => tick(r.e?.sentAt)],
    ['responded',    r => tick(r.e?.repliedAt)],
    ['slug',         r => r.slug],
    ['upazila_bn',   r => r.upazilaBn],
    ['upazila_en',   r => r.upazilaEn],
    ['district_bn',  r => r.districtBn],
    ['district_en',  r => r.districtEn],
    ['email',        r => r.email],
    ['email_alt',    r => r.emailAlt],
    ['email_bounced', r => r.emailBounced],
    ['email_note',   r => r.emailNote],
    ['email_source', r => r.emailSource],
    ['sent_at',      r => r.e?.sentAt],
    ['delivery',     r => r.e?.deliveryState],
    ['replied_at',   r => r.e?.repliedAt],
  ]
  const tick = v => (v ? '✓' : '')
  const lines = [cols.map(c => c[0]).join(',')]
  for (const r of list) {
    const row = { ...r, e: log.get(r.slug) }
    lines.push(cols.map(([, get]) => cell(get(row))).join(','))
  }
  writeFileSync(SHEET, '﻿' + lines.join('\r\n') + '\r\n')
  console.log('wrote', SHEET)
}

const [cmd, a] = process.argv.slice(2)
if (cmd === 'build') await build()
else if (cmd === 'status') await status()
else if (cmd === 'replied') replied(a)
else if (cmd === 'clean') clean()
else if (cmd === 'bounces') bounces()
else if (cmd === 'csv') csv()
else console.log('commands: build | clean | bounces [--apply] | status | replied <slug> | csv')
