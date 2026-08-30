/**
 * The upazila outreach list, the send log, and the numbers that come out of it.
 *
 * WHY THE LIST IS NOT BUILT FROM 514_Upozila_Election_Office.pdf. That file is
 * Appendix F of an Election Commission document and it is the wrong source
 * twice over. It lists 514 EC offices, of which 26 are city-corporation thanas
 * (Kotwali, Mohammadpur, Lalbagh and so on) that have no Upazila Nirbahi
 * Officer at all, so a letter addressed to "উপজেলা নির্বাহী অফিসার" there goes
 * to a post that does not exist. And its transliterations are damaged: a
 * find-and-replace has run through the file turning "thi"/"tha" into "Thana",
 * leaving Jhalokathi as "JhalokaThanai" and Mithapukur as "MeThanaapukur".
 * Matching it against the site's own registry recovered only 245 of 514 names.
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
const SHEET = `${process.env.HOME}/Downloads/Somossha Outreach/outreach-tracker.csv`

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

function csv() {
  const list = read(LIST, [])
  const log = new Map(read(LOG, []).map(e => [e.slug, e]))
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [['slug', 'upazila_bn', 'upazila_en', 'district_bn', 'district_en',
                  'email', 'email_source', 'sent_at', 'delivery', 'replied_at'].join(',')]
  for (const r of list) {
    const e = log.get(r.slug)
    lines.push([r.slug, r.upazilaBn, r.upazilaEn, r.districtBn, r.districtEn,
                r.email, r.emailSource, e?.sentAt, e?.deliveryState, e?.repliedAt].map(cell).join(','))
  }
  writeFileSync(SHEET, '﻿' + lines.join('\r\n') + '\r\n')
  console.log('wrote', SHEET)
}

const [cmd, a] = process.argv.slice(2)
if (cmd === 'build') await build()
else if (cmd === 'status') await status()
else if (cmd === 'replied') replied(a)
else if (cmd === 'csv') csv()
else console.log('commands: build | status | replied <slug> | csv')
